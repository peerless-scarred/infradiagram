/**
 * InfraGraph — Internal graph representation for infrastructure resources.
 */

/**
 * @typedef {object} InfraNode
 * @property {string} id - Unique identifier
 * @property {string} name - Display name
 * @property {string} type - Resource type (e.g. "aws_instance", "Deployment")
 * @property {string} provider - Provider/platform (aws, gcp, azure, k8s, docker)
 * @property {string} [category] - Category for grouping (compute, network, storage, database, etc.)
 * @property {object} [metadata] - Additional resource metadata
 * @property {object} [config] - Raw configuration data
 */

/**
 * @typedef {object} InfraEdge
 * @property {string} from - Source node id
 * @property {string} to - Target node id
 * @property {string} [label] - Edge label
 * @property {string} [type] - Edge type: depends_on, reference, network, volume
 */

/**
 * @typedef {object} InfraGraph
 * @property {InfraNode[]} nodes
 * @property {InfraEdge[]} edges
 * @property {object} [metadata]
 */

export class InfraGraph {
  constructor() {
    this.nodes = [];
    this.edges = [];
    this.metadata = {};
  }

  addNode(node) {
    if (!this.nodes.find(n => n.id === node.id)) {
      this.nodes.push({
        id: node.id,
        name: node.name || node.id,
        type: node.type || 'unknown',
        provider: node.provider || 'unknown',
        category: node.category || categorize(node.type, node.provider),
        metadata: node.metadata || {},
        config: node.config || {},
      });
    }
    return this;
  }

  addEdge(edge) {
    // Avoid duplicate edges
    const exists = this.edges.find(e => e.from === edge.from && e.to === edge.to);
    if (!exists) {
      this.edges.push({
        from: edge.from,
        to: edge.to,
        label: edge.label || '',
        type: edge.type || 'depends_on',
      });
    }
    return this;
  }

  getNode(id) {
    return this.nodes.find(n => n.id === id);
  }

  getEdgesFrom(id) {
    return this.edges.filter(e => e.from === id);
  }

  getEdgesTo(id) {
    return this.edges.filter(e => e.to === id);
  }

  /**
   * Group nodes by a given key.
   * @param {string} key - 'type', 'provider', 'category', or 'module'
   * @returns {Map<string, InfraNode[]>}
   */
  groupBy(key) {
    const groups = new Map();
    for (const node of this.nodes) {
      const groupKey = node[key] || node.metadata?.[key] || 'other';
      if (!groups.has(groupKey)) groups.set(groupKey, []);
      groups.get(groupKey).push(node);
    }
    return groups;
  }
}

/**
 * Auto-categorize a resource type.
 */
function categorize(type, provider) {
  if (!type) return 'other';
  const t = type.toLowerCase();

  // Compute
  if (/instance|server|vm|function|lambda|ecs|fargate|compute|container|pod|deployment|replicaset|statefulset|daemonset|job|cronjob/.test(t))
    return 'compute';

  // Network
  if (/vpc|subnet|security.group|network|route|gateway|lb|load.balancer|elb|alb|nlb|firewall|dns|ingress|service(?!.*account)/.test(t))
    return 'network';

  // Storage
  if (/s3|bucket|storage|volume|disk|ebs|efs|pv|pvc|persistent/.test(t))
    return 'storage';

  // Database
  if (/rds|db|database|dynamo|redis|elasticache|mongo|postgres|mysql|aurora|cosmosdb|sql/.test(t))
    return 'database';

  // Security / IAM
  if (/iam|role|policy|secret|certificate|kms|key|vault|account/.test(t))
    return 'security';

  // Monitoring
  if (/cloudwatch|monitor|alarm|log|metric|alert/.test(t))
    return 'monitoring';

  // Queue / Messaging
  if (/sqs|sns|queue|topic|event|kinesis|pubsub|kafka/.test(t))
    return 'messaging';

  // CDN / Edge
  if (/cloudfront|cdn|distribution|edge/.test(t))
    return 'cdn';

  return 'other';
}

export default InfraGraph;
