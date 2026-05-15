'use client';

import React, { useState, useMemo } from 'react';
import { useI18n } from '@/lib/i18n';
import { generateReactCode, generateHTMLCode } from '@/lib/a2ui/code-gen';
import type { ComponentDef } from '@/lib/a2ui/protocol';

interface CodeExporterProps {
  components: Map<string, ComponentDef>;
  dataModel: Record<string, unknown>;
  currentVersion: number;
  onClose: () => void;
}

export function CodeExporter({ components, dataModel, currentVersion, onClose }: CodeExporterProps) {
  const { t } = useI18n();
  const [format, setFormat] = useState<'react' | 'html'>('react');
  const [copied, setCopied] = useState(false);

  const code = useMemo(() => {
    const versionComment = `Version: v${currentVersion} | Generated: ${new Date().toISOString().slice(0, 16)}`;
    const tailwindNotice = format === 'react'
      ? [
          '/**',
          ` * ${versionComment}`,
          ' *',
          ' * Dependencies:',
          ' *   - Tailwind CSS (https://tailwindcss.com/docs/installation)',
          ' *   - Add to tailwind.config: content: ["./src/**/*.{js,ts,jsx,tsx}"]',
          ' *',
          ' * Setup:',
          ' *   npm install -D tailwindcss postcss autoprefixer',
          ' *   npx tailwindcss init -p',
          ' */',
          '',
        ].join('\n')
      : [
          `<!-- ${versionComment} -->`,
          '<!-- Dependencies: Tailwind CSS CDN or local install -->',
          '<!-- Add to <head>: <script src="https://cdn.tailwindcss.com"></script> -->',
          '',
        ].join('\n');

    const rawCode = format === 'react'
      ? generateReactCode(components, dataModel)
      : generateHTMLCode(components, dataModel);

    return tailwindNotice + rawCode;
  }, [format, components, dataModel, currentVersion]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div className="bg-[var(--bg-primary)] rounded-xl shadow-2xl w-[700px] max-w-[90vw] max-h-[80vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--border-primary)]">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold">{t('export.title')}</h3>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-tertiary)] text-[var(--text-secondary)] font-mono">v{currentVersion}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-lg border border-[var(--border-primary)] overflow-hidden">
              <button
                onClick={() => setFormat('react')}
                className={`px-3 py-1 text-xs font-medium transition-colors ${format === 'react' ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]'}`}
              >
                {t('export.react')}
              </button>
              <button
                onClick={() => setFormat('html')}
                className={`px-3 py-1 text-xs font-medium transition-colors ${format === 'html' ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]'}`}
              >
                {t('export.html')}
              </button>
            </div>
            <button onClick={onClose} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-lg">&times;</button>
          </div>
        </div>

        {/* Tailwind dependency notice */}
        <div className="px-5 py-2 bg-amber-50 dark:bg-amber-900/10 border-b border-amber-200 dark:border-amber-800/30">
          <p className="text-[11px] text-amber-700 dark:text-amber-300">
            <strong>Tailwind CSS Required</strong> — This code uses Tailwind utility classes. Make sure Tailwind CSS is installed and configured in your project.
          </p>
        </div>

        {/* Code content */}
        <div className="flex-1 overflow-auto p-4">
          <pre className="text-xs font-mono bg-gray-900 text-gray-100 rounded-lg p-4 overflow-x-auto whitespace-pre-wrap">
            <code>{code}</code>
          </pre>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-5 py-3 border-t border-[var(--border-primary)]">
          <button
            onClick={handleCopy}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] transition-colors"
          >
            {copied ? t('export.copied') : t('export.copy')}
          </button>
        </div>
      </div>
    </div>
  );
}
