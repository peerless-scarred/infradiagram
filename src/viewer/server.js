/**
 * Interactive Web Viewer
 *
 * Launches a local web server that renders an interactive diagram
 * with pan/zoom, search, filtering, and live reload.
 */

import { createServer } from 'http';
import { loadTheme } from '../themes/loader.js';
import { MermaidGenerator } from '../generators/mermaid.js';

/**
 * Start the interactive viewer.
 * @param {InfraGraph} graph
 * @param {object} options
 */
export async function startViewer(graph, options = {}) {
  const { port = 3847, theme = loadTheme('default'), autoOpen = true } = options;

  const generator = new MermaidGenerator();
  const mermaidMarkup = generator.generate(graph, { format: 'mermaid', theme, direction: 'TB' });

  const html = generateViewerHTML(graph, mermaidMarkup, theme);

  const server = createServer((req, res) => {
    if (req.url === '/api/graph') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(graph));
      return;
    }

    if (req.url === '/api/mermaid') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end(mermaidMarkup);
      return;
    }

    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(html);
  });

  server.listen(port, () => {
    const url = `http://localhost:${port}`;
    console.log(`\n🏗️  InfraDiagram Viewer running at ${url}\n`);
    console.log(`   Resources: ${graph.nodes.length}`);
    console.log(`   Dependencies: ${graph.edges.length}`);
    console.log(`\n   Press Ctrl+C to stop\n`);

    if (autoOpen) {
      import('open').then(mod => mod.default(url)).catch(() => {});
    }
  });

  return server;
}

