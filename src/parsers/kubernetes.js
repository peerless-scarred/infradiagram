/**
 * Kubernetes Parser
 *
 * Parses Kubernetes manifests (YAML) into an InfraGraph.
 * Handles Deployments, Services, Ingresses, ConfigMaps, Secrets,
 * PVCs, ServiceAccounts, and infers relationships via labels/selectors.
 */

import { readFileSync, statSync, readdirSync } from 'fs';
import { join } from 'path';
import yaml from 'js-yaml';
import { InfraGraph } from '../utils/graph.js';

export class KubernetesParser {
  async parse(inputPath) {
    const graph = new InfraGraph();
    const files = this._collectFiles(inputPath);
    const allResources = [];

    for (const file of files) {
      const content = readFileSync(file, 'utf-8');
      // Handle multi-document YAML (---separated)
      const docs = content.split(/^---$/m).filter(d => d.trim());

      for (const doc of docs) {
        try {
          const resource = yaml.load(doc);
          if (resource && resource.kind) {
            allResources.push({ ...resource, _file: file });
          }
        } catch {
          // Skip unparseable documents
        }
      }
    }

    // First pass: add all resource nodes
    for (const resource of allResources) {
      const namespace = resource.metadata?.namespace || 'default';
      const name = resource.metadata?.name || 'unnamed';
      const id = `${namespace}/${resource.kind}/${name}`;

      graph.addNode({
        id,
        name: `${name}`,
        type: resource.kind,
        provider: 'kubernetes',
        metadata: {
          namespace,
          apiVersion: resource.apiVersion,
          labels: resource.metadata?.labels || {},
          annotations: resource.metadata?.annotations || {},
          file: resource._file,
        },
        config: resource.spec || {},
      });
    }

    // Second pass: infer relationships
    for (const resource of allResources) {
      const namespace = resource.metadata?.namespace || 'default';
      const name = resource.metadata?.name || 'unnamed';
      const id = `${namespace}/${resource.kind}/${name}`;

      // Service → Deployment/Pod (via selector)
      if (resource.kind === 'Service' && resource.spec?.selector) {
        this._matchSelector(graph, id, resource.spec.selector, namespace, 'selects');
      }

      // Ingress → Service
      if (resource.kind === 'Ingress') {
        this._extractIngressBackends(graph, id, resource, namespace);
      }

      // Deployment/Pod → ConfigMap, Secret, PVC, ServiceAccount
      if (['Deployment', 'StatefulSet', 'DaemonSet', 'Job', 'CronJob', 'Pod'].includes(resource.kind)) {
        this._extractPodReferences(graph, id, resource, namespace);
      }

      // HPA → Deployment/StatefulSet
      if (resource.kind === 'HorizontalPodAutoscaler' && resource.spec?.scaleTargetRef) {
        const target = resource.spec.scaleTargetRef;
        const targetId = `${namespace}/${target.kind}/${target.name}`;
        if (graph.getNode(targetId)) {
          graph.addEdge({ from: id, to: targetId, type: 'reference', label: 'scales' });
        }
      }
    }

    graph.metadata = { fileType: 'kubernetes', fileCount: files.length, resourceCount: allResources.length };
    return graph;
  }

  _collectFiles(inputPath) {
    const stat = statSync(inputPath);
    if (stat.isFile()) return [inputPath];

    const collect = (dir) => {
      const entries = readdirSync(dir, { withFileTypes: true });
      let files = [];
      for (const entry of entries) {
        const fullPath = join(dir, entry.name);
        if (entry.isDirectory()) {
          files = files.concat(collect(fullPath));
        } else if (/\.(ya?ml)$/.test(entry.name)) {
          files.push(fullPath);
        }
      }
      return files;
    };

    return collect(inputPath);
  }

  /**
   * Match a selector against pod template labels in the graph.
   */
  _matchSelector(graph, serviceId, selector, namespace, label) {
    for (const node of graph.nodes) {
      if (node.metadata?.namespace !== namespace) continue;
      if (!['Deployment', 'StatefulSet', 'DaemonSet', 'ReplicaSet', 'Pod'].includes(node.type)) continue;

      const podLabels = node.config?.template?.metadata?.labels || node.metadata?.labels || {};
      const matches = Object.entries(selector).every(([k, v]) => podLabels[k] === v);
      if (matches) {
        graph.addEdge({ from: serviceId, to: node.id, type: 'reference', label });
      }
    }
  }

