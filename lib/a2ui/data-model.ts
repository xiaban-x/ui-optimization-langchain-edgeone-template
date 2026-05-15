/**
 * A2UI Data Model — JSON Pointer based reactive data store.
 */
import { getByPointer } from './protocol';

export class DataModel {
  private data: Record<string, unknown> = {};
  private listeners: Set<() => void> = new Set();

  constructor(initial?: Record<string, unknown>) {
    if (initial) this.data = structuredClone(initial);
  }

  get(path: string): unknown {
    if (path === '/' || path === '') return this.data;
    return getByPointer(this.data, path);
  }

  set(path: string, value: unknown): void {
    if (path === '/' || path === '') {
      this.data = (value as Record<string, unknown>) ?? {};
    } else {
      const parts = this.parsePath(path);
      if (parts.length === 0) return;
      let current: Record<string, unknown> = this.data;
      for (let i = 0; i < parts.length - 1; i++) {
        const key = parts[i];
        if (!(key in current) || typeof current[key] !== 'object' || current[key] === null) {
          current[key] = {};
        }
        current = current[key] as Record<string, unknown>;
      }
      const lastKey = parts[parts.length - 1];
      if (value === undefined) {
        delete current[lastKey];
      } else {
        current[lastKey] = value;
      }
    }
    this.notify();
  }

  /**
   * Resolve a path that may be relative (within a list item context).
   */
  resolve(path: string, context?: string): unknown {
    if (path.startsWith('/')) return this.get(path);
    if (context) return this.get(`${context}/${path}`);
    return this.get(`/${path}`);
  }

  getAll(): Record<string, unknown> {
    return this.data;
  }

  replace(data: Record<string, unknown>): void {
    this.data = structuredClone(data);
    this.notify();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  private notify(): void {
    for (const fn of this.listeners) fn();
  }

  private parsePath(pointer: string): string[] {
    if (pointer === '' || pointer === '/') return [];
    return pointer.split('/').slice(1).map(s => s.replace(/~1/g, '/').replace(/~0/g, '~'));
  }
}
