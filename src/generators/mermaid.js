/**
 * Mermaid Diagram Generator
 *
 * Generates Mermaid flowchart markup from an InfraGraph.
 * Supports grouping, theming, cost annotations, and dependency edges.
 */

export class MermaidGenerator {
  generate(graph, options = {}) {
    const direction = options.direction || 'TB';
    const theme = options.theme || {};
    const showCosts = options.showCosts || false;
    const groupBy = options.groupBy || 'type';
    const showDeps = options.showDeps !== false;

    const lines = [];

    // Header
    lines.push(`%%{ init: { 'theme': '${theme.mermaidTheme || 'default'}', 'themeVariables': ${JSON.stringify(theme.mermaidVariables || {})} } }%%`);
    lines.push(`flowchart ${direction}`);
    lines.push('');

    // Group nodes
    if (groupBy !== 'none') {
      const groups = graph.groupBy(groupBy === 'type' ? 'category' : groupBy);

      for (const [groupName, nodes] of groups) {
        const displayName = this._formatGroupName(groupName);
        const style = this._getGroupStyle(groupName, theme);
        lines.push(`  subgraph ${this._sanitizeId(groupName)}["${displayName}"]`);
        if (style) lines.push(`    style ${this._sanitizeId(groupName)} ${style}`);

        for (const node of nodes) {
          lines.push(this._renderNode(node, theme, showCosts));
        }
        lines.push('  end');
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
        const edgeStyle = this._getEdgeStyle(edge, theme);
        const label = edge.label ? `|${edge.label}|` : '';
        lines.push(`  ${this._sanitizeId(edge.from)} ${edgeStyle}${label} ${this._sanitizeId(edge.to)}`);
      }
    }

    // Node styles
    lines.push('');
    const categories = new Set(graph.nodes.map(n => n.category));
    for (const cat of categories) {
      const style = this._getCategoryStyle(cat, theme);
      if (style) {
        const nodesInCat = graph.nodes.filter(n => n.category === cat);
        for (const node of nodesInCat) {
          lines.push(`  style ${this._sanitizeId(node.id)} ${style}`);
        }
      }
    }

    return lines.join('\n');
  }

  _renderNode(node, theme, showCosts) {
    const id = this._sanitizeId(node.id);
    const icon = this._getIcon(node.category, node.type);
    let label = `${icon} ${node.name}`;

    if (showCosts && node.metadata?.estimatedMonthlyCost) {
      label += `\\n$${node.metadata.estimatedMonthlyCost}/mo`;
    }

    label += `\\n<small>${node.type}</small>`;

    const shape = this._getShape(node.category);
    return `    ${id}${shape[0]}"${label}"${shape[1]}`;
  }

  _sanitizeId(id) {
    return id.replace(/[^a-zA-Z0-9_]/g, '_');
  }

  _getShape(category) {
    const shapes = {
      compute: ['[', ']'],
      network: ['([', '])'],
      storage: ['[(', ')]'],
      database: ['[(', ')]'],
      security: ['{{', '}}'],
      monitoring: ['>', ']'],
      messaging: ['[/', '\\]'],
      cdn: ['(', ')'],
      other: ['[', ']'],
      data: ['[/', '/]'],
    };
    return shapes[category] || shapes.other;
  }

  _getIcon(category, type) {
    const icons = {
      compute: '🖥️',
      network: '🌐',
      storage: '💾',
      database: '🗄️',
      security: '🔒',
      monitoring: '📊',
      messaging: '📨',
      cdn: '⚡',
      other: '📦',
      data: '📑',
    };
    return icons[category] || icons.other;
  }

  _getEdgeStyle(edge, theme) {
    const styles = {
      depends_on: '-->',
      reference: '-. ref .->',
      network: '== net ==>',
      volume: '-. vol .->',
    };
    return styles[edge.type] || '-->';
  }

  _getGroupStyle(groupName, theme) {
    const colors = theme.groupColors || {
      compute: 'fill:#e3f2fd,stroke:#1565c0,color:#1565c0',
      network: 'fill:#e8f5e9,stroke:#2e7d32,color:#2e7d32',
      storage: 'fill:#fff3e0,stroke:#e65100,color:#e65100',
      database: 'fill:#fce4ec,stroke:#c62828,color:#c62828',
      security: 'fill:#f3e5f5,stroke:#6a1b9a,color:#6a1b9a',
      monitoring: 'fill:#e0f7fa,stroke:#00695c,color:#00695c',
      messaging: 'fill:#fff8e1,stroke:#f57f17,color:#f57f17',
      cdn: 'fill:#f1f8e9,stroke:#558b2f,color:#558b2f',
    };
    return colors[groupName] || null;
  }

  _getCategoryStyle(category, theme) {
    const styles = theme.nodeStyles || {
      compute: 'fill:#bbdefb,stroke:#1565c0,stroke-width:2px,color:#0d47a1',
      network: 'fill:#c8e6c9,stroke:#2e7d32,stroke-width:2px,color:#1b5e20',
      storage: 'fill:#ffe0b2,stroke:#e65100,stroke-width:2px,color:#bf360c',
      database: 'fill:#f8bbd0,stroke:#c62828,stroke-width:2px,color:#b71c1c',
      security: 'fill:#e1bee7,stroke:#6a1b9a,stroke-width:2px,color:#4a148c',
      monitoring: 'fill:#b2ebf2,stroke:#00695c,stroke-width:2px,color:#004d40',
      messaging: 'fill:#fff9c4,stroke:#f57f17,stroke-width:2px,color:#e65100',
      cdn: 'fill:#dcedc8,stroke:#558b2f,stroke-width:2px,color:#33691e',
    };
    return styles[category] || null;
  }

  _formatGroupName(name) {
    return name.charAt(0).toUpperCase() + name.slice(1);
  }
}

export default MermaidGenerator;
