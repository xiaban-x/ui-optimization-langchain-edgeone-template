'use client';

import React, { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import type { ComponentDef } from '@/lib/a2ui/protocol';
import { catalog } from '@/lib/a2ui/catalog';

interface ComponentInspectorProps {
  component: ComponentDef;
  onClose: () => void;
  onFeedback: (feedback: string) => void;
}

export function ComponentInspector({ component, onClose, onFeedback }: ComponentInspectorProps) {
  const { t } = useI18n();
  const [feedback, setFeedback] = useState('');

  const { id, component: compType, children, ...props } = component;
  const catalogEntry = catalog[compType];

  const handleSubmitFeedback = () => {
    if (!feedback.trim()) return;
    onFeedback(`For component "${id}" (${compType}): ${feedback}`);
    setFeedback('');
  };

  return (
    <div className="fixed right-0 top-0 bottom-0 w-80 bg-[var(--bg-primary)] border-l border-[var(--border-primary)] shadow-xl z-40 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-primary)]">
        <h3 className="text-sm font-semibold">{t('inspector.title')}</h3>
        <button onClick={onClose} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-lg leading-none">&times;</button>
      </div>

      {/* Component info */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Basic info */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--text-secondary)]">{t('inspector.id')}</span>
            <code className="text-xs bg-[var(--bg-tertiary)] px-1.5 py-0.5 rounded">{id}</code>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--text-secondary)]">{t('inspector.type')}</span>
            <code className="text-xs bg-[var(--bg-tertiary)] px-1.5 py-0.5 rounded font-semibold">{compType}</code>
          </div>
          {catalogEntry && (
            <p className="text-xs text-[var(--text-tertiary)] italic">{catalogEntry.description}</p>
          )}
        </div>

        {/* Props */}
        <div>
          <h4 className="text-xs font-semibold text-[var(--text-secondary)] mb-2">{t('inspector.props')}</h4>
          <div className="space-y-1.5">
            {Object.entries(props).map(([key, value]) => (
              <div key={key} className="flex items-start gap-2 text-xs">
                <span className="font-mono text-[var(--text-secondary)] shrink-0">{key}:</span>
                <span className="text-[var(--text-primary)] break-all">
                  {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Children */}
        {children && children.length > 0 && (
          <div>
            <h4 className="text-xs font-semibold text-[var(--text-secondary)] mb-1">Children</h4>
            <div className="flex flex-wrap gap-1">
              {children.map((childId) => (
                <code key={childId} className="text-[10px] bg-[var(--bg-tertiary)] px-1.5 py-0.5 rounded">{childId}</code>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Feedback input */}
      <div className="border-t border-[var(--border-primary)] p-4 space-y-2">
        <textarea
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          placeholder={t('chat.placeholder.feedback')}
          rows={2}
          className="w-full px-3 py-2 text-xs border border-[var(--border-primary)] rounded-lg bg-[var(--bg-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] resize-none"
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmitFeedback(); } }}
        />
        <button
          onClick={handleSubmitFeedback}
          disabled={!feedback.trim()}
          className="w-full px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {t('chat.iterate')}
        </button>
      </div>
    </div>
  );
}
