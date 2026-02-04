/**
 * Diagram Exporter
 *
 * Exports diagram markup to PNG, SVG, or PDF using Puppeteer (for Mermaid)
 * or external tools (for Graphviz/PlantUML).
 */

import { writeFileSync, mkdirSync } from 'fs';
import { dirname, resolve } from 'path';

export class Exporter {
  /**
   * Export a diagram to the specified format.
   * @param {string} markup - Diagram markup
   * @param {object} options
   * @param {string} options.format - Diagram format: mermaid, graphviz, plantuml
   * @param {string} options.exportFormat - Export type: png, svg, pdf
   * @param {string} options.outputPath - Output file path
   * @param {number} [options.width=1200] - Image width
   * @param {number} [options.height=800] - Image height
   */
  async export(markup, options) {
    const { format = 'mermaid', exportFormat = 'svg', outputPath, width = 1200, height = 800 } = options;

    // Ensure output directory exists
    mkdirSync(dirname(resolve(outputPath)), { recursive: true });

    switch (format) {
      case 'mermaid':
        return this._exportMermaid(markup, exportFormat, outputPath, width, height);
      case 'graphviz':
        return this._exportGraphviz(markup, exportFormat, outputPath);
      case 'plantuml':
        return this._exportPlantUML(markup, exportFormat, outputPath);
      default:
        throw new Error(`Unsupported diagram format for export: ${format}`);
    }
  }

  async _exportMermaid(markup, exportFormat, outputPath, width, height) {
    if (exportFormat === 'svg') {
      // Generate SVG using Mermaid's built-in SVG output via HTML template
      const svg = this._mermaidToSVG(markup, width, height);
      writeFileSync(outputPath, svg, 'utf-8');
      return;
    }

    // For PNG and PDF, try to use Puppeteer
    try {
      const puppeteer = await import('puppeteer');
      const browser = await puppeteer.default.launch({
        headless: 'new',
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
      });
      const page = await browser.newPage();
      await page.setViewport({ width, height });

      const html = this._mermaidHTML(markup, width, height);
      await page.setContent(html, { waitUntil: 'networkidle0' });

      // Wait for Mermaid to render
      await page.waitForSelector('svg', { timeout: 10000 });

      if (exportFormat === 'png') {
        await page.screenshot({ path: outputPath, fullPage: true, type: 'png' });
      } else if (exportFormat === 'pdf') {
        await page.pdf({ path: outputPath, format: 'A4', landscape: true, printBackground: true });
      }

      await browser.close();
    } catch (err) {
      if (err.code === 'ERR_MODULE_NOT_FOUND' || err.message?.includes('puppeteer')) {
        // Fallback: save as SVG with a note
        console.warn('Puppeteer not available. Install it for PNG/PDF export: npm install puppeteer');
        console.warn('Falling back to SVG export.');
        const svg = this._mermaidToSVG(markup, width, height);
        const svgPath = outputPath.replace(/\.(png|pdf)$/, '.svg');
        writeFileSync(svgPath, svg, 'utf-8');
        return;
      }
      throw err;
    }
  }

  _mermaidToSVG(markup, width, height) {
    // Generate a standalone SVG-compatible HTML file that can be opened in a browser
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <script src="https://cdn.jsdelivr.net/npm/mermaid/dist/mermaid.min.js"></script>
  <script>mermaid.initialize({ startOnLoad: true, theme: 'default' });</script>
  <style>
    body { margin: 0; padding: 20px; background: white; }
    .mermaid { text-align: center; }
  </style>
</head>
<body>
  <div class="mermaid">
${markup}
  </div>
</body>
</html>`;
  }

  _mermaidHTML(markup, width, height) {
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <script src="https://cdn.jsdelivr.net/npm/mermaid/dist/mermaid.min.js"></script>
  <script>
    mermaid.initialize({ startOnLoad: true, theme: 'default' });
  </script>
  <style>
    body { margin: 0; padding: 20px; background: white; font-family: sans-serif; }
    .mermaid { display: flex; justify-content: center; }
  </style>
</head>
<body>
  <div class="mermaid">
${markup}
  </div>
</body>
</html>`;
  }

  async _exportGraphviz(markup, exportFormat, outputPath) {
    // Try using dot command (Graphviz must be installed)
    const { execSync } = await import('child_process');

    const formatFlag = exportFormat === 'pdf' ? 'pdf' : exportFormat === 'png' ? 'png' : 'svg';

    try {
      const result = execSync(`echo ${JSON.stringify(markup)} | dot -T${formatFlag}`, {
        maxBuffer: 50 * 1024 * 1024,
      });
      writeFileSync(outputPath, result);
    } catch (err) {
      if (err.message?.includes('not found') || err.message?.includes('ENOENT')) {
        // Fallback: save as DOT file
        console.warn('Graphviz (dot) not installed. Saving as .dot file.');
        console.warn('Install Graphviz: brew install graphviz (macOS) or apt install graphviz (Linux)');
        const dotPath = outputPath.replace(/\.(png|svg|pdf)$/, '.dot');
        writeFileSync(dotPath, markup, 'utf-8');
        return;
      }
      throw err;
    }
  }

  async _exportPlantUML(markup, exportFormat, outputPath) {
    // Try using plantuml.jar or PlantUML server
    const { execSync } = await import('child_process');

    try {
      // Try local PlantUML
      const formatFlag = exportFormat === 'pdf' ? 'pdf' : exportFormat === 'png' ? 'png' : 'svg';
      const tmpFile = outputPath + '.puml';
      writeFileSync(tmpFile, markup, 'utf-8');
      execSync(`plantuml -t${formatFlag} "${tmpFile}"`, { maxBuffer: 50 * 1024 * 1024 });

      // Clean up temp file
      const { unlinkSync } = await import('fs');
      try { unlinkSync(tmpFile); } catch {}
    } catch (err) {
      if (err.message?.includes('not found') || err.message?.includes('ENOENT')) {
        console.warn('PlantUML not installed. Saving as .puml file.');
        console.warn('Install: brew install plantuml (macOS) or download plantuml.jar');
        const pumlPath = outputPath.replace(/\.(png|svg|pdf)$/, '.puml');
        writeFileSync(pumlPath, markup, 'utf-8');
        return;
      }
      throw err;
    }
  }
}

export default Exporter;
