/**
 * InfraDiagram Parser Tests
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const examplesDir = resolve(__dirname, '../examples');

// ── Terraform Parser ──────────────────────────────────────────────────

describe('TerraformParser', async () => {
  const { TerraformParser } = await import('../src/parsers/terraform.js');
  const parser = new TerraformParser();

  it('should parse terraform example files', async () => {
    const graph = await parser.parse(resolve(examplesDir, 'terraform'));
    assert.ok(graph.nodes.length > 0, 'Should find resources');
    assert.ok(graph.edges.length > 0, 'Should find dependencies');
  });

  it('should detect AWS provider', async () => {
    const graph = await parser.parse(resolve(examplesDir, 'terraform'));
    const awsNodes = graph.nodes.filter(n => n.provider === 'aws');
    assert.ok(awsNodes.length > 0, 'Should detect AWS resources');
  });

  it('should categorize resources correctly', async () => {
    const graph = await parser.parse(resolve(examplesDir, 'terraform'));
    const categories = new Set(graph.nodes.map(n => n.category));
    assert.ok(categories.has('compute'), 'Should have compute resources');
    assert.ok(categories.has('network'), 'Should have network resources');
    assert.ok(categories.has('storage'), 'Should have storage resources');
    assert.ok(categories.has('database'), 'Should have database resources');
  });

  it('should extract depends_on relationships', async () => {
    const graph = await parser.parse(resolve(examplesDir, 'terraform'));
    const explicitDeps = graph.edges.filter(e => e.type === 'depends_on');
    assert.ok(explicitDeps.length > 0, 'Should find explicit dependencies');
  });

  it('should extract reference relationships', async () => {
    const graph = await parser.parse(resolve(examplesDir, 'terraform'));
    const refs = graph.edges.filter(e => e.type === 'reference');
    assert.ok(refs.length > 0, 'Should find implicit references');
  });
});

// ── CloudFormation Parser ─────────────────────────────────────────────

describe('CloudFormationParser', async () => {
  const { CloudFormationParser } = await import('../src/parsers/cloudformation.js');
  const parser = new CloudFormationParser();

  it('should parse CloudFormation example files', async () => {
    const graph = await parser.parse(resolve(examplesDir, 'cloudformation'));
    assert.ok(graph.nodes.length > 0, 'Should find resources');
  });

  it('should detect AWS resource types', async () => {
    const graph = await parser.parse(resolve(examplesDir, 'cloudformation'));
    const hasAwsType = graph.nodes.some(n => n.type.startsWith('AWS::'));
    assert.ok(hasAwsType, 'Should detect AWS:: resource types');
  });

  it('should extract DependsOn and Ref edges', async () => {
    const graph = await parser.parse(resolve(examplesDir, 'cloudformation'));
    assert.ok(graph.edges.length > 0, 'Should find dependency edges');
  });
});

// ── Kubernetes Parser ─────────────────────────────────────────────────

describe('KubernetesParser', async () => {
  const { KubernetesParser } = await import('../src/parsers/kubernetes.js');
  const parser = new KubernetesParser();

  it('should parse Kubernetes example files', async () => {
    const graph = await parser.parse(resolve(examplesDir, 'kubernetes'));
    assert.ok(graph.nodes.length > 0, 'Should find resources');
  });

  it('should detect multiple resource kinds', async () => {
    const graph = await parser.parse(resolve(examplesDir, 'kubernetes'));
    const kinds = new Set(graph.nodes.map(n => n.type));
    assert.ok(kinds.has('Deployment'), 'Should have Deployments');
    assert.ok(kinds.has('Service'), 'Should have Services');
    assert.ok(kinds.has('Ingress'), 'Should have Ingresses');
  });

  it('should detect Service → Deployment selector references', async () => {
    const graph = await parser.parse(resolve(examplesDir, 'kubernetes'));
    const serviceEdges = graph.edges.filter(e => e.label === 'selects');
    assert.ok(serviceEdges.length > 0, 'Should find selector-based relationships');
  });

  it('should detect ConfigMap and Secret references', async () => {
    const graph = await parser.parse(resolve(examplesDir, 'kubernetes'));
    const configRefs = graph.edges.filter(e =>
      e.label === 'envFrom' || e.label === 'configMap' || e.label === 'secret' || e.label === 'env'
    );
    assert.ok(configRefs.length > 0, 'Should find ConfigMap/Secret references');
  });
});

// ── Docker Compose Parser ─────────────────────────────────────────────

describe('DockerComposeParser', async () => {
  const { DockerComposeParser } = await import('../src/parsers/docker-compose.js');
  const parser = new DockerComposeParser();

  it('should parse Docker Compose example files', async () => {
    const graph = await parser.parse(resolve(examplesDir, 'docker-compose'));
    assert.ok(graph.nodes.length > 0, 'Should find resources');
  });

  it('should detect services, networks, and volumes', async () => {
    const graph = await parser.parse(resolve(examplesDir, 'docker-compose'));
    const types = new Set(graph.nodes.map(n => n.type));
    assert.ok(types.has('Service'), 'Should have Services');
    assert.ok(types.has('Network'), 'Should have Networks');
    assert.ok(types.has('Volume'), 'Should have Volumes');
  });

  it('should extract depends_on relationships', async () => {
    const graph = await parser.parse(resolve(examplesDir, 'docker-compose'));
    const deps = graph.edges.filter(e => e.type === 'depends_on');
    assert.ok(deps.length > 0, 'Should find depends_on edges');
  });

  it('should extract network relationships', async () => {
    const graph = await parser.parse(resolve(examplesDir, 'docker-compose'));
    const netEdges = graph.edges.filter(e => e.type === 'network');
    assert.ok(netEdges.length > 0, 'Should find network edges');
  });

  it('should categorize services correctly', async () => {
    const graph = await parser.parse(resolve(examplesDir, 'docker-compose'));
    const dbNode = graph.nodes.find(n => n.name === 'postgres');
    assert.equal(dbNode?.category, 'database', 'Postgres should be categorized as database');
  });
});
