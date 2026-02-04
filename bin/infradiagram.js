#!/usr/bin/env node

/**
 * InfraDiagram CLI
 * Generate infrastructure diagrams from code and configuration files.
 *
 * Usage:
 *   infradiagram generate <input> [options]
 *   infradiagram view <input> [options]
 *   infradiagram analyze <input> [options]
 *   infradiagram export <input> [options]
 */

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

import { InfraDiagram } from '../src/index.js';
import { detectFileType } from '../src/utils/detector.js';
import { loadTheme } from '../src/themes/loader.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf-8'));

const program = new Command();

program
  .name('infradiagram')
  .description(chalk.bold('🏗️  InfraDiagram') + ' — Generate infrastructure diagrams from code')
  .version(pkg.version, '-v, --version');

// ── generate ──────────────────────────────────────────────────────────
program
  .command('generate')
  .description('Generate a diagram from infrastructure files')
  .argument('<input>', 'Input file or directory path')
  .option('-f, --format <format>', 'Output format: mermaid, graphviz, plantuml', 'mermaid')
  .option('-o, --output <file>', 'Output file path')
  .option('-t, --theme <theme>', 'Theme: default, dark, light, minimal, aws, gcp, azure', 'default')
  .option('--direction <dir>', 'Graph direction: TB, BT, LR, RL', 'TB')
  .option('--show-costs', 'Show cost estimation annotations', false)
  .option('--group-by <strategy>', 'Grouping: type, module, provider, none', 'type')
  .option('--no-deps', 'Hide dependency edges')
  .action(async (input, options) => {
    const spinner = ora('Parsing infrastructure files...').start();
    try {
      const infra = new InfraDiagram();
      const inputPath = resolve(input);
      const fileType = detectFileType(inputPath);
      spinner.text = `Detected ${chalk.cyan(fileType)} format`;

      const graph = await infra.parse(inputPath, fileType);
      spinner.text = `Found ${chalk.green(graph.nodes.length)} resources, ${chalk.green(graph.edges.length)} dependencies`;

      const theme = loadTheme(options.theme);
      const diagram = infra.generate(graph, {
        format: options.format,
        theme,
        direction: options.direction,
        showCosts: options.showCosts,
        groupBy: options.groupBy,
        showDeps: options.deps !== false,
      });

      if (options.output) {
        const { writeFileSync } = await import('fs');
        writeFileSync(resolve(options.output), diagram, 'utf-8');
        spinner.succeed(`Diagram written to ${chalk.green(options.output)}`);
      } else {
        spinner.succeed('Diagram generated');
        console.log('\n' + diagram);
      }
    } catch (err) {
      spinner.fail(chalk.red(err.message));
      if (process.env.DEBUG) console.error(err.stack);
      process.exit(1);
    }
  });

// ── export ────────────────────────────────────────────────────────────
program
  .command('export')
  .description('Export diagram to PNG, SVG, or PDF')
  .argument('<input>', 'Input file or directory path')
  .option('-f, --format <format>', 'Diagram format: mermaid, graphviz, plantuml', 'mermaid')
  .option('-e, --export-format <type>', 'Export type: png, svg, pdf', 'svg')
  .option('-o, --output <file>', 'Output file path')
  .option('-t, --theme <theme>', 'Theme name', 'default')
  .option('-w, --width <px>', 'Image width in pixels', '1200')
  .option('-h, --height <px>', 'Image height in pixels', '800')
  .action(async (input, options) => {
    const spinner = ora('Generating export...').start();
    try {
      const infra = new InfraDiagram();
      const inputPath = resolve(input);
      const fileType = detectFileType(inputPath);
      const graph = await infra.parse(inputPath, fileType);
      const theme = loadTheme(options.theme);
      const diagram = infra.generate(graph, { format: options.format, theme });

      const outputFile = options.output || `infradiagram-output.${options.exportFormat}`;
      await infra.export(diagram, {
        format: options.format,
        exportFormat: options.exportFormat,
        outputPath: resolve(outputFile),
        width: parseInt(options.width, 10),
        height: parseInt(options.height, 10),
      });
      spinner.succeed(`Exported to ${chalk.green(outputFile)}`);
    } catch (err) {
      spinner.fail(chalk.red(err.message));
      if (process.env.DEBUG) console.error(err.stack);
      process.exit(1);
    }
  });

