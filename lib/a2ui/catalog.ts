/**
 * A2UI Component Catalog — Schema definitions for ~25 components.
 *
 * Each component has:
 * - `description`: injected into Agent system prompt so it knows what to use
 * - `props`: the expected shape of properties on the ComponentDef
 *
 * Components reference children by ID (adjacency list), not nested JSX.
 */

// ─── Component Type Registry ─────────────────────────────────────────────────

export interface CatalogEntry {
  description: string;
  props: Record<string, PropDef>;
}

export interface PropDef {
  type: 'string' | 'number' | 'boolean' | 'enum' | 'array' | 'object';
  description: string;
  required?: boolean;
  enumValues?: string[];
  default?: unknown;
}

// ─── Display Components ──────────────────────────────────────────────────────

export const catalog: Record<string, CatalogEntry> = {
  Text: {
    description: 'Text content with typography variants. Use for headings, paragraphs, captions.',
    props: {
      value: { type: 'string', description: 'Text content or data path', required: true },
      variant: { type: 'enum', description: 'Typography style', enumValues: ['h1', 'h2', 'h3', 'body', 'caption', 'code'], default: 'body' },
      weight: { type: 'enum', description: 'Font weight', enumValues: ['normal', 'medium', 'semibold', 'bold'] },
      color: { type: 'string', description: 'Text color (CSS value or semantic: primary/secondary/accent/success/warning/error)' },
      align: { type: 'enum', description: 'Text alignment', enumValues: ['left', 'center', 'right'] },
    },
  },

  Image: {
    description: 'Displays an image with optional alt text and sizing.',
    props: {
      src: { type: 'string', description: 'Image URL or data path', required: true },
      alt: { type: 'string', description: 'Alt text for accessibility' },
      width: { type: 'string', description: 'CSS width (e.g., "100%", "200px")' },
      height: { type: 'string', description: 'CSS height' },
      objectFit: { type: 'enum', description: 'Object fit', enumValues: ['cover', 'contain', 'fill', 'none'] },
      borderRadius: { type: 'string', description: 'Border radius (e.g., "8px", "full")' },
    },
  },

  Icon: {
    description: 'Displays a Lucide icon by name. Use for visual indicators.',
    props: {
      name: { type: 'string', description: 'Lucide icon name (e.g., "check", "alert-circle", "star")', required: true },
      size: { type: 'number', description: 'Icon size in px', default: 20 },
      color: { type: 'string', description: 'Icon color' },
    },
  },

  Badge: {
    description: 'A colored status badge/tag. Use for status indicators, labels, categories.',
    props: {
      text: { type: 'string', description: 'Badge text', required: true },
      variant: { type: 'enum', description: 'Color variant', enumValues: ['success', 'warning', 'error', 'info', 'neutral'], default: 'neutral' },
      size: { type: 'enum', description: 'Badge size', enumValues: ['sm', 'md', 'lg'], default: 'md' },
    },
  },

  Metric: {
    description: 'A key metric display with label, value, and optional trend. Use for KPI cards, dashboards.',
    props: {
      label: { type: 'string', description: 'Metric label', required: true },
      value: { type: 'string', description: 'Metric value', required: true },
      trend: { type: 'enum', description: 'Trend direction', enumValues: ['up', 'down', 'neutral'] },
      trendValue: { type: 'string', description: 'Trend percentage or description (e.g., "+12%")' },
      icon: { type: 'string', description: 'Optional Lucide icon name' },
    },
  },

  CodeBlock: {
    description: 'Displays formatted code with language hint. Use for code examples.',
    props: {
      code: { type: 'string', description: 'Code content', required: true },
      language: { type: 'string', description: 'Programming language (e.g., "typescript", "html", "css")' },
      showLineNumbers: { type: 'boolean', description: 'Show line numbers', default: false },
    },
  },

  // ─── Layout Components ───────────────────────────────────────────────────────

  Row: {
    description: 'Horizontal flex container. Children are laid out in a row.',
    props: {
      gap: { type: 'string', description: 'Gap between children (e.g., "8px", "1rem")', default: '8px' },
      align: { type: 'enum', description: 'Vertical alignment', enumValues: ['start', 'center', 'end', 'stretch'] },
      justify: { type: 'enum', description: 'Horizontal distribution', enumValues: ['start', 'center', 'end', 'between', 'around'] },
      wrap: { type: 'boolean', description: 'Allow wrapping', default: false },
      padding: { type: 'string', description: 'Padding (CSS value)' },
    },
  },

  Column: {
    description: 'Vertical flex container. Children are stacked vertically.',
    props: {
      gap: { type: 'string', description: 'Gap between children (e.g., "8px", "1rem")', default: '8px' },
      align: { type: 'enum', description: 'Horizontal alignment', enumValues: ['start', 'center', 'end', 'stretch'] },
      padding: { type: 'string', description: 'Padding (CSS value)' },
      maxWidth: { type: 'string', description: 'Max width (e.g., "600px")' },
    },
  },

  Card: {
    description: 'A card container with optional title, border, and shadow. Groups related content.',
    props: {
      title: { type: 'string', description: 'Optional card title' },
      shadow: { type: 'enum', description: 'Shadow level', enumValues: ['none', 'sm', 'md', 'lg'], default: 'sm' },
      padding: { type: 'string', description: 'Inner padding', default: '16px' },
      border: { type: 'boolean', description: 'Show border', default: true },
      borderRadius: { type: 'string', description: 'Border radius', default: '8px' },
    },
  },

  List: {
    description: 'Repeating list that renders children for each item in a data array. Use dataPath to bind to array.',
    props: {
      dataPath: { type: 'string', description: 'JSON Pointer to array data (e.g., "/items")', required: true },
      direction: { type: 'enum', description: 'Layout direction', enumValues: ['vertical', 'horizontal'], default: 'vertical' },
      gap: { type: 'string', description: 'Gap between items', default: '8px' },
      divider: { type: 'boolean', description: 'Show divider between items', default: false },
    },
  },

  Grid: {
    description: 'CSS grid container for multi-column layouts.',
    props: {
      columns: { type: 'number', description: 'Number of columns', default: 2 },
      gap: { type: 'string', description: 'Gap between cells', default: '16px' },
      minChildWidth: { type: 'string', description: 'Min width for auto-fit (e.g., "200px")' },
    },
  },

  Tabs: {
    description: 'Tab container showing one child panel at a time. Each child is a tab panel.',
    props: {
      labels: { type: 'array', description: 'Tab labels array (one per child)', required: true },
      defaultTab: { type: 'number', description: 'Default active tab index', default: 0 },
    },
  },

  Modal: {
    description: 'A modal/dialog overlay. Use sparingly for confirmations or detail views.',
    props: {
      title: { type: 'string', description: 'Modal title' },
      open: { type: 'boolean', description: 'Whether modal is open', default: false },
      width: { type: 'string', description: 'Modal width', default: '480px' },
    },
  },

  Divider: {
    description: 'A horizontal or vertical dividing line.',
    props: {
      direction: { type: 'enum', description: 'Line direction', enumValues: ['horizontal', 'vertical'], default: 'horizontal' },
      margin: { type: 'string', description: 'Margin around divider', default: '12px 0' },
    },
  },

  // ─── Interactive Components ──────────────────────────────────────────────────

  Button: {
    description: 'A clickable button. Use for primary actions, submissions, navigation.',
    props: {
      label: { type: 'string', description: 'Button text', required: true },
      variant: { type: 'enum', description: 'Button style', enumValues: ['primary', 'secondary', 'outline', 'ghost', 'danger'], default: 'primary' },
      size: { type: 'enum', description: 'Button size', enumValues: ['sm', 'md', 'lg'], default: 'md' },
      icon: { type: 'string', description: 'Optional Lucide icon name' },
      disabled: { type: 'boolean', description: 'Disabled state', default: false },
      fullWidth: { type: 'boolean', description: 'Full width button', default: false },
    },
  },

  TextField: {
    description: 'Single-line text input field.',
    props: {
      label: { type: 'string', description: 'Input label' },
      placeholder: { type: 'string', description: 'Placeholder text' },
      value: { type: 'string', description: 'Current value or data path' },
      required: { type: 'boolean', description: 'Required field', default: false },
      type: { type: 'enum', description: 'Input type', enumValues: ['text', 'email', 'password', 'number', 'url'], default: 'text' },
    },
  },

  TextArea: {
    description: 'Multi-line text input for longer content.',
    props: {
      label: { type: 'string', description: 'Input label' },
      placeholder: { type: 'string', description: 'Placeholder text' },
      value: { type: 'string', description: 'Current value or data path' },
      rows: { type: 'number', description: 'Number of visible rows', default: 4 },
    },
  },

  Select: {
    description: 'Dropdown selection from predefined options.',
    props: {
      label: { type: 'string', description: 'Select label' },
      options: { type: 'array', description: 'Options array, each with label and value' },
      value: { type: 'string', description: 'Selected value or data path' },
      placeholder: { type: 'string', description: 'Placeholder when nothing selected' },
    },
  },

  Checkbox: {
    description: 'A checkbox input for boolean choices.',
    props: {
      label: { type: 'string', description: 'Checkbox label', required: true },
      checked: { type: 'boolean', description: 'Checked state or data path', default: false },
    },
  },

  Switch: {
    description: 'A toggle switch for on/off states.',
    props: {
      label: { type: 'string', description: 'Switch label' },
      checked: { type: 'boolean', description: 'Toggle state', default: false },
    },
  },

  Slider: {
    description: 'A range slider for numeric values.',
    props: {
      label: { type: 'string', description: 'Slider label' },
      min: { type: 'number', description: 'Minimum value', default: 0 },
      max: { type: 'number', description: 'Maximum value', default: 100 },
      value: { type: 'number', description: 'Current value', default: 50 },
      step: { type: 'number', description: 'Step increment', default: 1 },
    },
  },

  // ─── Business Components ─────────────────────────────────────────────────────

  Table: {
    description: 'A data table with columns and rows. Use for tabular data display.',
    props: {
      columns: { type: 'array', description: 'Column definitions [{key, label, width?}]', required: true },
      dataPath: { type: 'string', description: 'JSON Pointer to rows array', required: true },
      striped: { type: 'boolean', description: 'Striped rows', default: true },
      compact: { type: 'boolean', description: 'Compact row height', default: false },
    },
  },

  Timeline: {
    description: 'A vertical timeline showing sequential events.',
    props: {
      dataPath: { type: 'string', description: 'JSON Pointer to events array [{title, description, time, status}]', required: true },
    },
  },

  Chart: {
    description: 'A simple chart (bar/line/pie) rendered with CSS. No external chart library needed.',
    props: {
      type: { type: 'enum', description: 'Chart type', enumValues: ['bar', 'line', 'pie'], required: true },
      dataPath: { type: 'string', description: 'JSON Pointer to data array [{label, value}]', required: true },
      title: { type: 'string', description: 'Chart title' },
      height: { type: 'string', description: 'Chart height', default: '200px' },
      color: { type: 'string', description: 'Primary chart color' },
    },
  },

  Avatar: {
    description: 'A user avatar with image or initials fallback.',
    props: {
      src: { type: 'string', description: 'Image URL' },
      name: { type: 'string', description: 'User name (for initials fallback)', required: true },
      size: { type: 'enum', description: 'Avatar size', enumValues: ['sm', 'md', 'lg', 'xl'], default: 'md' },
    },
  },

  Progress: {
    description: 'A progress bar showing completion percentage.',
    props: {
      value: { type: 'number', description: 'Current progress (0-100)', required: true },
      max: { type: 'number', description: 'Maximum value', default: 100 },
      label: { type: 'string', description: 'Progress label' },
      color: { type: 'enum', description: 'Bar color', enumValues: ['accent', 'success', 'warning', 'error'], default: 'accent' },
      showValue: { type: 'boolean', description: 'Show percentage text', default: true },
    },
  },
};

// ─── Catalog Schema for System Prompt ────────────────────────────────────────

/**
 * Generate a compact text description of the catalog for injection into the Agent's system prompt.
 */
export function generateCatalogPrompt(): string {
  const lines: string[] = ['Available A2UI Components:\n'];
  for (const [name, entry] of Object.entries(catalog)) {
    const propsList = Object.entries(entry.props)
      .map(([k, v]) => {
        let typeStr = v.type;
        if (v.type === 'enum' && v.enumValues) typeStr = v.enumValues.join('|');
        const req = v.required ? ' (required)' : '';
        return `    ${k}: ${typeStr}${req} — ${v.description}`;
      })
      .join('\n');
    lines.push(`- ${name}: ${entry.description}\n  Props:\n${propsList}\n`);
  }
  return lines.join('\n');
}
