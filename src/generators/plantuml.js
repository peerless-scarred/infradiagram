/**
 * PlantUML Diagram Generator
 *
 * Generates PlantUML markup from an InfraGraph.
 * Uses deployment diagram syntax with packages for grouping.
 */

export class PlantUMLGenerator {
  generate(graph, options = {}) {
    const direction = options.direction || 'TB';
    const theme = options.theme || {};
    const showCosts = options.showCosts || false;
    const groupBy = options.groupBy || 'type';
    const showDeps = options.showDeps !== false;

    const lines = [];

    // Header
    lines.push('@startuml InfraDiagram');
    lines.push('');

    // Direction
    const dirMap = { TB: 'top to bottom', BT: 'bottom to top', LR: 'left to right', RL: 'right to left' };
    lines.push(`${dirMap[direction] || 'top to bottom'} direction`);
    lines.push('');

    // Skinparams
    lines.push('skinparam backgroundColor ' + (theme.background || '#FEFEFE'));
    lines.push('skinparam defaultFontName ' + (theme.fontFamily || 'Helvetica'));
    lines.push('skinparam packageStyle rectangle');
    lines.push('skinparam shadowing false');
    lines.push('skinparam roundCorner 10');
    lines.push('skinparam componentStyle rectangle');
    lines.push('');

    // Category skinparams
    for (const [cat, colors] of Object.entries(this._getCategoryColors(theme))) {
      lines.push(`skinparam package<<${cat}>> {`);
      lines.push(`  BackgroundColor ${colors.fill}`);
      lines.push(`  BorderColor ${colors.border}`);
      lines.push(`  FontColor ${colors.text}`);
      lines.push('}');
    }
    lines.push('');

    // Grouped nodes
    if (groupBy !== 'none') {
      const groups = graph.groupBy(groupBy === 'type' ? 'category' : groupBy);

      for (const [groupName, nodes] of groups) {
        const displayName = this._formatGroupName(groupName);
        lines.push(`package "${displayName}" <<${groupName}>> {`);

        for (const node of nodes) {
          lines.push(this._renderNode(node, theme, showCosts));
        }
        lines.push('}');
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
        const from = this._sanitizeId(edge.from);
        const to = this._sanitizeId(edge.to);
        const arrow = this._getArrow(edge.type);
        const label = edge.label ? ` : ${edge.label}` : '';
        lines.push(`${from} ${arrow} ${to}${label}`);
      }
    }

    lines.push('');
    lines.push('@enduml');

    return lines.join('\n');
  }

  _renderNode(node, theme, showCosts) {
    const id = this._sanitizeId(node.id);
    const stereotype = this._getStereotype(node.category);
    const colors = this._getNodeColor(node.category, theme);
    let label = node.name;

    if (showCosts && node.metadata?.estimatedMonthlyCost) {
      label += `\\n$${node.metadata.estimatedMonthlyCost}/mo`;
    }

    const component = this._getComponentType(node.category);
    return `  ${component} "${label}\\n<size:10>${node.type}</size>" as ${id} ${colors} ${stereotype}`;
  }

  _sanitizeId(id) {
    return id.replace(/[^a-zA-Z0-9_]/g, '_');
  }

  _getComponentType(category) {
    const types = {
      compute: 'node',
      network: 'cloud',
      storage: 'storage',
      database: 'database',
      security: 'component',
      monitoring: 'component',
      messaging: 'queue',
      cdn: 'cloud',
      other: 'component',
    };
    return types[category] || 'component';
  }

  _getStereotype(category) {
    return `<<${category}>>`;
  }

  _getNodeColor(category, theme) {
    const colors = {
      compute: '#bbdefb',
      network: '#c8e6c9',
      storage: '#ffe0b2',
      database: '#f8bbd0',
      security: '#e1bee7',
      monitoring: '#b2ebf2',
      messaging: '#fff9c4',
      cdn: '#dcedc8',
      other: '#e0e0e0',
    };
    return `#${(colors[category] || colors.other).slice(1)}`;
  }

  _getArrow(type) {
    const arrows = {
      depends_on: '-->',
      reference: '..>',
      network: '==>',
      volume: '.>',
    };
    return arrows[type] || '-->';
  }

  _getCategoryColors(theme) {
    return theme.plantumlColors || {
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
  }

  _formatGroupName(name) {
    return name.charAt(0).toUpperCase() + name.slice(1);
  }
}

export default PlantUMLGenerator;
