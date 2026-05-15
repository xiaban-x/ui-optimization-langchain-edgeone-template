'use client';

import React from 'react';
import { useI18n } from '@/lib/i18n';
import { A2UICatalogRenderer } from '@/lib/a2ui/renderer';
import type { SurfaceState } from '@/lib/a2ui/protocol';
import type { PreviewMode, Status } from '@/lib/types';

interface PreviewPanelProps {
  surface: SurfaceState | null;
  status: Status;
  selectedId: string | null;
  previewMode: PreviewMode;
  currentVersion: number;
  versionCount: number;
  onSelectComponent: (id: string | null) => void;
  onExport: () => void;
  onPreviewModeChange: (mode: PreviewMode) => void;
}

export function PreviewPanel({
  surface, status, selectedId, previewMode, currentVersion, versionCount,
  onSelectComponent, onExport, onPreviewModeChange,
}: PreviewPanelProps) {
  const { t } = useI18n();

  return (
    <div className="flex flex-col h-full">
      {/* Preview header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border-primary)] bg-[var(--bg-primary)]">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-medium">{t('preview.title')}</h2>
          {currentVersion > 0 && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-tertiary)] text-[var(--text-secondary)] font-mono">
              v{currentVersion}/{versionCount}
            </span>
          )}
          {status === 'loading' && (
            <span className="flex items-center gap-1 text-xs text-[var(--accent)]">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-pulse" />
              Live
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {/* Preview mode toggle */}
          {surface && (
            <div className="flex rounded-lg border border-[var(--border-primary)] overflow-hidden">
              <button
                onClick={() => onPreviewModeChange('design')}
                className={`px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  previewMode === 'design'
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]'
                }`}
                title={t('preview.design.description')}
              >
                {t('preview.design')}
              </button>
              <button
                onClick={() => onPreviewModeChange('experience')}
                className={`px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  previewMode === 'experience'
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]'
                }`}
                title={t('preview.experience.description')}
              >
                {t('preview.experience')}
              </button>
            </div>
          )}
          {surface && (
            <>
              <span className="text-xs text-[var(--text-tertiary)]">
                {surface.components.size} components
              </span>
              <button
                onClick={onExport}
                className="text-xs px-2.5 py-1 rounded border border-[var(--border-primary)] hover:bg-[var(--bg-tertiary)] transition-colors"
              >
                {t('export.title')}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mode hint bar */}
      {surface && (
        <div className={`px-4 py-1.5 text-[10px] border-b border-[var(--border-primary)] ${
          previewMode === 'design' ? 'bg-blue-50 dark:bg-blue-900/10 text-blue-600 dark:text-blue-400' : 'bg-emerald-50 dark:bg-emerald-900/10 text-emerald-600 dark:text-emerald-400'
        }`}>
          {previewMode === 'design' ? t('preview.design.hint') : t('preview.experience.hint')}
        </div>
      )}

      {/* Preview content */}
      <div
        className="flex-1 overflow-auto p-6 bg-[var(--bg-secondary)]"
        onClick={previewMode === 'design' ? () => onSelectComponent(null) : undefined}
      >
        {surface && surface.components.size > 0 ? (
          <div className="relative max-w-4xl mx-auto bg-[var(--bg-primary)] rounded-xl border border-[var(--border-primary)] p-6 shadow-sm min-h-[200px]">
            <A2UICatalogRenderer
              components={surface.components}
              dataModel={surface.dataModel}
              selectedId={previewMode === 'design' ? selectedId : null}
              onSelect={previewMode === 'design' ? onSelectComponent : undefined}
            />
            {/* Design mode: transparent overlay blocks all interaction */}
            {previewMode === 'design' && (
              <div
                className="absolute inset-0 z-10 cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  // Find the component under the click point
                  const overlay = e.currentTarget;
                  overlay.style.pointerEvents = 'none';
                  const elementBelow = document.elementFromPoint(e.clientX, e.clientY);
                  overlay.style.pointerEvents = '';
                  if (elementBelow) {
                    const compEl = elementBelow.closest('[data-a2ui-id]');
                    if (compEl) {
                      onSelectComponent(compEl.getAttribute('data-a2ui-id'));
                    } else {
                      onSelectComponent(null);
                    }
                  }
                }}
              />
            )}
          </div>
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[var(--bg-tertiary)] flex items-center justify-center">
                <svg className="w-8 h-8 text-[var(--text-tertiary)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <path d="M3 9h18M9 21V9" />
                </svg>
              </div>
              <p className="text-sm text-[var(--text-secondary)]">{t('preview.empty')}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
