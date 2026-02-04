/**
 * Dependency Analyzer
 *
 * Analyzes an InfraGraph for dependency relationships, cycles,
 * depth, root/leaf nodes, and topological ordering.
 */

export class DependencyAnalyzer {
  /**
   * Analyze the dependency graph.
   * @param {InfraGraph} graph
   * @returns {object} Analysis results
   */
  analyze(graph) {
    const adjacency = this._buildAdjacency(graph);
    const reverseAdj = this._buildReverseAdjacency(graph);

    return {
      cycles: this._detectCycles(graph, adjacency),
      maxDepth: this._calculateMaxDepth(graph, adjacency),
      roots: this._findRoots(graph, reverseAdj),
      leaves: this._findLeaves(graph, adjacency),
      tree: this._buildTree(graph, adjacency),
      topologicalOrder: this._topologicalSort(graph, adjacency),
    };
  }

  _buildAdjacency(graph) {
    const adj = new Map();
    for (const node of graph.nodes) adj.set(node.id, []);
    for (const edge of graph.edges) {
      if (adj.has(edge.from)) adj.get(edge.from).push(edge.to);
    }
    return adj;
  }

  _buildReverseAdjacency(graph) {
    const adj = new Map();
    for (const node of graph.nodes) adj.set(node.id, []);
    for (const edge of graph.edges) {
      if (adj.has(edge.to)) adj.get(edge.to).push(edge.from);
    }
    return adj;
  }

  /**
   * Detect cycles using DFS with coloring.
   */
  _detectCycles(graph, adjacency) {
    const WHITE = 0, GRAY = 1, BLACK = 2;
    const color = new Map();
    const parent = new Map();
    const cycles = [];

    for (const node of graph.nodes) color.set(node.id, WHITE);

    const dfs = (nodeId, path) => {
      color.set(nodeId, GRAY);
      path.push(nodeId);

      for (const neighbor of (adjacency.get(nodeId) || [])) {
        if (color.get(neighbor) === GRAY) {
          // Found a cycle
          const cycleStart = path.indexOf(neighbor);
          if (cycleStart !== -1) {
            cycles.push([...path.slice(cycleStart), neighbor]);
          }
        } else if (color.get(neighbor) === WHITE) {
          dfs(neighbor, path);
        }
      }

      path.pop();
      color.set(nodeId, BLACK);
    };

    for (const node of graph.nodes) {
      if (color.get(node.id) === WHITE) {
        dfs(node.id, []);
      }
    }

    return cycles;
  }

  /**
   * Calculate maximum dependency depth via DFS.
   */
  _calculateMaxDepth(graph, adjacency) {
    const memo = new Map();

    const depth = (nodeId, visited = new Set()) => {
      if (memo.has(nodeId)) return memo.get(nodeId);
      if (visited.has(nodeId)) return 0; // Cycle guard
      visited.add(nodeId);

      const neighbors = adjacency.get(nodeId) || [];
      if (neighbors.length === 0) {
        memo.set(nodeId, 0);
        return 0;
      }

      let maxChildDepth = 0;
      for (const neighbor of neighbors) {
        maxChildDepth = Math.max(maxChildDepth, depth(neighbor, visited));
      }

      const d = maxChildDepth + 1;
      memo.set(nodeId, d);
      return d;
    };

    let maxDepth = 0;
    for (const node of graph.nodes) {
      maxDepth = Math.max(maxDepth, depth(node.id));
    }

    return maxDepth;
  }

  /**
   * Find root nodes (no incoming edges).
   */
  _findRoots(graph, reverseAdj) {
    return graph.nodes
      .filter(n => (reverseAdj.get(n.id) || []).length === 0)
      .map(n => n.id);
  }

  /**
   * Find leaf nodes (no outgoing edges).
   */
  _findLeaves(graph, adjacency) {
    return graph.nodes
      .filter(n => (adjacency.get(n.id) || []).length === 0)
      .map(n => n.id);
  }

  /**
   * Build a hierarchical tree representation.
   */
  _buildTree(graph, adjacency) {
    const reverseAdj = this._buildReverseAdjacency(graph);
    const roots = graph.nodes.filter(n => (reverseAdj.get(n.id) || []).length === 0);

    const buildSubtree = (nodeId, visited = new Set()) => {
      if (visited.has(nodeId)) return { id: nodeId, children: [], circular: true };
      visited.add(nodeId);

      const children = (adjacency.get(nodeId) || []).map(childId =>
        buildSubtree(childId, new Set(visited))
      );

      return { id: nodeId, children };
    };

    return roots.map(r => buildSubtree(r.id));
  }

  /**
   * Topological sort using Kahn's algorithm.
   */
  _topologicalSort(graph, adjacency) {
    const inDegree = new Map();
    for (const node of graph.nodes) inDegree.set(node.id, 0);
    for (const edge of graph.edges) {
      inDegree.set(edge.to, (inDegree.get(edge.to) || 0) + 1);
    }

    const queue = [];
    for (const [id, deg] of inDegree) {
      if (deg === 0) queue.push(id);
    }

    const sorted = [];
    while (queue.length > 0) {
      const nodeId = queue.shift();
      sorted.push(nodeId);

      for (const neighbor of (adjacency.get(nodeId) || [])) {
        const newDeg = (inDegree.get(neighbor) || 1) - 1;
        inDegree.set(neighbor, newDeg);
        if (newDeg === 0) queue.push(neighbor);
      }
    }

    return sorted;
  }
}

export default DependencyAnalyzer;
