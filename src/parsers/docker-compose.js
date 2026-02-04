/**
 * Docker Compose Parser
 *
 * Parses docker-compose.yml files into an InfraGraph.
 * Handles services, networks, volumes, and dependency relationships.
 */

import { readFileSync, statSync, readdirSync } from 'fs';
import { join } from 'path';
import yaml from 'js-yaml';
import { InfraGraph } from '../utils/graph.js';

export class DockerComposeParser {
  async parse(inputPath) {
    const graph = new InfraGraph();
    const files = this._collectFiles(inputPath);

    for (const file of files) {
      const content = readFileSync(file, 'utf-8');
      try {
        const compose = yaml.load(content);
        if (compose) {
          this._extractGraph(compose, graph, file);
        }
      } catch (err) {
        throw new Error(`Failed to parse ${file}: ${err.message}`);
      }
    }

    graph.metadata = { fileType: 'docker-compose', fileCount: files.length };
    return graph;
  }

  _collectFiles(inputPath) {
    const stat = statSync(inputPath);
    if (stat.isFile()) return [inputPath];

    return readdirSync(inputPath)
      .filter(f => /^(docker-)?compose(\.\w+)?\.(ya?ml)$/.test(f))
      .map(f => join(inputPath, f));
  }

  _extractGraph(compose, graph, file) {
    const services = compose.services || {};
    const networks = compose.networks || {};
    const volumes = compose.volumes || {};

    // Add network nodes
    for (const [name, config] of Object.entries(networks)) {
      graph.addNode({
        id: `network/${name}`,
        name,
        type: 'Network',
        provider: 'docker',
        category: 'network',
        metadata: { file },
        config: config || {},
      });
    }

    // Add volume nodes
    for (const [name, config] of Object.entries(volumes)) {
      graph.addNode({
        id: `volume/${name}`,
        name,
        type: 'Volume',
        provider: 'docker',
        category: 'storage',
        metadata: { file },
        config: config || {},
      });
    }

    // Add service nodes
    for (const [name, service] of Object.entries(services)) {
      const image = service.image || (service.build ? `build:${typeof service.build === 'string' ? service.build : service.build.context || '.'}` : 'unknown');

      graph.addNode({
        id: `service/${name}`,
        name,
        type: 'Service',
        provider: 'docker',
        category: this._categorizeService(name, image),
        metadata: {
          image,
          ports: service.ports || [],
          replicas: service.deploy?.replicas || 1,
          file,
        },
        config: service,
      });

      // Service → depends_on
      if (service.depends_on) {
        const deps = Array.isArray(service.depends_on)
          ? service.depends_on
          : Object.keys(service.depends_on);

        for (const dep of deps) {
          graph.addEdge({
            from: `service/${name}`,
            to: `service/${dep}`,
            type: 'depends_on',
            label: 'depends_on',
          });
        }
      }

      // Service → links
      if (service.links) {
        for (const link of service.links) {
          const linkName = link.split(':')[0];
          graph.addEdge({
            from: `service/${name}`,
            to: `service/${linkName}`,
            type: 'network',
            label: 'links',
          });
        }
      }

      // Service → networks
      if (service.networks) {
        const nets = Array.isArray(service.networks)
          ? service.networks
          : Object.keys(service.networks);

        for (const net of nets) {
          graph.addEdge({
            from: `service/${name}`,
            to: `network/${net}`,
            type: 'network',
            label: 'network',
          });
        }
      }

      // Service → volumes
      if (service.volumes) {
        for (const vol of service.volumes) {
          const volName = typeof vol === 'string' ? vol.split(':')[0] : vol.source;
          // Only link to named volumes (not bind mounts)
          if (volName && !volName.startsWith('.') && !volName.startsWith('/') && graph.getNode(`volume/${volName}`)) {
            graph.addEdge({
              from: `service/${name}`,
              to: `volume/${volName}`,
              type: 'volume',
              label: 'volume',
            });
          }
        }
      }

      // Service → environment variable references to other services
      if (service.environment) {
        const envVars = Array.isArray(service.environment)
          ? service.environment
          : Object.entries(service.environment).map(([k, v]) => `${k}=${v}`);

        for (const envVar of envVars) {
          const val = String(envVar);
          // Check if environment references another service name
          for (const otherName of Object.keys(services)) {
            if (otherName !== name && val.includes(otherName)) {
              graph.addEdge({
                from: `service/${name}`,
                to: `service/${otherName}`,
                type: 'reference',
                label: 'env ref',
              });
            }
          }
        }
      }
    }
  }

  _categorizeService(name, image) {
    const combined = `${name} ${image}`.toLowerCase();

    if (/postgres|mysql|mariadb|mongo|redis|memcached|elasticsearch|cassandra|couchdb|influxdb|neo4j/.test(combined))
      return 'database';
    if (/nginx|traefik|haproxy|envoy|caddy|apache|httpd/.test(combined))
      return 'network';
    if (/rabbitmq|kafka|nats|activemq|zeromq|pulsar/.test(combined))
      return 'messaging';
    if (/prometheus|grafana|jaeger|zipkin|kibana|logstash|fluentd/.test(combined))
      return 'monitoring';
    if (/minio|s3|storage|nfs/.test(combined))
      return 'storage';

    return 'compute';
  }
}

export default DockerComposeParser;
