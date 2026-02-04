/**
 * InfraDiagram Generator Tests
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { InfraGraph } from '../src/utils/graph.js';
import { MermaidGenerator } from '../src/generators/mermaid.js';
import { GraphvizGenerator } from '../src/generators/graphviz.js';
import { PlantUMLGenerator } from '../src/generators/plantuml.js';

function createTestGraph() {
  const graph = new InfraGraph();
  graph.addNode({ id: 'vpc', name: 'main-vpc', type: 'aws_vpc', provider: 'aws' });
  graph.addNode({ id: 'subnet', name: 'public-subnet', type: 'aws_subnet', provider: 'aws' });
  graph.addNode({ id: 'instance', name: 'web-server', type: 'aws_instance', provider: 'aws' });
  graph.addNode({ id: 'db', name: 'main-db', type: 'aws_db_instance', provider: 'aws' });
  graph.addNode({ id: 'bucket', name: 'assets', type: 'aws_s3_bucket', provider: 'aws' });

  graph.addEdge({ from: 'subnet', to: 'vpc', type: 'reference', label: 'vpc_id' });
  graph.addEdge({ from: 'instance', to: 'subnet', type: 'reference', label: 'subnet_id' });
  graph.addEdge({ from: 'instance', to: 'db', type: 'depends_on', label: 'depends_on' });

  return graph;
}

// ── Mermaid Generator ─────────────────────────────────────────────────

describe('MermaidGenerator', () => {
  const generator = new MermaidGenerator();

  it('should generate valid Mermaid markup', () => {
    const graph = createTestGraph();
    const output = generator.generate(graph);
    assert.ok(output.includes('flowchart'), 'Should contain flowchart directive');
    assert.ok(output.includes('main_vpc'), 'Should contain node IDs');
  });

  it('should respect direction option', () => {
    const graph = createTestGraph();
    const lr = generator.generate(graph, { direction: 'LR' });
    assert.ok(lr.includes('flowchart LR'), 'Should use LR direction');
  });

  it('should create subgraphs for groups', () => {
    const graph = createTestGraph();
    const output = generator.generate(graph, { groupBy: 'type' });
    assert.ok(output.includes('subgraph'), 'Should contain subgraph');
  });

  it('should include edges', () => {
    const graph = createTestGraph();
    const output = generator.generate(graph);
    assert.ok(output.includes('-->'), 'Should contain edge arrows');
  });

  it('should skip edges when showDeps is false', () => {
    const graph = createTestGraph();
    const output = generator.generate(graph, { showDeps: false });
    assert.ok(!output.includes('|depends_on|'), 'Should not contain dependency labels');
  });
});

// ── Graphviz Generator ────────────────────────────────────────────────

describe('GraphvizGenerator', () => {
  const generator = new GraphvizGenerator();

  it('should generate valid DOT markup', () => {
    const graph = createTestGraph();
    const output = generator.generate(graph);
    assert.ok(output.includes('digraph InfraDiagram'), 'Should contain digraph');
    assert.ok(output.includes('rankdir='), 'Should set rankdir');
  });

  it('should create cluster subgraphs', () => {
    const graph = createTestGraph();
    const output = generator.generate(graph, { groupBy: 'type' });
    assert.ok(output.includes('subgraph cluster_'), 'Should contain cluster subgraphs');
  });

  it('should include edges with attributes', () => {
    const graph = createTestGraph();
    const output = generator.generate(graph);
    assert.ok(output.includes('->'), 'Should contain edge arrows');
  });
});

// ── PlantUML Generator ────────────────────────────────────────────────

describe('PlantUMLGenerator', () => {
  const generator = new PlantUMLGenerator();

  it('should generate valid PlantUML markup', () => {
    const graph = createTestGraph();
    const output = generator.generate(graph);
    assert.ok(output.includes('@startuml'), 'Should start with @startuml');
    assert.ok(output.includes('@enduml'), 'Should end with @enduml');
  });

  it('should create packages for groups', () => {
    const graph = createTestGraph();
    const output = generator.generate(graph, { groupBy: 'type' });
    assert.ok(output.includes('package'), 'Should contain package groups');
  });

  it('should include edges', () => {
    const graph = createTestGraph();
    const output = generator.generate(graph);
    assert.ok(output.includes('-->'), 'Should contain edges');
  });
});
