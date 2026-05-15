/**
 * Shared types for the UI Optimization Agent.
 */
import type { ComponentDef } from '@/lib/a2ui/protocol';

export type Mode = 'generate' | 'optimize' | 'iterate';
export type Status = 'idle' | 'loading' | 'done' | 'error';
export type PreviewMode = 'design' | 'experience';

export interface AnalysisItem {
  category: string;
  severity: 'error' | 'warning' | 'info';
  issue: string;
  suggestion: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode: Mode;
  timestamp: number;
  tokens?: { input: number; output: number; total: number };
  analysis?: AnalysisItem[];
}

export interface VersionSnapshot {
  components: ComponentDef[];
  dataModel: Record<string, unknown>;
  surfaceId: string;
  timestamp: number;
  label: string;
}

export interface Project {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  versions: VersionSnapshot[];
  currentVersion: number;
  messages: ChatMessage[];
}