// ── view ──────────────────────────────────────────────────────────────
program
  .command('view')
  .description('Open interactive web viewer')
  .argument('<input>', 'Input file or directory path')
  .option('-p, --port <port>', 'Server port', '3847')
  .option('-t, --theme <theme>', 'Theme name', 'default')
  .option('--no-open', 'Do not auto-open browser')
  .action(async (input, options) => {
    try {
      const infra = new InfraDiagram();
      const inputPath = resolve(input);
      const fileType = detectFileType(inputPath);
      const graph = await infra.parse(inputPath, fileType);
      const theme = loadTheme(options.theme);

      const { startViewer } = await import('../src/viewer/server.js');
      await startViewer(graph, {
        port: parseInt(options.port, 10),
        theme,
        autoOpen: options.open !== false,
      });
    } catch (err) {
      console.error(chalk.red('Error:'), err.message);
      if (process.env.DEBUG) console.error(err.stack);
      process.exit(1);
    }
  });

// ── analyze ───────────────────────────────────────────────────────────
program
  .command('analyze')
  .description('Analyze infrastructure dependencies and costs')
  .argument('<input>', 'Input file or directory path')
  .option('--costs', 'Show cost estimates', false)
  .option('--deps', 'Show dependency tree', false)
  .option('--stats', 'Show resource statistics', true)
  .option('--json', 'Output as JSON', false)
  .action(async (input, options) => {
    const spinner = ora('Analyzing infrastructure...').start();
    try {
      const infra = new InfraDiagram();
      const inputPath = resolve(input);
      const fileType = detectFileType(inputPath);
      const graph = await infra.parse(inputPath, fileType);

      spinner.succeed('Analysis complete\n');

      if (options.json) {
        const analysis = infra.analyze(graph, options);
        console.log(JSON.stringify(analysis, null, 2));
        return;
      }

      // Resource statistics
      if (options.stats) {
        console.log(chalk.bold.underline('Resource Statistics'));
        console.log(`  Total resources: ${chalk.cyan(graph.nodes.length)}`);
        console.log(`  Dependencies:    ${chalk.cyan(graph.edges.length)}`);

        const byType = {};
        graph.nodes.forEach(n => {
          byType[n.provider || 'unknown'] = (byType[n.provider || 'unknown'] || 0) + 1;
        });
        console.log(`\n  ${chalk.bold('By Provider:')}`);
        Object.entries(byType).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => {
          console.log(`    ${k}: ${chalk.green(v)}`);
        });
        console.log();
      }

      // Dependency analysis
      if (options.deps) {
        const analysis = infra.analyze(graph, { deps: true });
        console.log(chalk.bold.underline('Dependency Analysis'));
        if (analysis.cycles.length) {
          console.log(chalk.red(`  ⚠ Circular dependencies detected: ${analysis.cycles.length}`));
          analysis.cycles.forEach(c => console.log(`    ${c.join(' → ')}`));
        } else {
          console.log(chalk.green('  ✓ No circular dependencies'));
        }
        console.log(`  Max depth: ${chalk.cyan(analysis.maxDepth)}`);
        if (analysis.roots.length) {
          console.log(`  Root resources: ${analysis.roots.map(r => chalk.yellow(r)).join(', ')}`);
        }
        console.log();
      }

      // Cost estimation
      if (options.costs) {
        const analysis = infra.analyze(graph, { costs: true });
        console.log(chalk.bold.underline('Cost Estimation (Monthly)'));
        console.log(chalk.dim('  Note: Estimates are approximate based on default configurations\n'));
        analysis.costs.forEach(c => {
          const bar = '█'.repeat(Math.min(Math.round(c.monthlyCost / 10), 40));
          console.log(`  ${chalk.yellow(c.resource.padEnd(40))} $${c.monthlyCost.toFixed(2).padStart(8)} ${chalk.dim(bar)}`);
        });
        console.log(`\n  ${chalk.bold('Total estimated:')} ${chalk.green('$' + analysis.totalMonthlyCost.toFixed(2))}/month`);
      }
    } catch (err) {
      spinner.fail(chalk.red(err.message));
      if (process.env.DEBUG) console.error(err.stack);
      process.exit(1);
    }
  });

// ── parse & run ───────────────────────────────────────────────────────
program.parse();
