/**
 * A2UI Protocol — Message types and JSONL stream parser.
 *
 * Implements a lightweight subset of A2UI v0.9 spec:
 * - createSurface / updateComponents / updateDataModel / deleteSurface
 * - Flat component adjacency list model
 * - JSON Pointer data binding
 */

// ─── Message Types ───────────────────────────────────────────────────────────

export interface ComponentDef {
  id: string;
  component: string;
  children?: string[];
  [key: string]: unknown;
}

export interface CreateSurfaceMessage {
  type: 'createSurface';
  surfaceId: string;
  catalogId: string;
  theme?: Record<string, string>;
}

export interface UpdateComponentsMessage {
  type: 'updateComponents';
  surfaceId: string;
  components: ComponentDef[];
}

export interface UpdateDataModelMessage {
  type: 'updateDataModel';
  surfaceId: string;
  path?: string;
  value?: unknown;
}

export interface DeleteSurfaceMessage {
  type: 'deleteSurface';
  surfaceId: string;
}

export type A2UIMessage =
  | CreateSurfaceMessage
  | UpdateComponentsMessage
  | UpdateDataModelMessage
  | DeleteSurfaceMessage;

// ─── SSE Event Types ─────────────────────────────────────────────────────────

export interface A2UIEvent {
  type: 'a2ui';
  message: A2UIMessage;
}

export interface ThinkingEvent {
  type: 'thinking';
  content: string;
}

export interface AnalysisEvent {
  type: 'analysis';
  content: string;
}

export interface UsageEvent {
  type: 'usage';
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
}

export interface ErrorEvent {
  type: 'error_message';
  content: string;
}

export interface PingEvent {
  type: 'ping';
  ts: number;
}

export type SSEEvent = A2UIEvent | ThinkingEvent | AnalysisEvent | UsageEvent | ErrorEvent | PingEvent;

// ─── Parser ──────────────────────────────────────────────────────────────────

/**
 * Parse a single SSE data line into a typed event.
 * Returns null for [DONE], ping, or malformed data.
 */
export function parseSSEData(data: string): SSEEvent | null {
  if (data === '[DONE]') return null;
  try {
    const parsed = JSON.parse(data);
    if (parsed.type === 'ping') return null;
    return parsed as SSEEvent;
  } catch {
    return null;
  }
}

/**
 * Parse an A2UI message from raw JSON (used in agent output).
 * Infers message type from presence of fields.
 */
export function parseA2UIMessage(raw: Record<string, unknown>): A2UIMessage | null {
  if ('components' in raw && 'surfaceId' in raw) {
    return { type: 'updateComponents', surfaceId: raw.surfaceId as string, components: raw.components as ComponentDef[] };
  }
  if ('catalogId' in raw && 'surfaceId' in raw) {
    return { type: 'createSurface', surfaceId: raw.surfaceId as string, catalogId: raw.catalogId as string, theme: raw.theme as Record<string, string> };
  }
  if ('path' in raw && 'surfaceId' in raw) {
    return { type: 'updateDataModel', surfaceId: raw.surfaceId as string, path: raw.path as string, value: raw.value };
  }
  if ('surfaceId' in raw && Object.keys(raw).length <= 2 && 'type' in raw && raw.type === 'deleteSurface') {
    return { type: 'deleteSurface', surfaceId: raw.surfaceId as string };
  }
  return null;
}

// ─── Surface State ───────────────────────────────────────────────────────────

export interface SurfaceState {
  surfaceId: string;
  catalogId: string;
  theme?: Record<string, string>;
  components: Map<string, ComponentDef>;
  dataModel: Record<string, unknown>;
}

/**
 * Reducer: apply an A2UI message to surface state.
 */
export function applySurfaceMessage(state: SurfaceState | null, msg: A2UIMessage): SurfaceState | null {
  switch (msg.type) {
    case 'createSurface':
      return {
        surfaceId: msg.surfaceId,
        catalogId: msg.catalogId,
        theme: msg.theme,
        components: new Map(),
        dataModel: {},
      };

    case 'updateComponents':
      if (!state) {
        // Auto-create surface if not exists
        state = { surfaceId: msg.surfaceId, catalogId: 'ui-opt', components: new Map(), dataModel: {} };
      }
      // Replace all components (not merge) — iterate returns the full tree
      const newComponents = new Map<string, ComponentDef>();
      for (const comp of msg.components) {
        newComponents.set(comp.id, comp);
      }
      return { ...state, surfaceId: msg.surfaceId, components: newComponents };

    case 'updateDataModel':
      if (!state || state.surfaceId !== msg.surfaceId) return state;
      const path = msg.path || '/';
      if (path === '/') {
        return { ...state, dataModel: (msg.value as Record<string, unknown>) ?? {} };
      }
      const newData = { ...state.dataModel };
      setByPointer(newData, path, msg.value);
      return { ...state, dataModel: newData };

    case 'deleteSurface':
      if (state?.surfaceId === msg.surfaceId) return null;
      return state;
  }
}

// ─── JSON Pointer Helpers ────────────────────────────────────────────────────

function parsePointer(pointer: string): string[] {
  if (pointer === '' || pointer === '/') return [];
  return pointer.split('/').slice(1).map(s => s.replace(/~1/g, '/').replace(/~0/g, '~'));
}

export function getByPointer(obj: unknown, pointer: string): unknown {
  const parts = parsePointer(pointer);
  let current = obj;
  for (const part of parts) {
    if (current == null || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

function setByPointer(obj: Record<string, unknown>, pointer: string, value: unknown): void {
  const parts = parsePointer(pointer);
  if (parts.length === 0) return;
  let current: Record<string, unknown> = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    if (!(key in current) || typeof current[key] !== 'object') {
      current[key] = {};
    }
    current = current[key] as Record<string, unknown>;
  }
  if (value === undefined) {
    delete current[parts[parts.length - 1]];
  } else {
    current[parts[parts.length - 1]] = value;
  }
}
