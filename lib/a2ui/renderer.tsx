'use client';
/**
 * A2UI Renderer — Maps component definitions to React elements.
 *
 * Takes a flat component map + data model and recursively renders the tree.
 * Supports click-to-inspect interaction.
 */
import React, { useMemo } from 'react';
import type { ComponentDef } from './protocol';
import { getByPointer } from './protocol';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface RendererProps {
  components: Map<string, ComponentDef>;
  dataModel: Record<string, unknown>;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
}

interface RenderContext {
  components: Map<string, ComponentDef>;
  data: Record<string, unknown>;
  listContext?: string;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
}

// ─── Main Renderer ───────────────────────────────────────────────────────────

export function A2UICatalogRenderer({ components, dataModel, selectedId, onSelect }: RendererProps) {
  const rootId = useMemo(() => {
    for (const [id] of components) {
      if (id === 'root') return 'root';
    }
    // Fallback: first component without a parent
    const childIds = new Set<string>();
    for (const [, comp] of components) {
      for (const childId of comp.children || []) childIds.add(childId);
    }
    for (const [id] of components) {
      if (!childIds.has(id)) return id;
    }
    return components.keys().next().value || null;
  }, [components]);

  if (!rootId || components.size === 0) {
    return <div className="text-center text-gray-400 py-12">No components to render</div>;
  }

  const ctx: RenderContext = { components, data: dataModel, selectedId, onSelect };
  return <div className="a2ui-surface">{renderNode(rootId, ctx)}</div>;
}

// ─── Recursive Node Renderer ─────────────────────────────────────────────────

function renderNode(id: string, ctx: RenderContext): React.ReactElement | null {
  const comp = ctx.components.get(id);
  if (!comp) return null;

  const isSelected = ctx.selectedId === id;
  const isDesignMode = !!ctx.onSelect;

  const wrapperProps: Record<string, unknown> = {
    'data-a2ui-id': id,
    className: isSelected ? 'a2ui-component-selected' : '',
  };

  const children = (comp.children || []).map(childId => renderNode(childId, ctx)).filter(Boolean);

  const Renderer = componentRenderers[comp.component];
  if (!Renderer) {
    return <div key={id} {...wrapperProps} className="border border-dashed border-red-300 p-2 text-xs text-red-500">Unknown: {comp.component}</div>;
  }

  return <Renderer key={id} def={comp} ctx={ctx} children={children} wrapperProps={wrapperProps} />;
}

// ─── Resolve dynamic values ──────────────────────────────────────────────────

function resolveValue(value: unknown, ctx: RenderContext): unknown {
  if (typeof value === 'object' && value !== null && 'path' in value) {
    const path = (value as { path: string }).path;
    if (path.startsWith('/')) return getByPointer(ctx.data, path);
    if (ctx.listContext) return getByPointer(ctx.data, `${ctx.listContext}/${path}`);
    return getByPointer(ctx.data, `/${path}`);
  }
  return value;
}

function str(value: unknown, ctx: RenderContext): string {
  const v = resolveValue(value, ctx);
  return v != null ? String(v) : '';
}

function num(value: unknown, ctx: RenderContext, fallback = 0): number {
  const v = resolveValue(value, ctx);
  return typeof v === 'number' ? v : fallback;
}

// ─── Component Props ─────────────────────────────────────────────────────────

interface CompProps {
  def: ComponentDef;
  ctx: RenderContext;
  children: (React.ReactElement | null)[];
  wrapperProps: Record<string, unknown>;
}

// ─── Component Renderers ─────────────────────────────────────────────────────