  /**
   * Extract Ingress → Service relationships.
   */
  _extractIngressBackends(graph, ingressId, resource, namespace) {
    const rules = resource.spec?.rules || [];
    for (const rule of rules) {
      const paths = rule.http?.paths || [];
      for (const path of paths) {
        // v1 networking API
        const svcName = path.backend?.service?.name || path.backend?.serviceName;
        if (svcName) {
          const svcId = `${namespace}/Service/${svcName}`;
          if (graph.getNode(svcId)) {
            graph.addEdge({ from: ingressId, to: svcId, type: 'network', label: path.path || '/' });
          }
        }
      }
    }

    // Default backend
    const defaultBackend = resource.spec?.defaultBackend;
    if (defaultBackend) {
      const svcName = defaultBackend.service?.name || defaultBackend.serviceName;
      if (svcName) {
        const svcId = `${namespace}/Service/${svcName}`;
        if (graph.getNode(svcId)) {
          graph.addEdge({ from: ingressId, to: svcId, type: 'network', label: 'default' });
        }
      }
    }
  }

  /**
   * Extract references from pod spec to ConfigMaps, Secrets, PVCs, ServiceAccounts.
   */
  _extractPodReferences(graph, resourceId, resource, namespace) {
    const podSpec = resource.spec?.template?.spec || resource.spec || {};

    // ServiceAccount
    if (podSpec.serviceAccountName) {
      const saId = `${namespace}/ServiceAccount/${podSpec.serviceAccountName}`;
      if (graph.getNode(saId)) {
        graph.addEdge({ from: resourceId, to: saId, type: 'reference', label: 'serviceAccount' });
      }
    }

    // Volumes
    for (const vol of (podSpec.volumes || [])) {
      if (vol.configMap) {
        const cmId = `${namespace}/ConfigMap/${vol.configMap.name}`;
        if (graph.getNode(cmId)) {
          graph.addEdge({ from: resourceId, to: cmId, type: 'volume', label: 'configMap' });
        }
      }
      if (vol.secret) {
        const secId = `${namespace}/Secret/${vol.secret.secretName}`;
        if (graph.getNode(secId)) {
          graph.addEdge({ from: resourceId, to: secId, type: 'volume', label: 'secret' });
        }
      }
      if (vol.persistentVolumeClaim) {
        const pvcId = `${namespace}/PersistentVolumeClaim/${vol.persistentVolumeClaim.claimName}`;
        if (graph.getNode(pvcId)) {
          graph.addEdge({ from: resourceId, to: pvcId, type: 'volume', label: 'pvc' });
        }
      }
    }

    // Environment variables from ConfigMaps/Secrets
    for (const container of (podSpec.containers || [])) {
      for (const envFrom of (container.envFrom || [])) {
        if (envFrom.configMapRef) {
          const cmId = `${namespace}/ConfigMap/${envFrom.configMapRef.name}`;
          if (graph.getNode(cmId)) {
            graph.addEdge({ from: resourceId, to: cmId, type: 'reference', label: 'envFrom' });
          }
        }
        if (envFrom.secretRef) {
          const secId = `${namespace}/Secret/${envFrom.secretRef.name}`;
          if (graph.getNode(secId)) {
            graph.addEdge({ from: resourceId, to: secId, type: 'reference', label: 'envFrom' });
          }
        }
      }

      for (const env of (container.env || [])) {
        if (env.valueFrom?.configMapKeyRef) {
          const cmId = `${namespace}/ConfigMap/${env.valueFrom.configMapKeyRef.name}`;
          if (graph.getNode(cmId)) {
            graph.addEdge({ from: resourceId, to: cmId, type: 'reference', label: 'env' });
          }
        }
        if (env.valueFrom?.secretKeyRef) {
          const secId = `${namespace}/Secret/${env.valueFrom.secretKeyRef.name}`;
          if (graph.getNode(secId)) {
            graph.addEdge({ from: resourceId, to: secId, type: 'reference', label: 'env' });
          }
        }
      }
    }
  }
}

export default KubernetesParser;
