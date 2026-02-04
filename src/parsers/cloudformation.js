/**
 * CloudFormation Parser
 *
 * Parses AWS CloudFormation templates (YAML and JSON) into an InfraGraph.
 * Handles Resources, Outputs, Parameters, and intrinsic function references
 * (Ref, Fn::GetAtt, Fn::Sub, DependsOn).
 */

import { readFileSync, statSync, readdirSync } from 'fs';
import { join, extname } from 'path';
import yaml from 'js-yaml';
import { InfraGraph } from '../utils/graph.js';

export class CloudFormationParser {
  async parse(inputPath) {
    const graph = new InfraGraph();
    const files = this._collectFiles(inputPath);

    for (const file of files) {
      const content = readFileSync(file, 'utf-8');
      const template = this._parseTemplate(content, file);
      if (!template) continue;

      this._extractResources(template, graph, file);
    }

    graph.metadata = {
      fileType: 'cloudformation',
      fileCount: files.length,
    };

    return graph;
  }

  _collectFiles(inputPath) {
    const stat = statSync(inputPath);
    if (stat.isFile()) return [inputPath];

    return readdirSync(inputPath)
      .filter(f => /\.(ya?ml|json|template)$/.test(f))
      .map(f => join(inputPath, f));
  }

  _parseTemplate(content, file) {
    try {
      const ext = extname(file).toLowerCase();
      if (ext === '.json' || ext === '.template') {
        return JSON.parse(content);
      }
      return yaml.load(content);
    } catch {
      return null;
    }
  }

  _extractResources(template, graph, file) {
    const resources = template.Resources || {};

    // First pass: add all resource nodes
    for (const [logicalId, resource] of Object.entries(resources)) {
      const awsType = resource.Type || 'AWS::Unknown::Resource';
      const parts = awsType.split('::');
      const provider = parts[0]?.toLowerCase() || 'aws';
      const service = parts[1] || 'Unknown';
      const resourceType = parts[2] || 'Resource';

      graph.addNode({
        id: logicalId,
        name: logicalId,
        type: awsType,
        provider,
        metadata: {
          service,
          resourceType,
          file,
          condition: resource.Condition || null,
        },
        config: resource.Properties || {},
      });
    }

    // Second pass: extract dependencies
    for (const [logicalId, resource] of Object.entries(resources)) {
      // Explicit DependsOn
      if (resource.DependsOn) {
        const deps = Array.isArray(resource.DependsOn) ? resource.DependsOn : [resource.DependsOn];
        for (const dep of deps) {
          if (graph.getNode(dep)) {
            graph.addEdge({ from: logicalId, to: dep, type: 'depends_on', label: 'DependsOn' });
          }
        }
      }

      // Implicit references from Properties
      const refs = this._extractRefs(resource.Properties || {});
      for (const ref of refs) {
        if (ref !== logicalId && graph.getNode(ref)) {
          graph.addEdge({ from: logicalId, to: ref, type: 'reference', label: 'Ref' });
        }
      }
    }
  }

  /**
   * Recursively extract all resource references from CloudFormation properties.
   * Handles Ref, Fn::GetAtt, Fn::Sub, and other intrinsic functions.
   */
  _extractRefs(obj) {
    const refs = new Set();

    if (obj === null || obj === undefined) return refs;

    if (typeof obj === 'string') return refs;

    if (Array.isArray(obj)) {
      for (const item of obj) {
        for (const ref of this._extractRefs(item)) refs.add(ref);
      }
      return refs;
    }

    if (typeof obj === 'object') {
      // Ref
      if (obj.Ref && typeof obj.Ref === 'string') {
        // Skip pseudo parameters
        if (!obj.Ref.startsWith('AWS::')) {
          refs.add(obj.Ref);
        }
      }

      // Fn::GetAtt
      if (obj['Fn::GetAtt']) {
        const getAtt = obj['Fn::GetAtt'];
        if (Array.isArray(getAtt) && getAtt.length >= 1) {
          refs.add(getAtt[0]);
        } else if (typeof getAtt === 'string') {
          refs.add(getAtt.split('.')[0]);
        }
      }

      // Fn::Sub — extract ${ResourceName} or ${ResourceName.Attribute}
      if (obj['Fn::Sub']) {
        const subStr = Array.isArray(obj['Fn::Sub']) ? obj['Fn::Sub'][0] : obj['Fn::Sub'];
        if (typeof subStr === 'string') {
          const subRefs = subStr.match(/\$\{([^}!]+)\}/g) || [];
          for (const sr of subRefs) {
            const refName = sr.slice(2, -1).split('.')[0];
            if (!refName.startsWith('AWS::')) {
              refs.add(refName);
            }
          }
        }
      }

      // Recurse into all values
      for (const value of Object.values(obj)) {
        for (const ref of this._extractRefs(value)) refs.add(ref);
      }
    }

    return refs;
  }
}

export default CloudFormationParser;
