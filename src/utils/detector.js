/**
 * File type detection for infrastructure-as-code files.
 */

import { statSync, readdirSync, readFileSync } from 'fs';
import { extname, basename, join } from 'path';

/**
 * Detect the IaC type from a file or directory path.
 * @param {string} inputPath - File or directory path
 * @returns {string} Detected type: terraform | cloudformation | kubernetes | docker-compose
 */
export function detectFileType(inputPath) {
  const stat = statSync(inputPath);

  if (stat.isDirectory()) {
    return detectFromDirectory(inputPath);
  }

  return detectFromFile(inputPath);
}

function detectFromFile(filePath) {
  const ext = extname(filePath).toLowerCase();
  const name = basename(filePath).toLowerCase();

  // Docker Compose
  if (name === 'docker-compose.yml' || name === 'docker-compose.yaml' ||
      name === 'compose.yml' || name === 'compose.yaml') {
    return 'docker-compose';
  }

  // Terraform
  if (ext === '.tf' || ext === '.tfvars' || name.endsWith('.tf.json')) {
    return 'terraform';
  }

  // Try to detect from content for YAML/JSON files
  if (ext === '.yaml' || ext === '.yml' || ext === '.json') {
    return detectFromContent(filePath, ext);
  }

  throw new Error(`Cannot detect file type for: ${filePath}`);
}

function detectFromDirectory(dirPath) {
  const files = readdirSync(dirPath);

  // Check for Terraform files
  if (files.some(f => f.endsWith('.tf'))) {
    return 'terraform';
  }

  // Check for Docker Compose
  if (files.some(f => /^(docker-)?compose\.(yml|yaml)$/.test(f))) {
    return 'docker-compose';
  }

  // Check YAML files for Kubernetes or CloudFormation markers
  const yamlFiles = files.filter(f => f.endsWith('.yaml') || f.endsWith('.yml'));
  for (const yf of yamlFiles) {
    const type = detectFromContent(join(dirPath, yf), extname(yf));
    if (type !== 'unknown') return type;
  }

  // Check JSON files for CloudFormation
  const jsonFiles = files.filter(f => f.endsWith('.json'));
  for (const jf of jsonFiles) {
    const type = detectFromContent(join(dirPath, jf), '.json');
    if (type !== 'unknown') return type;
  }

  throw new Error(`Cannot detect IaC type in directory: ${dirPath}`);
}

function detectFromContent(filePath, ext) {
  try {
    const content = readFileSync(filePath, 'utf-8');

    // CloudFormation markers
    if (content.includes('AWSTemplateFormatVersion') || content.includes('AWS::')) {
      return 'cloudformation';
    }

    // Kubernetes markers
    if (content.includes('apiVersion:') && content.includes('kind:')) {
      return 'kubernetes';
    }

    // Docker Compose markers
    if (content.includes('services:') && (content.includes('image:') || content.includes('build:'))) {
      return 'docker-compose';
    }

    return 'unknown';
  } catch {
    return 'unknown';
  }
}