const componentRenderers: Record<string, React.FC<CompProps>> = {
  // Display
  Text: ({ def, ctx, wrapperProps }) => {
    const text = str(def.value, ctx);
    const variant = (def.variant as string) || 'body';
    const weight = (def.weight as string) || '';
    const color = (def.color as string) || '';
    const align = (def.align as string) || '';

    const variantClasses: Record<string, string> = {
      h1: 'text-3xl font-bold',
      h2: 'text-2xl font-semibold',
      h3: 'text-xl font-medium',
      body: 'text-base',
      caption: 'text-sm text-[var(--text-secondary)]',
      code: 'font-mono text-sm bg-[var(--bg-tertiary)] px-1.5 py-0.5 rounded',
    };
    const weightClasses: Record<string, string> = { normal: 'font-normal', medium: 'font-medium', semibold: 'font-semibold', bold: 'font-bold' };
    const colorClasses: Record<string, string> = { primary: 'text-[var(--text-primary)]', secondary: 'text-[var(--text-secondary)]', accent: 'text-[var(--accent)]', success: 'text-[var(--success)]', warning: 'text-[var(--warning)]', error: 'text-[var(--error)]' };
    const alignClasses: Record<string, string> = { left: 'text-left', center: 'text-center', right: 'text-right' };

    const cls = [variantClasses[variant] || '', weightClasses[weight] || '', colorClasses[color] || '', alignClasses[align] || ''].filter(Boolean).join(' ');
    const style = color && !colorClasses[color] ? { color } : undefined;

    return <div {...wrapperProps} className={`${cls} ${wrapperProps.className || ''}`} style={style}>{text}</div>;
  },

  Image: ({ def, ctx, wrapperProps }) => {
    const src = str(def.src, ctx);
    const alt = str(def.alt, ctx) || '';
    const style: React.CSSProperties = {};
    if (def.width) style.width = def.width as string;
    if (def.height) style.height = def.height as string;
    if (def.objectFit) style.objectFit = def.objectFit as React.CSSProperties['objectFit'];
    if (def.borderRadius) style.borderRadius = def.borderRadius === 'full' ? '9999px' : def.borderRadius as string;
    return <img {...wrapperProps} src={src} alt={alt} style={style} className={`max-w-full ${wrapperProps.className || ''}`} />;
  },

  Icon: ({ def, ctx, wrapperProps }) => {
    const name = str(def.name, ctx);
    const size = num(def.size, ctx, 20);
    const color = (def.color as string) || 'currentColor';
    return (
      <span {...wrapperProps} className={`inline-flex items-center justify-center ${wrapperProps.className || ''}`} style={{ width: size, height: size, color }}>
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <title>{name}</title>
          <rect x="3" y="3" width="18" height="18" rx="2" opacity="0.3" />
          <text x="12" y="16" textAnchor="middle" fontSize="8" fill="currentColor" stroke="none">{name.slice(0, 2)}</text>
        </svg>
      </span>
    );
  },

  Badge: ({ def, ctx, wrapperProps }) => {
    const text = str(def.text, ctx);
    const variant = (def.variant as string) || 'neutral';
    const size = (def.size as string) || 'md';
    const variantStyles: Record<string, string> = {
      success: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
      warning: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
      error: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
      info: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
      neutral: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
    };
    const sizeStyles: Record<string, string> = { sm: 'px-1.5 py-0.5 text-xs', md: 'px-2 py-0.5 text-xs', lg: 'px-3 py-1 text-sm' };
    return <span {...wrapperProps} className={`inline-flex items-center rounded-full font-medium ${variantStyles[variant] || variantStyles.neutral} ${sizeStyles[size] || sizeStyles.md} ${wrapperProps.className || ''}`}>{text}</span>;
  },

  Metric: ({ def, ctx, wrapperProps }) => {
    const label = str(def.label, ctx);
    const value = str(def.value, ctx);
    const trend = (def.trend as string) || '';
    const trendValue = str(def.trendValue, ctx);
    const trendColors: Record<string, string> = { up: 'text-emerald-500', down: 'text-red-500', neutral: 'text-gray-400' };
    const trendIcons: Record<string, string> = { up: '↑', down: '↓', neutral: '→' };
    return (
      <div {...wrapperProps} className={`${wrapperProps.className || ''}`}>
        <div className="text-xs text-[var(--text-secondary)] mb-1">{label}</div>
        <div className="text-2xl font-bold">{value}</div>
        {trend && <div className={`text-xs mt-1 ${trendColors[trend] || ''}`}>{trendIcons[trend] || ''} {trendValue}</div>}
      </div>
    );
  },

  CodeBlock: ({ def, ctx, wrapperProps }) => {
    const code = str(def.code, ctx);
    const language = str(def.language, ctx) || '';
    return (
      <div {...wrapperProps} className={`rounded-lg overflow-hidden ${wrapperProps.className || ''}`}>
        {language && <div className="bg-gray-800 text-gray-400 text-xs px-3 py-1">{language}</div>}
        <pre className="bg-gray-900 text-gray-100 text-sm p-4 overflow-x-auto"><code>{code}</code></pre>
      </div>
    );
  },

  // Layout
  Row: ({ def, children, wrapperProps }) => {
    const gap = (def.gap as string) || '8px';
    const align = (def.align as string) || 'stretch';
    const justify = (def.justify as string) || 'start';
    const wrap = def.wrap ? 'flex-wrap' : '';
    const alignMap: Record<string, string> = { start: 'items-start', center: 'items-center', end: 'items-end', stretch: 'items-stretch' };
    const justifyMap: Record<string, string> = { start: 'justify-start', center: 'justify-center', end: 'justify-end', between: 'justify-between', around: 'justify-around' };
    return (
      <div {...wrapperProps} className={`flex ${alignMap[align] || ''} ${justifyMap[justify] || ''} ${wrap} ${wrapperProps.className || ''}`} style={{ gap, padding: (def.padding as string) || undefined }}>
        {children}
      </div>
    );
  },

  Column: ({ def, children, wrapperProps }) => {
    const gap = (def.gap as string) || '8px';
    const align = (def.align as string) || 'stretch';
    const alignMap: Record<string, string> = { start: 'items-start', center: 'items-center', end: 'items-end', stretch: 'items-stretch' };
    return (
      <div {...wrapperProps} className={`flex flex-col ${alignMap[align] || ''} ${wrapperProps.className || ''}`} style={{ gap, padding: (def.padding as string) || undefined, maxWidth: (def.maxWidth as string) || undefined }}>
        {children}
      </div>
    );
  },

  Card: ({ def, ctx, children, wrapperProps }) => {
    const title = str(def.title, ctx);
    const shadow = (def.shadow as string) || 'sm';
    const padding = (def.padding as string) || '16px';
    const border = def.border !== false;
    const borderRadius = (def.borderRadius as string) || '8px';
    const shadowMap: Record<string, string> = { none: '', sm: 'shadow-sm', md: 'shadow-md', lg: 'shadow-lg' };
    return (
      <div {...wrapperProps} className={`bg-[var(--bg-primary)] ${shadowMap[shadow] || ''} ${border ? 'border border-[var(--border-primary)]' : ''} ${wrapperProps.className || ''}`} style={{ padding, borderRadius }}>
        {title && <div className="text-sm font-semibold mb-3">{title}</div>}
        {children}
      </div>
    );
  },

  List: ({ def, ctx, children, wrapperProps }) => {
    const dataPath = (def.dataPath as string) || '';
    const direction = (def.direction as string) || 'vertical';
    const gap = (def.gap as string) || '8px';
    const divider = def.divider === true;
    const data = dataPath ? getByPointer(ctx.data, dataPath) : [];
    const items = Array.isArray(data) ? data : [];

    if (items.length === 0 && children.length > 0) {
      return (
        <div {...wrapperProps} className={`flex ${direction === 'horizontal' ? 'flex-row' : 'flex-col'} ${wrapperProps.className || ''}`} style={{ gap }}>
          {children}
        </div>
      );
    }

    return (
      <div {...wrapperProps} className={`flex ${direction === 'horizontal' ? 'flex-row' : 'flex-col'} ${wrapperProps.className || ''}`} style={{ gap }}>
        {items.map((_, idx) => (
          <React.Fragment key={idx}>
            {idx > 0 && divider && <div className="border-t border-[var(--border-primary)]" />}
            {children.map((child, childIdx) =>
              child ? React.cloneElement(child, { key: `${idx}-${childIdx}` }) : null
            )}
          </React.Fragment>
        ))}
      </div>
    );
  },

  Grid: ({ def, children, wrapperProps }) => {
    const columns = num(def.columns, {} as RenderContext, 2);
    const gap = (def.gap as string) || '16px';
    const minChildWidth = (def.minChildWidth as string) || '';
    const gridTemplate = minChildWidth
      ? `repeat(auto-fit, minmax(${minChildWidth}, 1fr))`
      : `repeat(${columns}, 1fr)`;
    return (
      <div {...wrapperProps} className={`grid ${wrapperProps.className || ''}`} style={{ gridTemplateColumns: gridTemplate, gap }}>
        {children}
      </div>
    );
  },

  Tabs: ({ def, ctx, children, wrapperProps }) => {
    const labels = (resolveValue(def.labels, ctx) as string[]) || [];
    const [active, setActive] = React.useState(num(def.defaultTab, ctx, 0));
    return (
      <div {...wrapperProps} className={wrapperProps.className as string || ''}>
        <div className="flex border-b border-[var(--border-primary)] mb-3">
          {labels.map((label, idx) => (
            <button key={idx} onClick={() => setActive(idx)} className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors ${active === idx ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>
              {label}
            </button>
          ))}
        </div>
        {children[active] || null}
      </div>
    );
  },

  Modal: ({ def, ctx, children, wrapperProps }) => {
    const title = str(def.title, ctx);
    const open = def.open === true;
    const width = (def.width as string) || '480px';
    if (!open) return null;
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
        <div {...wrapperProps} className={`bg-[var(--bg-primary)] rounded-xl shadow-xl p-6 ${wrapperProps.className || ''}`} style={{ width, maxWidth: '90vw' }}>
          {title && <div className="text-lg font-semibold mb-4">{title}</div>}
          {children}
        </div>
      </div>
    );
  },

  Divider: ({ def, wrapperProps }) => {
    const direction = (def.direction as string) || 'horizontal';
    const margin = (def.margin as string) || '12px 0';
    if (direction === 'vertical') {
      return <div {...wrapperProps} className={`border-l border-[var(--border-primary)] self-stretch ${wrapperProps.className || ''}`} style={{ margin }} />;
    }
    return <div {...wrapperProps} className={`border-t border-[var(--border-primary)] w-full ${wrapperProps.className || ''}`} style={{ margin }} />;
  },

  // Interactive
  Button: ({ def, ctx, wrapperProps }) => {
    const label = str(def.label, ctx);
    const variant = (def.variant as string) || 'primary';
    const size = (def.size as string) || 'md';
    const disabled = def.disabled === true;
    const fullWidth = def.fullWidth === true;
    const variantStyles: Record<string, string> = {
      primary: 'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]',
      secondary: 'bg-[var(--bg-tertiary)] text-[var(--text-primary)] hover:bg-[var(--border-primary)]',
      outline: 'border border-[var(--border-primary)] text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]',
      ghost: 'text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]',
      danger: 'bg-[var(--error)] text-white hover:opacity-90',
    };
    const sizeStyles: Record<string, string> = { sm: 'px-3 py-1.5 text-xs', md: 'px-4 py-2 text-sm', lg: 'px-6 py-3 text-base' };
    return (
      <button {...wrapperProps} disabled={disabled} className={`inline-flex items-center justify-center rounded-lg font-medium transition-colors ${variantStyles[variant] || variantStyles.primary} ${sizeStyles[size] || sizeStyles.md} ${fullWidth ? 'w-full' : ''} ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${wrapperProps.className || ''}`}>
        {label}
      </button>
    );
  },

  TextField: ({ def, ctx, wrapperProps }) => {
    const label = str(def.label, ctx);
    const placeholder = str(def.placeholder, ctx);
    const value = str(def.value, ctx);
    return (
      <div {...wrapperProps} className={`flex flex-col gap-1 ${wrapperProps.className || ''}`}>
        {label && <label className="text-xs font-medium text-[var(--text-secondary)]">{label}</label>}
        <input type={(def.type as string) || 'text'} placeholder={placeholder} defaultValue={value} className="px-3 py-2 text-sm border border-[var(--border-primary)] rounded-lg bg-[var(--bg-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]" />
      </div>
    );
  },

  TextArea: ({ def, ctx, wrapperProps }) => {
    const label = str(def.label, ctx);
    const placeholder = str(def.placeholder, ctx);
    const value = str(def.value, ctx);
    const rows = num(def.rows, ctx, 4);
    return (
      <div {...wrapperProps} className={`flex flex-col gap-1 ${wrapperProps.className || ''}`}>
        {label && <label className="text-xs font-medium text-[var(--text-secondary)]">{label}</label>}
        <textarea rows={rows} placeholder={placeholder} defaultValue={value} className="px-3 py-2 text-sm border border-[var(--border-primary)] rounded-lg bg-[var(--bg-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] resize-y" />
      </div>
    );
  },

  Select: ({ def, ctx, wrapperProps }) => {
    const label = str(def.label, ctx);
    const placeholder = str(def.placeholder, ctx) || 'Select...';
    const options = (resolveValue(def.options, ctx) as Array<{ label: string; value: string }>) || [];
    return (
      <div {...wrapperProps} className={`flex flex-col gap-1 ${wrapperProps.className || ''}`}>
        {label && <label className="text-xs font-medium text-[var(--text-secondary)]">{label}</label>}
        <select className="px-3 py-2 text-sm border border-[var(--border-primary)] rounded-lg bg-[var(--bg-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]">
          <option value="">{placeholder}</option>
          {options.map((opt, i) => <option key={i} value={opt.value}>{opt.label}</option>)}
        </select>
      </div>
    );
  },

  Checkbox: ({ def, ctx, wrapperProps }) => {
    const label = str(def.label, ctx);
    return (
      <label {...wrapperProps} className={`inline-flex items-center gap-2 cursor-pointer ${wrapperProps.className || ''}`}>
        <input type="checkbox" defaultChecked={def.checked === true} className="w-4 h-4 rounded border-[var(--border-primary)] text-[var(--accent)] focus:ring-[var(--accent)]" />
        <span className="text-sm">{label}</span>
      </label>
    );
  },

  Switch: ({ def, ctx, wrapperProps }) => {
    const label = str(def.label, ctx);
    const [on, setOn] = React.useState(def.checked === true);
    return (
      <div {...wrapperProps} className={`inline-flex items-center gap-2 ${wrapperProps.className || ''}`}>
        <button onClick={() => setOn(!on)} className={`relative w-10 h-5 rounded-full transition-colors ${on ? 'bg-[var(--accent)]' : 'bg-[var(--border-secondary)]'}`}>
          <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : 'translate-x-0.5'}`} />
        </button>
        {label && <span className="text-sm">{label}</span>}
      </div>
    );
  },

  Slider: ({ def, ctx, wrapperProps }) => {
    const label = str(def.label, ctx);
    const min = num(def.min, ctx, 0);
    const max = num(def.max, ctx, 100);
    const value = num(def.value, ctx, 50);
    const step = num(def.step, ctx, 1);
    return (
      <div {...wrapperProps} className={`flex flex-col gap-1 ${wrapperProps.className || ''}`}>
        {label && <label className="text-xs font-medium text-[var(--text-secondary)]">{label}</label>}
        <input type="range" min={min} max={max} defaultValue={value} step={step} className="w-full accent-[var(--accent)]" />
      </div>
    );
  },

  // Business
  Table: ({ def, ctx, wrapperProps }) => {
    const columns = (resolveValue(def.columns, ctx) as Array<{ key: string; label: string; width?: string }>) || [];
    const dataPath = (def.dataPath as string) || '';
    const rows = (dataPath ? getByPointer(ctx.data, dataPath) : []) as Array<Record<string, unknown>>;
    const striped = def.striped !== false;
    return (
      <div {...wrapperProps} className={`overflow-x-auto rounded-lg border border-[var(--border-primary)] ${wrapperProps.className || ''}`}>
        <table className="w-full text-sm">
          <thead><tr className="bg-[var(--bg-tertiary)]">
            {columns.map((col, i) => <th key={i} className="px-3 py-2 text-left font-medium text-[var(--text-secondary)]" style={{ width: col.width }}>{col.label}</th>)}
          </tr></thead>
          <tbody>
            {(rows || []).map((row, ri) => (
              <tr key={ri} className={striped && ri % 2 === 1 ? 'bg-[var(--bg-secondary)]' : ''}>
                {columns.map((col, ci) => <td key={ci} className="px-3 py-2 border-t border-[var(--border-primary)]">{String(row[col.key] ?? '')}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  },

  Timeline: ({ def, ctx, wrapperProps }) => {
    const dataPath = (def.dataPath as string) || '';
    const events = (dataPath ? getByPointer(ctx.data, dataPath) : []) as Array<{ title: string; description?: string; time?: string; status?: string }>;
    const statusColors: Record<string, string> = { done: 'bg-emerald-500', active: 'bg-blue-500', pending: 'bg-gray-300' };
    return (
      <div {...wrapperProps} className={`flex flex-col ${wrapperProps.className || ''}`}>
        {(events || []).map((ev, i) => (
          <div key={i} className="flex gap-3">
            <div className="flex flex-col items-center">
              <div className={`w-3 h-3 rounded-full ${statusColors[ev.status || 'pending'] || statusColors.pending}`} />
              {i < events.length - 1 && <div className="w-px flex-1 bg-[var(--border-primary)]" />}
            </div>
            <div className="pb-4">
              <div className="text-sm font-medium">{ev.title}</div>
              {ev.description && <div className="text-xs text-[var(--text-secondary)] mt-0.5">{ev.description}</div>}
              {ev.time && <div className="text-xs text-[var(--text-tertiary)] mt-0.5">{ev.time}</div>}
            </div>
          </div>
        ))}
      </div>
    );
  },

  Chart: ({ def, ctx, wrapperProps }) => {
    const chartType = (def.type as string) || 'bar';
    const dataPath = (def.dataPath as string) || '';
    const title = str(def.title, ctx);
    const height = (def.height as string) || '200px';
    const color = (def.color as string) || 'var(--accent)';
    const data = (dataPath ? getByPointer(ctx.data, dataPath) : []) as Array<{ label: string; value: number }>;
    const maxVal = Math.max(...(data || []).map(d => d.value), 1);

    return (
      <div {...wrapperProps} className={`${wrapperProps.className || ''}`}>
        {title && <div className="text-sm font-medium mb-2">{title}</div>}
        {chartType === 'bar' && (
          <div className="flex items-end gap-1" style={{ height }}>
            {(data || []).map((d, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                <div className="w-full rounded-t" style={{ height: `${(d.value / maxVal) * 100}%`, backgroundColor: color, minHeight: '4px' }} />
                <span className="text-[10px] text-[var(--text-tertiary)] truncate max-w-full">{d.label}</span>
              </div>
            ))}
          </div>
        )}
        {chartType === 'pie' && (
          <div className="flex items-center gap-4" style={{ height }}>
            <div className="w-24 h-24 rounded-full border-8 border-[var(--accent)]" style={{ borderColor: color }} />
            <div className="flex flex-col gap-1">
              {(data || []).slice(0, 5).map((d, i) => (
                <div key={i} className="text-xs flex items-center gap-1">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: color, opacity: 1 - i * 0.15 }} />
                  {d.label}: {d.value}
                </div>
              ))}
            </div>
          </div>
        )}
        {chartType === 'line' && (
          <div className="relative border-l border-b border-[var(--border-primary)]" style={{ height }}>
            <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none">
              <polyline fill="none" stroke={color} strokeWidth="2" points={
                (data || []).map((d, i) => `${(i / Math.max(data.length - 1, 1)) * 100}%,${100 - (d.value / maxVal) * 100}%`).join(' ')
              } />
            </svg>
          </div>
        )}
      </div>
    );
  },

  Avatar: ({ def, ctx, wrapperProps }) => {
    const src = str(def.src, ctx);
    const name = str(def.name, ctx);
    const size = (def.size as string) || 'md';
    const sizeMap: Record<string, string> = { sm: 'w-6 h-6 text-xs', md: 'w-8 h-8 text-sm', lg: 'w-12 h-12 text-base', xl: 'w-16 h-16 text-lg' };
    const initials = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
    if (src) {
      return <img {...wrapperProps} src={src} alt={name} className={`rounded-full object-cover ${sizeMap[size] || sizeMap.md} ${wrapperProps.className || ''}`} />;
    }
    return (
      <div {...wrapperProps} className={`rounded-full bg-[var(--accent)] text-white flex items-center justify-center font-medium ${sizeMap[size] || sizeMap.md} ${wrapperProps.className || ''}`}>
        {initials}
      </div>
    );
  },

  Progress: ({ def, ctx, wrapperProps }) => {
    const value = num(def.value, ctx, 0);
    const max = num(def.max, ctx, 100);
    const label = str(def.label, ctx);
    const color = (def.color as string) || 'accent';
    const showValue = def.showValue !== false;
    const pct = Math.round((value / max) * 100);
    const colorMap: Record<string, string> = { accent: 'bg-[var(--accent)]', success: 'bg-[var(--success)]', warning: 'bg-[var(--warning)]', error: 'bg-[var(--error)]' };
    return (
      <div {...wrapperProps} className={`flex flex-col gap-1 ${wrapperProps.className || ''}`}>
        {(label || showValue) && (
          <div className="flex justify-between text-xs text-[var(--text-secondary)]">
            <span>{label}</span>
            {showValue && <span>{pct}%</span>}
          </div>
        )}
        <div className="w-full h-2 rounded-full bg-[var(--bg-tertiary)] overflow-hidden">
          <div className={`h-full rounded-full transition-all ${colorMap[color] || colorMap.accent}`} style={{ width: `${pct}%` }} />
        </div>
      </div>
    );
  },
};
