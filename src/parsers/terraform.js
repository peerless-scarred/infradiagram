/**
 * Terraform Parser
 *
 * Parses .tf files (HCL2) and .tf.json files into an InfraGraph.
 * Handles resource blocks, data sources, modules, variables, and outputs.
 * Extracts dependency information from depends_on and interpolation references.
 */

import { readFileSync, statSync, readdirSync } from 'fs';
import { join, extname } from 'path';
import { InfraGraph } from '../utils/graph.js';

export class TerraformParser {
  /**
   * Parse Terraform files at the given path.
   * @param {string} inputPath - File or directory path
   * @returns {Promise<InfraGraph>}
   */
  async parse(inputPath) {
    const graph = new InfraGraph();
    const files = this._collectFiles(inputPath);

    const allBlocks = [];
    for (const file of files) {
      const content = readFileSync(file, 'utf-8');
      const blocks = this._parseHCL(content, file);
      allBlocks.push(...blocks);
    }

    // First pass: add all nodes
    for (const block of allBlocks) {
      if (block.blockType === 'resource') {
        graph.addNode({
          id: `${block.type}.${block.name}`,
          name: block.name,
          type: block.type,
          provider: this._extractProvider(block.type),
          metadata: {
            module: block.module || 'root',
            file: block.file,
          },
          config: block.config,
        });
      } else if (block.blockType === 'data') {
        graph.addNode({
          id: `data.${block.type}.${block.name}`,
          name: `data.${block.name}`,
          type: `data.${block.type}`,
          provider: this._extractProvider(block.type),
          category: 'data',
          metadata: {
            isDataSource: true,
            file: block.file,
          },
          config: block.config,
        });
      }
    }

    // Second pass: extract edges
    for (const block of allBlocks) {
      if (block.blockType !== 'resource' && block.blockType !== 'data') continue;

      const nodeId = block.blockType === 'resource'
        ? `${block.type}.${block.name}`
        : `data.${block.type}.${block.name}`;

      // Explicit depends_on
      if (block.config.depends_on) {
        const deps = Array.isArray(block.config.depends_on) ? block.config.depends_on : [block.config.depends_on];
        for (const dep of deps) {
          const depId = typeof dep === 'string' ? dep : String(dep);
          if (graph.getNode(depId)) {
            graph.addEdge({ from: nodeId, to: depId, type: 'depends_on', label: 'depends_on' });
          }
        }
      }

      // Implicit references via interpolation (e.g., aws_instance.web.id)
      const refs = this._extractReferences(JSON.stringify(block.config));
      for (const ref of refs) {
        if (ref !== nodeId && graph.getNode(ref)) {
          graph.addEdge({ from: nodeId, to: ref, type: 'reference', label: 'ref' });
        }
      }
    }

    graph.metadata = {
      fileType: 'terraform',
      fileCount: files.length,
      blockCount: allBlocks.length,
    };

    return graph;
  }

  _collectFiles(inputPath) {
    const stat = statSync(inputPath);
    if (stat.isFile()) return [inputPath];

    return readdirSync(inputPath)
      .filter(f => f.endsWith('.tf') || f.endsWith('.tf.json'))
      .map(f => join(inputPath, f));
  }

  /**
   * Lightweight HCL parser that extracts resource, data, variable, and output blocks.
   * Handles the subset of HCL2 commonly used in Terraform configs.
   */
  _parseHCL(content, file) {
    const blocks = [];

    // Remove comments
    const cleaned = content
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/#[^\n]*/g, '')
      .replace(/\/\/[^\n]*/g, '');

    // Match resource blocks: resource "type" "name" { ... }
    const resourceRegex = /\b(resource|data)\s+"([^"]+)"\s+"([^"]+)"\s*\{/g;
    let match;

    while ((match = resourceRegex.exec(cleaned)) !== null) {
      const blockType = match[1];
      const type = match[2];
      const name = match[3];
      const startIdx = match.index + match[0].length;
      const config = this._extractBlock(cleaned, startIdx);

      blocks.push({
        blockType,
        type,
        name,
        config: this._parseBlockContent(config),
        file,
      });
    }

    // Match module blocks
    const moduleRegex = /\bmodule\s+"([^"]+)"\s*\{/g;
    while ((match = moduleRegex.exec(cleaned)) !== null) {
      const name = match[1];
      const startIdx = match.index + match[0].length;
      const config = this._extractBlock(cleaned, startIdx);

      blocks.push({
        blockType: 'module',
        type: 'module',
        name,
        config: this._parseBlockContent(config),
        file,
      });
    }

    return blocks;
  }

  /**
   * Extract a balanced brace block starting from the given index.
   */
  _extractBlock(content, startIdx) {
    let depth = 1;
    let i = startIdx;
    while (i < content.length && depth > 0) {
      if (content[i] === '{') depth++;
      else if (content[i] === '}') depth--;
      i++;
    }
    return content.slice(startIdx, i - 1);
  }

  /**
   * Parse block content into a simple key-value object.
   */
  _parseBlockContent(content) {
    const result = {};

    // Match simple key = value pairs
    const kvRegex = /(\w+)\s*=\s*(?:"([^"]*)"|\[([^\]]*)\]|(\S+))/g;
    let match;
    while ((match = kvRegex.exec(content)) !== null) {
      const key = match[1];
      if (match[2] !== undefined) {
        result[key] = match[2];
      } else if (match[3] !== undefined) {
        result[key] = match[3].split(',').map(s => s.trim().replace(/"/g, '')).filter(Boolean);
      } else {
        result[key] = match[4];
      }
    }

    // Extract depends_on specifically
    const depsMatch = content.match(/depends_on\s*=\s*\[([\s\S]*?)\]/);
    if (depsMatch) {
      result.depends_on = depsMatch[1]
        .split(',')
        .map(s => s.trim().replace(/"/g, '').replace(/\s/g, ''))
        .filter(Boolean);
    }

    return result;
  }

  /**
   * Extract resource references from interpolated strings.
   * Matches patterns like: aws_instance.web, module.vpc
   */
  _extractReferences(str) {
    const refs = new Set();
    // Match resource type.name patterns (provider_resource.name)
    const refRegex = /\b([a-z][a-z0-9]*_[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*)/g;
    let match;
    while ((match = refRegex.exec(str)) !== null) {
      // Only include if it looks like a valid terraform resource reference
      const ref = match[1];
      if (!ref.includes('..') && !ref.startsWith('var.') && !ref.startsWith('local.')) {
        refs.add(ref);
      }
    }
    return [...refs];
  }

  _extractProvider(resourceType) {
    if (!resourceType) return 'unknown';
    const parts = resourceType.split('_');
    if (parts.length < 2) return resourceType;

    const providerMap = {
      aws: 'aws',
      azurerm: 'azure',
      google: 'gcp',
      digitalocean: 'digitalocean',
      linode: 'linode',
      cloudflare: 'cloudflare',
      github: 'github',
      kubernetes: 'kubernetes',
      helm: 'helm',
      docker: 'docker',
      null: 'null',
      random: 'random',
      local: 'local',
      tls: 'tls',
      archive: 'archive',
    };

    return providerMap[parts[0]] || parts[0];
  }
}

export default TerraformParser;
