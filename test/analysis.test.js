/**
 * InfraDiagram Analysis Tests
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { InfraGraph } from '../src/utils/graph.js';
import { DependencyAnalyzer } from '../src/utils/dependency-analyzer.js';
import { CostEstimator } from '../src/utils/cost-estimator.js';

function createTestGraph() {
  const graph = new InfraGraph();
  graph.addNode({ id: 'vpc', name: 'main-vpc', type: 'aws_vpc', provider: 'aws' });
  graph.addNode({ id: 'subnet', name: 'public-subnet', type: 'aws_subnet', provider: 'aws' });
  graph.addNode({ id: 'instance', name: 'web-server', type: 'aws_instance', provider: 'aws' });
  graph.addNode({ id: 'db', name: 'main-db', type: 'aws_db_instance', provider: 'aws' });
  graph.addNode({ id: 'bucket', name: 'assets', type: 'aws_s3_bucket', provider: 'aws' });

  graph.addEdge({ from: 'subnet', to: 'vpc', type: 'reference' });
  graph.addEdge({ from: 'instance', to: 'subnet', type: 'reference' });
  graph.addEdge({ from: 'instance', to: 'db', type: 'depends_on' });

  return graph;
}

// ── Dependency Analyzer ───────────────────────────────────────────────

describe('DependencyAnalyzer', () => {
  const analyzer = new DependencyAnalyzer();

  it('should find root nodes', () => {
    const graph = createTestGraph();
    const result = analyzer.analyze(graph);
    assert.ok(result.roots.length > 0, 'Should find root nodes');
    assert.ok(result.roots.includes('instance'), 'instance should be a root (no incoming edges)');
  });

  it('should find leaf nodes', () => {
    const graph = createTestGraph();
    const result = analyzer.analyze(graph);
    assert.ok(result.leaves.length > 0, 'Should find leaf nodes');
    assert.ok(result.leaves.includes('vpc'), 'VPC should be a leaf');
    assert.ok(result.leaves.includes('db'), 'DB should be a leaf');
  });

  it('should calculate max depth', () => {
    const graph = createTestGraph();
    const result = analyzer.analyze(graph);
    assert.ok(result.maxDepth >= 2, 'Max depth should be at least 2 (instance -> subnet -> vpc)');
  });

  it('should detect no cycles in acyclic graph', () => {
    const graph = createTestGraph();
    const result = analyzer.analyze(graph);
    assert.equal(result.cycles.length, 0, 'Should not find cycles');
  });

  it('should detect cycles when present', () => {
    const graph = createTestGraph();
    graph.addEdge({ from: 'vpc', to: 'instance', type: 'reference' }); // Create cycle
    const result = analyzer.analyze(graph);
    assert.ok(result.cycles.length > 0, 'Should detect the cycle');
  });

  it('should produce topological sort', () => {
    const graph = createTestGraph();
    const result = analyzer.analyze(graph);
    assert.ok(result.topologicalOrder.length > 0, 'Should produce ordering');
    assert.equal(result.topologicalOrder.length, graph.nodes.length, 'Should include all nodes');
  });

  it('should build dependency tree', () => {
    const graph = createTestGraph();
    const result = analyzer.analyze(graph);
    assert.ok(result.tree.length > 0, 'Should produce tree');
  });
});

// ── Cost Estimator ────────────────────────────────────────────────────

describe('CostEstimator', () => {
  const estimator = new CostEstimator();

  it('should estimate costs for known resource types', () => {
    const graph = createTestGraph();
    const result = estimator.estimate(graph);
    assert.ok(result.total > 0, 'Total cost should be positive');
    assert.ok(result.items.length === graph.nodes.length, 'Should have cost for each node');
  });

  it('should estimate higher cost for DB than VPC', () => {
    const graph = createTestGraph();
    const result = estimator.estimate(graph);
    const dbCost = result.items.find(i => i.type === 'aws_db_instance');
    const vpcCost = result.items.find(i => i.type === 'aws_vpc');
    assert.ok(dbCost.monthlyCost > vpcCost.monthlyCost, 'DB should cost more than VPC');
  });

  it('should sort results by cost descending', () => {
    const graph = createTestGraph();
    const result = estimator.estimate(graph);
    for (let i = 1; i < result.items.length; i++) {
      assert.ok(result.items[i - 1].monthlyCost >= result.items[i].monthlyCost, 'Should be sorted descending');
    }
  });

  it('should annotate nodes with cost metadata', () => {
    const graph = createTestGraph();
    estimator.estimate(graph);
    const dbNode = graph.nodes.find(n => n.type === 'aws_db_instance');
    assert.ok(dbNode.metadata.estimatedMonthlyCost > 0, 'Node should be annotated with cost');
  });
});
