# 🏗️ InfraDiagram

**Generate beautiful infrastructure diagrams from code and configuration files.**

InfraDiagram is a CLI tool that parses infrastructure-as-code files and generates visual diagrams with dependency analysis, cost estimation, and an interactive web viewer.

[![npm version](https://img.shields.io/npm/v/infradiagram.svg)](https://www.npmjs.com/package/infradiagram)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg)](https://nodejs.org)

---

## Features

- 📄 **Multi-format parsing** — Terraform, CloudFormation, Kubernetes manifests, Docker Compose
- 🎨 **Multiple diagram formats** — Mermaid, Graphviz (DOT), PlantUML
- 📤 **Export** — PNG, SVG, PDF
- 🌐 **Interactive viewer** — Pan, zoom, search, filter with a local web UI
- 🎭 **Themes** — Default, Dark, Light, Minimal, AWS, GCP, Azure (or create custom)
- 🔗 **Dependency analysis** — Cycle detection, depth analysis, topological sort
- 💰 **Cost estimation** — Approximate monthly cost visualization

---

## Installation

```bash
# Global install
npm install -g infradiagram

# Or use npx
npx infradiagram generate ./terraform/ -f mermaid
```

## Quick Start

```bash
# Generate a Mermaid diagram from Terraform files
infradiagram generate ./infrastructure/ -f mermaid -o diagram.md

# Generate Graphviz DOT from CloudFormation
infradiagram generate stack.yaml -f graphviz -o diagram.dot

# Open interactive viewer
infradiagram view ./kubernetes/

# Analyze dependencies and costs
infradiagram analyze ./terraform/ --deps --costs

# Export to SVG
infradiagram export ./terraform/ -e svg -o architecture.svg
```

---

## Commands

### `generate`

Generate diagram markup from infrastructure files.

```bash
infradiagram generate <input> [options]
```

| Option | Description | Default |
|--------|-------------|---------|
| `-f, --format` | Diagram format: `mermaid`, `graphviz`, `plantuml` | `mermaid` |
| `-o, --output` | Output file path | stdout |
| `-t, --theme` | Theme: `default`, `dark`, `light`, `minimal`, `aws`, `gcp`, `azure` | `default` |
| `--direction` | Graph direction: `TB`, `BT`, `LR`, `RL` | `TB` |
| `--show-costs` | Show cost annotations | `false` |
| `--group-by` | Group by: `type`, `module`, `provider`, `none` | `type` |
| `--no-deps` | Hide dependency edges | — |

### `export`

Export diagram to PNG, SVG, or PDF.

```bash
infradiagram export <input> [options]
```

| Option | Description | Default |
|--------|-------------|---------|
| `-f, --format` | Diagram format | `mermaid` |
| `-e, --export-format` | Export type: `png`, `svg`, `pdf` | `svg` |
| `-o, --output` | Output file path | `infradiagram-output.<ext>` |
| `-w, --width` | Image width (px) | `1200` |
| `-h, --height` | Image height (px) | `800` |

### `view`

Open an interactive web viewer in your browser.

```bash
infradiagram view <input> [options]
```

| Option | Description | Default |
|--------|-------------|---------|
| `-p, --port` | Server port | `3847` |
| `-t, --theme` | Theme name | `default` |
| `--no-open` | Don't auto-open browser | — |

### `analyze`

Analyze infrastructure dependencies and costs.

```bash
infradiagram analyze <input> [options]
```

| Option | Description | Default |
|--------|-------------|---------|
| `--costs` | Show cost estimates | `false` |
| `--deps` | Show dependency tree | `false` |
| `--stats` | Show resource statistics | `true` |
| `--json` | Output as JSON | `false` |

---

## Supported Infrastructure Formats

### Terraform (`.tf`)
Parses HCL resource blocks, data sources, and modules. Extracts `depends_on` and interpolation references.

### CloudFormation (`.yaml`, `.json`)
Parses AWS CloudFormation templates. Extracts `DependsOn`, `Ref`, `Fn::GetAtt`, and `Fn::Sub` references.

### Kubernetes (`.yaml`)
Parses multi-document YAML manifests. Detects Service→Deployment selector matching, Ingress→Service backends, ConfigMap/Secret references, PVC mounts, and HPA targets.

### Docker Compose (`docker-compose.yml`)
Parses services, networks, and volumes. Extracts `depends_on`, `links`, network membership, volume mounts, and environment variable references.

---

## Themes

### Built-in Themes

| Theme | Description |
|-------|-------------|
| `default` | Clean, colorful Material Design palette |
| `dark` | Dark background, muted colors |
| `light` | Light, airy with subtle borders |
| `minimal` | Monochrome, monospaced font |
| `aws` | AWS orange/black color scheme |
| `gcp` | Google Cloud blue/green/red/yellow |
| `azure` | Azure blue color scheme |

### Custom Themes

Create a JSON file with theme properties:

```json
{
  "name": "my-theme",
  "mermaidTheme": "default",
  "background": "#1a1a2e",
  "fontFamily": "Fira Code, monospace",
  "fontColor": "#e0e0e0",
  "groupColors": {
    "compute": "fill:#1a1a2e,stroke:#6c8ebf,color:#a8c8f0",
    "network": "fill:#162316,stroke:#6aaa6a,color:#a8e8a8"
  }
}
```

```bash
infradiagram generate ./terraform/ -t ./my-theme.json
```

---

## Cost Estimation

Cost estimates are approximate and based on default/small instance configurations in US regions. They're designed for relative comparison and visualization, not billing accuracy.

```bash
# Show costs in the terminal
infradiagram analyze ./terraform/ --costs

# Annotate diagrams with costs
infradiagram generate ./terraform/ --show-costs -o diagram.md
```

For accurate pricing, use:
- [AWS Pricing Calculator](https://calculator.aws/)
- [Google Cloud Pricing Calculator](https://cloud.google.com/products/calculator)
- [Azure Pricing Calculator](https://azure.microsoft.com/en-us/pricing/calculator/)

---

## Interactive Viewer

The web viewer provides:

- 🔍 **Search** — Filter resources by name
- 📂 **Category filter** — Filter by compute, network, storage, etc.
- 🏷️ **Provider filter** — Filter by AWS, GCP, Azure, etc.
- 🔎 **Zoom controls** — Zoom in/out and reset
- 📋 **Detail panel** — Click any resource to see metadata, dependencies
- 📤 **Export** — Download SVG or copy Mermaid markup

```bash
infradiagram view ./kubernetes/ -p 8080 -t dark
```

---

## Examples

The `examples/` directory contains sample configurations:

```
examples/
├── terraform/          # AWS web application stack
│   └── main.tf
├── cloudformation/     # Equivalent CloudFormation template
│   └── stack.yaml
├── kubernetes/         # K8s manifests with multiple resources
│   └── app.yaml
└── docker-compose/     # Multi-service Docker Compose
    └── docker-compose.yml
```

Try them:

```bash
# Terraform → Mermaid
infradiagram generate examples/terraform/ -o output/terraform.md

# Kubernetes → Interactive viewer
infradiagram view examples/kubernetes/

# Docker Compose → Graphviz with costs
infradiagram generate examples/docker-compose/ -f graphviz --show-costs

# CloudFormation → Full analysis
infradiagram analyze examples/cloudformation/ --deps --costs
```

---

## Programmatic Usage

```javascript
import { InfraDiagram } from 'infradiagram';

const infra = new InfraDiagram();

// Parse
const graph = await infra.parse('./terraform/', 'terraform');

// Generate
const mermaid = infra.generate(graph, {
  format: 'mermaid',
  direction: 'LR',
  showCosts: true,
});

// Analyze
const analysis = infra.analyze(graph, { deps: true, costs: true });
console.log(`Cycles: ${analysis.cycles.length}`);
console.log(`Total cost: $${analysis.totalMonthlyCost}/mo`);

// Export
await infra.export(mermaid, {
  format: 'mermaid',
  exportFormat: 'svg',
  outputPath: './diagram.svg',
});
```

---

## Architecture

```
src/
├── index.js                 # Core orchestrator
├── parsers/
│   ├── terraform.js         # HCL/Terraform parser
│   ├── cloudformation.js    # CloudFormation parser
│   ├── kubernetes.js        # Kubernetes manifest parser
│   └── docker-compose.js    # Docker Compose parser
├── generators/
│   ├── mermaid.js           # Mermaid flowchart generator
│   ├── graphviz.js          # Graphviz DOT generator
│   └── plantuml.js          # PlantUML generator
├── exporters/
│   └── exporter.js          # PNG/SVG/PDF export
├── themes/
│   └── loader.js            # Theme loading and merging
├── viewer/
│   └── server.js            # Interactive web viewer
└── utils/
    ├── graph.js             # InfraGraph data structure
    ├── detector.js          # File type detection
    ├── dependency-analyzer.js  # Cycle detection, depth analysis
    └── cost-estimator.js    # Monthly cost estimation
```

---

## Requirements

- **Node.js** ≥ 18.0.0
- **Puppeteer** (optional) — For PNG/PDF export
- **Graphviz** (optional) — For Graphviz DOT rendering: `brew install graphviz`
- **PlantUML** (optional) — For PlantUML rendering: `brew install plantuml`

---

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Commit changes: `git commit -am 'Add my feature'`
4. Push: `git push origin feature/my-feature`
5. Open a Pull Request

---

## License

MIT © InfraDiagram Contributors
