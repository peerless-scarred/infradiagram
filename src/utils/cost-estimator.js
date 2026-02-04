/**
 * Cost Estimator
 *
 * Provides approximate monthly cost estimates for common cloud resources.
 * Estimates are based on default/small configurations and US regions.
 *
 * NOTE: These are rough estimates for visualization purposes only.
 * For accurate pricing, use provider-specific tools (AWS Pricing Calculator, etc.)
 */

// Monthly cost estimates (USD) for common resource types
const COST_TABLE = {
  // AWS
  aws_instance: { base: 30, label: 'EC2 Instance (t3.micro)' },
  aws_lb: { base: 22, label: 'Load Balancer' },
  aws_alb: { base: 22, label: 'Application Load Balancer' },
  aws_elb: { base: 18, label: 'Classic Load Balancer' },
  aws_db_instance: { base: 50, label: 'RDS Instance (db.t3.micro)' },
  aws_rds_cluster: { base: 100, label: 'Aurora Cluster' },
  aws_s3_bucket: { base: 5, label: 'S3 Bucket' },
  aws_dynamodb_table: { base: 25, label: 'DynamoDB Table' },
  aws_lambda_function: { base: 5, label: 'Lambda Function' },
  aws_ecs_service: { base: 40, label: 'ECS Service' },
  aws_eks_cluster: { base: 73, label: 'EKS Cluster' },
  aws_elasticache_cluster: { base: 45, label: 'ElastiCache Cluster' },
  aws_nat_gateway: { base: 32, label: 'NAT Gateway' },
  aws_vpc: { base: 0, label: 'VPC (free)' },
  aws_subnet: { base: 0, label: 'Subnet (free)' },
  aws_security_group: { base: 0, label: 'Security Group (free)' },
  aws_iam_role: { base: 0, label: 'IAM Role (free)' },
  aws_iam_policy: { base: 0, label: 'IAM Policy (free)' },
  aws_route53_zone: { base: 0.5, label: 'Route 53 Hosted Zone' },
  aws_cloudfront_distribution: { base: 20, label: 'CloudFront Distribution' },
  aws_sqs_queue: { base: 2, label: 'SQS Queue' },
  aws_sns_topic: { base: 2, label: 'SNS Topic' },
  aws_kms_key: { base: 1, label: 'KMS Key' },
  aws_cloudwatch_log_group: { base: 5, label: 'CloudWatch Logs' },
  aws_ecr_repository: { base: 1, label: 'ECR Repository' },
  aws_efs_file_system: { base: 10, label: 'EFS File System' },

  // GCP
  google_compute_instance: { base: 25, label: 'Compute Instance (e2-micro)' },
  google_sql_database_instance: { base: 45, label: 'Cloud SQL' },
  google_storage_bucket: { base: 5, label: 'Cloud Storage Bucket' },
  google_container_cluster: { base: 73, label: 'GKE Cluster' },
  google_cloud_run_service: { base: 10, label: 'Cloud Run Service' },
  google_pubsub_topic: { base: 2, label: 'Pub/Sub Topic' },

  // Azure
  azurerm_virtual_machine: { base: 30, label: 'Virtual Machine (B1s)' },
  azurerm_sql_database: { base: 50, label: 'SQL Database' },
  azurerm_storage_account: { base: 5, label: 'Storage Account' },
  azurerm_kubernetes_cluster: { base: 73, label: 'AKS Cluster' },
  azurerm_function_app: { base: 5, label: 'Function App' },
  azurerm_cosmosdb_account: { base: 25, label: 'Cosmos DB Account' },
  azurerm_app_service: { base: 30, label: 'App Service' },
  azurerm_load_balancer: { base: 18, label: 'Load Balancer' },

  // Kubernetes (hosting cost estimate per resource)
  Deployment: { base: 15, label: 'Deployment' },
  StatefulSet: { base: 25, label: 'StatefulSet' },
  DaemonSet: { base: 10, label: 'DaemonSet' },
  Service: { base: 5, label: 'Service' },
  Ingress: { base: 10, label: 'Ingress' },
  PersistentVolumeClaim: { base: 10, label: 'Persistent Volume' },
  ConfigMap: { base: 0, label: 'ConfigMap (free)' },
  Secret: { base: 0, label: 'Secret (free)' },
  CronJob: { base: 2, label: 'CronJob' },

  // Docker (approximate hosting cost)
  'docker.Service': { base: 10, label: 'Docker Service' },
  'docker.Volume': { base: 2, label: 'Docker Volume' },
  'docker.Network': { base: 0, label: 'Docker Network (free)' },
};

export class CostEstimator {
  /**
   * Estimate costs for all resources in the graph.
   * @param {InfraGraph} graph
   * @returns {{ items: Array, total: number }}
   */
  estimate(graph) {
    const items = [];
    let total = 0;

    for (const node of graph.nodes) {
      const cost = this._estimateNode(node);
      items.push({
        resource: node.id,
        name: node.name,
        type: node.type,
        monthlyCost: cost.monthly,
        label: cost.label,
        confidence: cost.confidence,
      });
      total += cost.monthly;

      // Also annotate the node for diagram rendering
      node.metadata = node.metadata || {};
      node.metadata.estimatedMonthlyCost = cost.monthly;
    }

    // Sort by cost descending
    items.sort((a, b) => b.monthlyCost - a.monthlyCost);

    return { items, total };
  }

  _estimateNode(node) {
    // Try exact type match
    let entry = COST_TABLE[node.type];
    if (entry) {
      return { monthly: entry.base, label: entry.label, confidence: 'medium' };
    }

    // Try provider + simplified type
    if (node.provider === 'docker') {
      entry = COST_TABLE[`docker.${node.type}`];
      if (entry) return { monthly: entry.base, label: entry.label, confidence: 'low' };
    }

    // Try matching by resource type substring
    const typeStr = node.type.toLowerCase();
    for (const [key, val] of Object.entries(COST_TABLE)) {
      if (typeStr.includes(key.split('_').pop())) {
        return { monthly: val.base, label: val.label, confidence: 'low' };
      }
    }

    // Category-based fallback
    const categoryDefaults = {
      compute: 20,
      network: 5,
      storage: 5,
      database: 40,
      security: 0,
      monitoring: 5,
      messaging: 3,
      cdn: 15,
      other: 5,
    };

    const fallbackCost = categoryDefaults[node.category] || 5;
    return { monthly: fallbackCost, label: `${node.type} (estimated)`, confidence: 'very-low' };
  }
}

export default CostEstimator;