function generateViewerHTML(graph, mermaidMarkup, theme) {
  const categories = [...new Set(graph.nodes.map(n => n.category))].sort();
  const providers = [...new Set(graph.nodes.map(n => n.provider))].sort();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>InfraDiagram Viewer</title>
  <script src="https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: ${theme.fontFamily || '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'};
      background: ${theme.background || '#f8f9fa'};
      color: ${theme.fontColor || '#333'};
      overflow: hidden;
      height: 100vh;
    }

    /* Header */
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 24px;
      background: #1a1a2e;
      color: #fff;
      border-bottom: 2px solid #e94560;
      z-index: 100;
    }
    .header h1 { font-size: 18px; font-weight: 600; }
    .header h1 span { color: #e94560; }
    .header .stats { font-size: 13px; opacity: 0.8; }

    /* Toolbar */
    .toolbar {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 24px;
      background: #fff;
      border-bottom: 1px solid #e0e0e0;
      flex-wrap: wrap;
    }
    .toolbar input[type="text"] {
      padding: 6px 12px;
      border: 1px solid #ccc;
      border-radius: 4px;
      font-size: 13px;
      width: 200px;
    }
    .toolbar select {
      padding: 6px 8px;
      border: 1px solid #ccc;
      border-radius: 4px;
      font-size: 13px;
    }
    .toolbar button {
      padding: 6px 14px;
      border: 1px solid #ccc;
      border-radius: 4px;
      background: #fff;
      cursor: pointer;
      font-size: 13px;
      transition: all 0.2s;
    }
    .toolbar button:hover { background: #e3f2fd; border-color: #1565c0; }
    .toolbar button.active { background: #1565c0; color: #fff; border-color: #1565c0; }
    .toolbar .separator { width: 1px; height: 24px; background: #ddd; }

    /* Main content */
    .content {
      display: flex;
      height: calc(100vh - 100px);
    }

    /* Sidebar */
    .sidebar {
      width: 280px;
      min-width: 280px;
      background: #fff;
      border-right: 1px solid #e0e0e0;
      overflow-y: auto;
      padding: 16px;
    }
    .sidebar h3 { font-size: 13px; text-transform: uppercase; color: #888; margin: 16px 0 8px; letter-spacing: 0.5px; }
    .sidebar h3:first-child { margin-top: 0; }
    .resource-list { list-style: none; }
    .resource-list li {
      padding: 6px 10px;
      border-radius: 4px;
      cursor: pointer;
      font-size: 13px;
      display: flex;
      align-items: center;
      gap: 8px;
      transition: background 0.15s;
    }
    .resource-list li:hover { background: #f0f0f0; }
    .resource-list li .icon { width: 20px; text-align: center; }
    .resource-list li .name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .resource-list li .type { font-size: 11px; color: #999; }

    /* Diagram area */
    .diagram-area {
      flex: 1;
      overflow: auto;
      padding: 24px;
      display: flex;
      justify-content: center;
      align-items: flex-start;
    }
    .diagram-area .mermaid { max-width: 100%; }
    .diagram-area svg { max-width: none !important; cursor: grab; }
    .diagram-area svg:active { cursor: grabbing; }

    /* Detail panel */
    .detail-panel {
      position: fixed;
      right: 0;
      top: 100px;
      width: 320px;
      background: #fff;
      border-left: 1px solid #e0e0e0;
      box-shadow: -2px 0 8px rgba(0,0,0,0.1);
      padding: 20px;
      overflow-y: auto;
      max-height: calc(100vh - 100px);
      display: none;
      z-index: 50;
    }
    .detail-panel.visible { display: block; }
    .detail-panel h2 { font-size: 16px; margin-bottom: 12px; }
    .detail-panel .close { position: absolute; right: 12px; top: 12px; cursor: pointer; font-size: 18px; color: #999; }
    .detail-panel table { width: 100%; font-size: 13px; border-collapse: collapse; }
    .detail-panel table td { padding: 4px 0; vertical-align: top; }
    .detail-panel table td:first-child { font-weight: 600; width: 100px; color: #666; }

    /* Badge */
    .badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 10px;
      font-size: 11px;
      font-weight: 600;
    }
    .badge-compute { background: #e3f2fd; color: #1565c0; }
    .badge-network { background: #e8f5e9; color: #2e7d32; }
    .badge-storage { background: #fff3e0; color: #e65100; }
    .badge-database { background: #fce4ec; color: #c62828; }
    .badge-security { background: #f3e5f5; color: #6a1b9a; }
    .badge-monitoring { background: #e0f7fa; color: #00695c; }
    .badge-messaging { background: #fff8e1; color: #f57f17; }
    .badge-other { background: #f5f5f5; color: #616161; }
  </style>
</head>
<body>
  <div class="header">
    <h1>🏗️ <span>Infra</span>Diagram</h1>
    <div class="stats">${graph.nodes.length} resources · ${graph.edges.length} dependencies</div>
  </div>

  <div class="toolbar">
    <input type="text" id="search" placeholder="Search resources..." oninput="filterResources()">
    <div class="separator"></div>
    <select id="categoryFilter" onchange="filterResources()">
      <option value="">All Categories</option>
      ${categories.map(c => `<option value="${c}">${c}</option>`).join('')}
    </select>
    <select id="providerFilter" onchange="filterResources()">
      <option value="">All Providers</option>
      ${providers.map(p => `<option value="${p}">${p}</option>`).join('')}
    </select>
    <div class="separator"></div>
    <button onclick="zoomIn()">🔍+</button>
    <button onclick="zoomOut()">🔍−</button>
    <button onclick="resetZoom()">Reset</button>
    <div class="separator"></div>
    <button onclick="exportSVG()">Export SVG</button>
    <button onclick="copyMermaid()">Copy Mermaid</button>
  </div>

  <div class="content">
    <div class="sidebar">
      <h3>Resources</h3>
      <ul class="resource-list" id="resourceList">
        ${graph.nodes.map(n => `
          <li data-id="${n.id}" data-category="${n.category}" data-provider="${n.provider}" onclick="showDetail('${n.id.replace(/'/g, "\\'")}')">
            <span class="icon">${getIcon(n.category)}</span>
            <span class="name">${n.name}</span>
            <span class="badge badge-${n.category}">${n.category}</span>
          </li>
        `).join('')}
      </ul>
    </div>

    <div class="diagram-area" id="diagramArea">
      <div class="mermaid" id="mermaidDiagram">
${mermaidMarkup}
      </div>
    </div>
  </div>

  <div class="detail-panel" id="detailPanel">
    <span class="close" onclick="hideDetail()">✕</span>
    <div id="detailContent"></div>
  </div>

  <script>
    // Initialize Mermaid
    mermaid.initialize({
      startOnLoad: true,
      theme: '${theme.mermaidTheme || 'default'}',
      securityLevel: 'loose',
    });

    // Graph data
    const graphData = ${JSON.stringify(graph)};
    let currentZoom = 1;

    // Icons
    function getIcon(category) {
      const icons = {
        compute: '🖥️', network: '🌐', storage: '💾', database: '🗄️',
        security: '🔒', monitoring: '📊', messaging: '📨', cdn: '⚡', other: '📦'
      };
      return icons[category] || '📦';
    }

    // Filter
    function filterResources() {
      const search = document.getElementById('search').value.toLowerCase();
      const category = document.getElementById('categoryFilter').value;
      const provider = document.getElementById('providerFilter').value;
      const items = document.querySelectorAll('.resource-list li');

      items.forEach(item => {
        const matchSearch = !search || item.textContent.toLowerCase().includes(search);
        const matchCat = !category || item.dataset.category === category;
        const matchProv = !provider || item.dataset.provider === provider;
        item.style.display = (matchSearch && matchCat && matchProv) ? '' : 'none';
      });
    }

    // Zoom
    function zoomIn() { currentZoom = Math.min(currentZoom + 0.2, 3); applyZoom(); }
    function zoomOut() { currentZoom = Math.max(currentZoom - 0.2, 0.3); applyZoom(); }
    function resetZoom() { currentZoom = 1; applyZoom(); }
    function applyZoom() {
      const svg = document.querySelector('#mermaidDiagram svg');
      if (svg) svg.style.transform = 'scale(' + currentZoom + ')';
    }

    // Detail panel
    function showDetail(nodeId) {
      const node = graphData.nodes.find(n => n.id === nodeId);
      if (!node) return;

      const deps = graphData.edges.filter(e => e.from === nodeId);
      const dependents = graphData.edges.filter(e => e.to === nodeId);

      let html = '<h2>' + getIcon(node.category) + ' ' + node.name + '</h2>';
      html += '<table>';
      html += '<tr><td>Type</td><td>' + node.type + '</td></tr>';
      html += '<tr><td>Provider</td><td>' + node.provider + '</td></tr>';
      html += '<tr><td>Category</td><td><span class="badge badge-' + node.category + '">' + node.category + '</span></td></tr>';
      html += '</table>';

      if (deps.length) {
        html += '<h3 style="margin-top:16px;font-size:13px;color:#888;">Depends On (' + deps.length + ')</h3>';
        html += '<ul style="list-style:none;padding:0;font-size:13px;">';
        deps.forEach(d => { html += '<li style="padding:3px 0;cursor:pointer;" onclick="showDetail(\\'' + d.to.replace(/'/g, "\\\\'") + '\\')">' + d.to + ' <small style="color:#999;">' + d.label + '</small></li>'; });
        html += '</ul>';
      }

      if (dependents.length) {
        html += '<h3 style="margin-top:16px;font-size:13px;color:#888;">Depended On By (' + dependents.length + ')</h3>';
        html += '<ul style="list-style:none;padding:0;font-size:13px;">';
        dependents.forEach(d => { html += '<li style="padding:3px 0;cursor:pointer;" onclick="showDetail(\\'' + d.from.replace(/'/g, "\\\\'") + '\\')">' + d.from + '</li>'; });
        html += '</ul>';
      }

      if (Object.keys(node.metadata || {}).length) {
        html += '<h3 style="margin-top:16px;font-size:13px;color:#888;">Metadata</h3>';
        html += '<pre style="font-size:11px;background:#f5f5f5;padding:8px;border-radius:4px;overflow-x:auto;">' + JSON.stringify(node.metadata, null, 2) + '</pre>';
      }

      document.getElementById('detailContent').innerHTML = html;
      document.getElementById('detailPanel').classList.add('visible');
    }

    function hideDetail() {
      document.getElementById('detailPanel').classList.remove('visible');
    }

    // Export
    function exportSVG() {
      const svg = document.querySelector('#mermaidDiagram svg');
      if (!svg) return alert('No diagram rendered');
      const data = new XMLSerializer().serializeToString(svg);
      const blob = new Blob([data], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'infradiagram.svg'; a.click();
      URL.revokeObjectURL(url);
    }

    function copyMermaid() {
      fetch('/api/mermaid').then(r => r.text()).then(text => {
        navigator.clipboard.writeText(text).then(() => alert('Mermaid markup copied!'));
      });
    }
  </script>
</body>
</html>`;
}

function getIcon(category) {
  const icons = {
    compute: '🖥️', network: '🌐', storage: '💾', database: '🗄️',
    security: '🔒', monitoring: '📊', messaging: '📨', cdn: '⚡', other: '📦',
  };
  return icons[category] || '📦';
}

export default startViewer;
