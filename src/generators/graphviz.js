/**
 * Graphviz (DOT) Diagram Generator
 *
 * Generates DOT language markup from an InfraGraph for rendering with Graphviz.
 */

export class GraphvizGenerator {
  generate(graph, options = {}) {
    const direction = options.direction || 'TB';
    const theme = options.theme || {};
    const showCosts = options.showCosts || false;
    const groupBy = options.groupBy || 'type';
    const showDeps = options.showDeps !== false;

    const rankdir = { TB: 'TB', BT: 'BT', LR: 'LR', RL: 'RL' }[direction] || 'TB';
    const lines = [];

    const bg = theme.background || '#ffffff';
    const fontName = theme.fontFamily || 'Helvetica,Arial,sans-serif';
    const fontColor = theme.fontColor || '#333333';

    lines.push('digraph InfraDiagram {');
    lines.push(`  rankdir=${rankdir};`);
    lines.push(`  bgcolor="${bg}";`);
    lines.push(`  fontname="${fontName}";`);
    lines.push(`  node [fontname="${fontName}", fontcolor="${fontColor}", style="filled,rounded", shape=box];`);
    lines.push(`  edge [fontname="${fontName}", fontsize=10, color="#666666"];`);
    lines.push('');

    // Group nodes into subgraphs
    if (groupBy !== 'none') {
      const groups = graph.groupBy(groupBy === 'type' ? 'category' : groupBy);
      let clusterIdx = 0;

      for (const [groupName, nodes] of groups) {
        const colors = this._getClusterColors(groupName, theme);
        lines.push(`  subgraph cluster_${clusterIdx++} {`);
        lines.push(`    label="${this._formatGroupName(groupName)}";`);
        lines.push(`    style="rounded,filled";`);
        lines.push(`    color="${colors.border}";`);
        lines.push(`    fillcolor="${colors.fill}";`);
        lines.push(`    fontcolor="${colors.text}";`);
        lines.push(`    fontsize=14;`);
        lines.push('');

        for (const node of nodes) {
          lines.push(this._renderNode(node, theme, showCosts));
        }
        lines.push('  }');
        lines.push('');
      }
    } else {
      for (const node of graph.nodes) {
        lines.push(this._renderNode(node, theme, showCosts));
      }
      lines.push('');
    }

    // Edges
    if (showDeps) {
      for (const edge of graph.edges) {
        const attrs = this._getEdgeAttrs(edge, theme);
        const id_from = this._sanitizeId(edge.from);
        const id_to = this._sanitizeId(edge.to);
        lines.push(`  ${id_from} -> ${id_to} [${attrs}];`);
      }
    }

    lines.push('}');
    return lines.join('\n');
  }

  _renderNode(node, theme, showCosts) {
    const id = this._sanitizeId(node.id);
    const colors = this._getNodeColors(node.category, theme);
    let label = `${node.name}\\n${node.type}`;

    if (showCosts && node.metadata?.estimatedMonthlyCost) {
      label += `\\n$${node.metadata.estimatedMonthlyCost}/mo`;
    }

    const shape = this._getShape(node.category);
    return `    ${id} [label="${label}", fillcolor="${colors.fill}", color="${colors.border}", shape=${shape}];`;
  }

  _sanitizeId(id) {
    return '"' + id.replace(/"/g, '\\"') + '"';
  }

  _getShape(category) {
    const shapes = {
      compute: 'box',
      network: 'ellipse',
      storage: 'cylinder',
      database: 'cylinder',
      security: 'octagon',
      monitoring: 'diamond',
      messaging: 'parallelogram',
      cdn: 'hexagon',
      other: 'box',
    };
    return shapes[category] || 'box';
  }

  _getNodeColors(category, theme) {
    const colors = theme.dotNodeColors || {
      compute: { fill: '#bbdefb', border: '#1565c0' },
      network: { fill: '#c8e6c9', border: '#2e7d32' },
      storage: { fill: '#ffe0b2', border: '#e65100' },
      database: { fill: '#f8bbd0', border: '#c62828' },
      security: { fill: '#e1bee7', border: '#6a1b9a' },
      monitoring: { fill: '#b2ebf2', border: '#00695c' },
      messaging: { fill: '#fff9c4', border: '#f57f17' },
      cdn: { fill: '#dcedc8', border: '#558b2f' },
      other: { fill: '#e0e0e0', border: '#616161' },
    };
    return colors[category] || colors.other;
  }

  _getClusterColors(groupName, theme) {
    const colors = {
      compute: { fill: '#e3f2fd', border: '#1565c0', text: '#1565c0' },
      network: { fill: '#e8f5e9', border: '#2e7d32', text: '#2e7d32' },
      storage: { fill: '#fff3e0', border: '#e65100', text: '#e65100' },
      database: { fill: '#fce4ec', border: '#c62828', text: '#c62828' },
      security: { fill: '#f3e5f5', border: '#6a1b9a', text: '#6a1b9a' },
      monitoring: { fill: '#e0f7fa', border: '#00695c', text: '#00695c' },
      messaging: { fill: '#fff8e1', border: '#f57f17', text: '#f57f17' },
      cdn: { fill: '#f1f8e9', border: '#558b2f', text: '#558b2f' },
      other: { fill: '#f5f5f5', border: '#616161', text: '#616161' },
    };
    return colors[groupName] || colors.other;
  }

  _getEdgeAttrs(edge, theme) {
    const styles = {
      depends_on: 'style=solid, color="#1565c0", label="depends_on"',
      reference: 'style=dashed, color="#666666", label="ref"',
      network: 'style=bold, color="#2e7d32", label="network"',
      volume: 'style=dotted, color="#e65100", label="volume"',
    };
    let attrs = styles[edge.type] || 'style=solid, color="#333333"';
    if (edge.label && !attrs.includes('label=')) {
      attrs += `, label="${edge.label}"`;
    }
    return attrs;
  }

  _formatGroupName(name) {
    return name.charAt(0).toUpperCase() + name.slice(1);
  }
}

export default GraphvizGenerator;
