/**
 * Theme Loader
 *
 * Loads and merges theme configurations for diagram styling.
 * Built-in themes: default, dark, light, minimal, aws, gcp, azure
 */

import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';

const THEMES = {
  default: {
    name: 'default',
    mermaidTheme: 'default',
    mermaidVariables: {},
    background: '#ffffff',
    fontFamily: 'Helvetica,Arial,sans-serif',
    fontColor: '#333333',
  },

  dark: {
    name: 'dark',
    mermaidTheme: 'dark',
    mermaidVariables: {
      primaryColor: '#1a1a2e',
      primaryTextColor: '#e0e0e0',
      primaryBorderColor: '#4a4a6a',
      lineColor: '#8888aa',
      secondaryColor: '#16213e',
      tertiaryColor: '#0f3460',
    },
    background: '#0d1117',
    fontFamily: 'Helvetica,Arial,sans-serif',
    fontColor: '#c9d1d9',
    groupColors: {
      compute: 'fill:#1a1a2e,stroke:#6c8ebf,color:#a8c8f0',
      network: 'fill:#162316,stroke:#6aaa6a,color:#a8e8a8',
      storage: 'fill:#2e1a0a,stroke:#bf8c6c,color:#f0c8a8',
      database: 'fill:#2e1a1e,stroke:#bf6c7c,color:#f0a8b8',
      security: 'fill:#231a2e,stroke:#8c6cbf,color:#c8a8f0',
      monitoring: 'fill:#1a2e2e,stroke:#6cbfbf,color:#a8f0f0',
      messaging: 'fill:#2e2e1a,stroke:#bfbf6c,color:#f0f0a8',
    },
    nodeStyles: {
      compute: 'fill:#1a1a2e,stroke:#6c8ebf,stroke-width:2px,color:#a8c8f0',
      network: 'fill:#162316,stroke:#6aaa6a,stroke-width:2px,color:#a8e8a8',
      storage: 'fill:#2e1a0a,stroke:#bf8c6c,stroke-width:2px,color:#f0c8a8',
      database: 'fill:#2e1a1e,stroke:#bf6c7c,stroke-width:2px,color:#f0a8b8',
      security: 'fill:#231a2e,stroke:#8c6cbf,stroke-width:2px,color:#c8a8f0',
      monitoring: 'fill:#1a2e2e,stroke:#6cbfbf,stroke-width:2px,color:#a8f0f0',
      messaging: 'fill:#2e2e1a,stroke:#bfbf6c,stroke-width:2px,color:#f0f0a8',
    },
  },

  light: {
    name: 'light',
    mermaidTheme: 'default',
    mermaidVariables: {
      primaryColor: '#f8f9fa',
      primaryTextColor: '#495057',
      primaryBorderColor: '#dee2e6',
    },
    background: '#f8f9fa',
    fontFamily: 'Inter,Helvetica,Arial,sans-serif',
    fontColor: '#495057',
  },

  minimal: {
    name: 'minimal',
    mermaidTheme: 'neutral',
    mermaidVariables: {},
    background: '#ffffff',
    fontFamily: 'Menlo,Monaco,Consolas,monospace',
    fontColor: '#333333',
    groupColors: {
      compute: 'fill:transparent,stroke:#999,color:#666',
      network: 'fill:transparent,stroke:#999,color:#666',
      storage: 'fill:transparent,stroke:#999,color:#666',
      database: 'fill:transparent,stroke:#999,color:#666',
      security: 'fill:transparent,stroke:#999,color:#666',
    },
    nodeStyles: {
      compute: 'fill:#fff,stroke:#333,stroke-width:1px,color:#333',
      network: 'fill:#fff,stroke:#333,stroke-width:1px,color:#333',
      storage: 'fill:#fff,stroke:#333,stroke-width:1px,color:#333',
      database: 'fill:#fff,stroke:#333,stroke-width:1px,color:#333',
      security: 'fill:#fff,stroke:#333,stroke-width:1px,color:#333',
    },
  },

  aws: {
    name: 'aws',
    mermaidTheme: 'default',
    mermaidVariables: {
      primaryColor: '#FF9900',
      primaryTextColor: '#232F3E',
    },
    background: '#ffffff',
    fontFamily: 'Amazon Ember,Helvetica,Arial,sans-serif',
    fontColor: '#232F3E',
    groupColors: {
      compute: 'fill:#FFF4E6,stroke:#FF9900,color:#232F3E',
      network: 'fill:#E6F4EA,stroke:#3F8624,color:#232F3E',
      storage: 'fill:#E6F0F7,stroke:#3B48CC,color:#232F3E',
      database: 'fill:#FDE8E8,stroke:#C7131F,color:#232F3E',
      security: 'fill:#F2E6FA,stroke:#8C4FFF,color:#232F3E',
    },
  },

  gcp: {
    name: 'gcp',
    mermaidTheme: 'default',
    mermaidVariables: {
      primaryColor: '#4285F4',
      primaryTextColor: '#202124',
    },
    background: '#ffffff',
    fontFamily: 'Google Sans,Roboto,Helvetica,Arial,sans-serif',
    fontColor: '#202124',
    groupColors: {
      compute: 'fill:#E8F0FE,stroke:#4285F4,color:#202124',
      network: 'fill:#E6F4EA,stroke:#34A853,color:#202124',
      storage: 'fill:#FEF7E0,stroke:#FBBC04,color:#202124',
      database: 'fill:#FCE8E6,stroke:#EA4335,color:#202124',
    },
  },

  azure: {
    name: 'azure',
    mermaidTheme: 'default',
    mermaidVariables: {
      primaryColor: '#0078D4',
      primaryTextColor: '#323130',
    },
    background: '#ffffff',
    fontFamily: 'Segoe UI,Helvetica,Arial,sans-serif',
    fontColor: '#323130',
    groupColors: {
      compute: 'fill:#E5F1FB,stroke:#0078D4,color:#323130',
      network: 'fill:#E9F5E9,stroke:#107C10,color:#323130',
      storage: 'fill:#FFF4CE,stroke:#FFB900,color:#323130',
      database: 'fill:#FDE7E9,stroke:#D13438,color:#323130',
      security: 'fill:#F0E6F6,stroke:#8764B8,color:#323130',
    },
  },
};

/**
 * Load a theme by name or file path.
 * @param {string} themeNameOrPath - Theme name or path to custom JSON theme
 * @returns {object} Theme configuration
 */
export function loadTheme(themeNameOrPath) {
  // Check built-in themes
  if (THEMES[themeNameOrPath]) {
    return { ...THEMES.default, ...THEMES[themeNameOrPath] };
  }

  // Try loading from file
  const themePath = resolve(themeNameOrPath);
  if (existsSync(themePath)) {
    try {
      const custom = JSON.parse(readFileSync(themePath, 'utf-8'));
      return { ...THEMES.default, ...custom };
    } catch (err) {
      throw new Error(`Failed to load custom theme from ${themePath}: ${err.message}`);
    }
  }

  // Unknown theme, fall back to default
  console.warn(`Unknown theme "${themeNameOrPath}", using default`);
  return { ...THEMES.default };
}

export { THEMES };
export default loadTheme;
