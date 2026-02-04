/**
 * InfraDiagram — Core module
 *
 * Orchestrates parsing, generation, analysis, and export of
 * infrastructure diagrams from IaC configuration files.
 */

import { TerraformParser } from './parsers/terraform.js';
import { CloudFormationParser } from './parsers/cloudformation.js';
import { KubernetesParser } from './parsers/kubernetes.js';
import { DockerComposeParser } from './parsers/docker-compose.js';
import { MermaidGenerator } from './generators/mermaid.js';
import { GraphvizGenerator } from './generators/graphviz.js';
import { PlantUMLGenerator } from './generators/plantuml.js';
import { Exporter } from './exporters/exporter.js';
import { DependencyAnalyzer } from './utils/dependency-analyzer.js';
import { CostEstimator } from './utils/cost-estimator.js';

export class InfraDiagram {
  constructor() {
    this.parsers = {
      terraform: new TerraformParser(),
      cloudformation: new CloudFormationParser(),
      kubernetes: new KubernetesParser(),
      'docker-compose': new DockerComposeParser(),
    };

    this.generators = {
      mermaid: new MermaidGenerator(),
      graphviz: new GraphvizGenerator(),
      plantuml: new PlantUMLGenerator(),
    };

    this.exporter = new Exporter();
    this.dependencyAnalyzer = new DependencyAnalyzer();
    this.costEstimator = new CostEstimator();
  }

  /**
   * Parse an infrastructure file or directory into a graph representation.
   * @param {string} inputPath - Path to the file or directory
   * @param {string} fileType - One of: terraform, cloudformation, kubernetes, docker-compose
   * @returns {Promise<InfraGraph>} Parsed graph with nodes and edges
   */
  async parse(inputPath, fileType) {
    const parser = this.parsers[fileType];
    if (!parser) {
      throw new Error(`Unsupported file type: ${fileType}. Supported: ${Object.keys(this.parsers).join(', ')}`);
    }
    return parser.parse(inputPath);
  }

  /**
   * Generate diagram markup from a parsed graph.
   * @param {InfraGraph} graph - Parsed infrastructure graph
   * @param {object} options - Generation options
   * @returns {string} Diagram markup (Mermaid, DOT, or PlantUML)
   */
  generate(graph, options = {}) {
    const format = options.format || 'mermaid';
    const generator = this.generators[format];
    if (!generator) {
      throw new Error(`Unsupported format: ${format}. Supported: ${Object.keys(this.generators).join(', ')}`);
    }
    return generator.generate(graph, options);
  }

  /**
   * Export a diagram to an image or document format.
   * @param {string} diagramMarkup - The diagram markup string
   * @param {object} options - Export options (format, exportFormat, outputPath, width, height)
   */
  async export(diagramMarkup, options = {}) {
    return this.exporter.export(diagramMarkup, options);
  }

  /**
   * Analyze the infrastructure graph for dependencies, cycles, and costs.
   * @param {InfraGraph} graph - Parsed infrastructure graph
   * @param {object} options - Analysis options
   * @returns {object} Analysis results
   */
  analyze(graph, options = {}) {
    const result = {};

    if (options.deps) {
      const depAnalysis = this.dependencyAnalyzer.analyze(graph);
      result.cycles = depAnalysis.cycles;
      result.maxDepth = depAnalysis.maxDepth;
      result.roots = depAnalysis.roots;
      result.leaves = depAnalysis.leaves;
      result.dependencyTree = depAnalysis.tree;
    }

    if (options.costs) {
      const costAnalysis = this.costEstimator.estimate(graph);
      result.costs = costAnalysis.items;
      result.totalMonthlyCost = costAnalysis.total;
    }

    result.nodeCount = graph.nodes.length;
    result.edgeCount = graph.edges.length;

    return result;
  }
}

export default InfraDiagram;
