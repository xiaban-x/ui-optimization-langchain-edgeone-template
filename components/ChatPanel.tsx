'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useI18n } from '@/lib/i18n';
import { InputModal } from '@/components/InputModal';
import type { Mode, Status, ChatMessage, Project } from '@/lib/types';

interface ProjectMeta {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  versionCount: number;
}

interface ChatPanelProps {
  mode: Mode;
  status: Status;
  thinkingText: string;
  errorMsg: string;
  messages: ChatMessage[];
  projectList: ProjectMeta[];
  currentProject: Project | null;
  hasSurface: boolean;
  onGenerate: (description: string, style?: string) => void;
  onOptimize: (code: string, language?: string) => void;
  onIterate: (feedback: string) => void;
  onModeChange: (mode: Mode) => void;
  onLoadProject: (id: string) => void;
  onNewProject: (name: string) => void;
  onDeleteProject: (id: string) => void;
  onRenameProject: (name: string) => void;
  onSwitchVersion: (index: number) => void;
}

export function ChatPanel({
  mode, status, thinkingText, errorMsg, messages, projectList, currentProject, hasSurface,
  onGenerate, onOptimize, onIterate, onModeChange, onLoadProject, onNewProject, onDeleteProject, onRenameProject, onSwitchVersion,
}: ChatPanelProps) {
  const { t } = useI18n();
  const [input, setInput] = useState('');
  const [style, setStyle] = useState<string>('modern');
  const [language, setLanguage] = useState<string>('react');
  const [showProjects, setShowProjects] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [modalType, setModalType] = useState<'new' | 'rename' | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const isLoading = status === 'loading';

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, thinkingText]);

  const handleSubmit = () => {
    const text = input.trim();
    if (!text || isLoading) return;
    if (mode === 'generate') onGenerate(text, style);
    else if (mode === 'optimize') onOptimize(text, language);
    else onIterate(text);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(); }
  };

  const getPlaceholder = () => {
    if (mode === 'iterate') return t('chat.placeholder.feedback');
    if (mode === 'optimize') return t('chat.placeholder.optimize');
    return t('chat.placeholder.generate');
  };

  const getSubmitLabel = () => {
    if (mode === 'iterate') return t('chat.iterate');
    if (mode === 'optimize') return t('chat.optimize');
    return t('chat.send');
  };

  const formatTime = (ts: number | string) => {
    const d = new Date(ts);
    return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  };

  const modeIcons: Record<Mode, string> = { generate: '✦', optimize: '⚡', iterate: '↻' };

  return (
    <div className="flex flex-col h-full">
      {/* Top bar: Mode tabs + Project/Version controls */}
      <div className="border-b border-[var(--border-primary)]">
        {/* Project & version row */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border-primary)] bg-[var(--bg-secondary)]">
          <button
            onClick={() => { setShowProjects(!showProjects); setShowVersions(false); }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              if (currentProject) setModalType('rename');
            }}
            className={`text-xs px-2 py-1 rounded transition-colors flex items-center gap-1 ${
              showProjects ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]'
            }`}
            title={currentProject ? 'Click: toggle list | Double-click: rename' : ''}
          >
            <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" /></svg>
            {currentProject ? currentProject.name : t('project.list')}
          </button>
          <div className="flex items-center gap-1">
            {currentProject && currentProject.versions.length > 0 && (
              <button
                onClick={() => { setShowVersions(!showVersions); setShowProjects(false); }}
                className={`text-xs px-2 py-1 rounded font-mono transition-colors ${
                  showVersions ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]'
                }`}
              >
                v{(currentProject.currentVersion ?? 0) + 1}/{currentProject.versions.length}
              </button>
            )}
            <button
              onClick={() => setModalType('new')}
              className="text-xs px-2 py-1 rounded text-[var(--accent)] hover:bg-[var(--bg-tertiary)]"
              title="New project"
            >+</button>
          </div>
        </div>

        {/* Mode tabs */}
        <div className="flex px-4">
          {(['generate', 'optimize', 'iterate'] as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => onModeChange(m)}
              disabled={m === 'iterate' && !hasSurface}
              className={`px-3 py-2.5 text-xs font-medium border-b-2 transition-colors ${
                mode === m ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              } ${m === 'iterate' && !hasSurface ? 'opacity-40 cursor-not-allowed' : ''}`}
            >
              {t(`mode.${m}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Project list dropdown */}
      {showProjects && (
        <div className="border-b border-[var(--border-primary)] max-h-[250px] overflow-y-auto bg-[var(--bg-primary)]">
          {projectList.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-[var(--text-tertiary)]">No projects yet</div>
          ) : (
            projectList.map((p) => (
              <div
                key={p.id}
                className={`flex items-center gap-2 px-4 py-2.5 hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer ${
                  currentProject?.id === p.id ? 'bg-[var(--bg-tertiary)]' : ''
                }`}
                onClick={() => { onLoadProject(p.id); setShowProjects(false); }}
              >
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium truncate">{p.name}</div>
                  <div className="text-[10px] text-[var(--text-tertiary)]">{formatDate(p.updatedAt)} · {p.versionCount} versions</div>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); onDeleteProject(p.id); }}
                  className="text-[var(--text-tertiary)] hover:text-[var(--error)] text-xs px-1"
                >×</button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Version list dropdown */}
      {showVersions && currentProject && currentProject.versions.length > 0 && (
        <div className="border-b border-[var(--border-primary)] max-h-[200px] overflow-y-auto bg-[var(--bg-primary)]">
          {currentProject.versions.map((v, idx) => (
            <button
              key={idx}
              onClick={() => { onSwitchVersion(idx); setShowVersions(false); }}
              className={`w-full flex items-center gap-2 px-4 py-2 text-left hover:bg-[var(--bg-secondary)] transition-colors ${
                idx === currentProject.currentVersion ? 'bg-[var(--bg-tertiary)]' : ''
              }`}
            >
              <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                idx === currentProject.currentVersion ? 'bg-[var(--accent)] text-white' : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'
              }`}>v{idx + 1}</span>
              <span className="text-xs text-[var(--text-primary)] flex-1 truncate">{v.label}</span>
              <span className="text-[10px] text-[var(--text-tertiary)]">{formatTime(v.timestamp)}</span>
            </button>
          ))}
        </div>
      )}

      {/* Conversation history */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 && !isLoading && (
          <div className="flex flex-col items-center justify-center h-full text-center px-6">
            <div className="w-12 h-12 rounded-xl bg-[var(--bg-tertiary)] flex items-center justify-center mb-3">
              <svg className="w-6 h-6 text-[var(--text-tertiary)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M12 20h9M16.5 3.5a2.121 2.121 0 113 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
            </div>
            <p className="text-sm text-[var(--text-secondary)] mb-1">{t('app.subtitle')}</p>
            <p className="text-xs text-[var(--text-tertiary)]">Shift+Enter for newline</p>
          </div>
        )}

        {messages.map((msg) => (
          <div key={msg.id} className="flex gap-2">
            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] shrink-0 mt-0.5 ${
              msg.role === 'user' ? 'bg-[var(--accent)] text-white' : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'
            }`}>{msg.role === 'user' ? 'U' : 'A'}</div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-[10px] text-[var(--text-tertiary)]">{formatTime(msg.timestamp)}</span>
                <span className="text-[10px] px-1 rounded bg-[var(--bg-tertiary)] text-[var(--text-tertiary)]">
                  {modeIcons[msg.mode]} {t(`mode.${msg.mode}`)}
                </span>
              </div>
              <p className={`text-sm break-words ${msg.role === 'user' ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>
                {msg.content}
              </p>
              {msg.tokens && msg.tokens.total > 0 && (
                <span className="text-[10px] text-[var(--text-tertiary)]">{msg.tokens.total.toLocaleString()} tokens</span>
              )}
              {msg.analysis && msg.analysis.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  {msg.analysis.map((item, i) => (
                    <div key={i} className="p-2 rounded border border-[var(--border-primary)] bg-[var(--bg-secondary)]">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className={`w-1.5 h-1.5 rounded-full ${item.severity === 'error' ? 'bg-red-500' : item.severity === 'warning' ? 'bg-amber-500' : 'bg-blue-500'}`} />
                        <span className="text-[10px] font-medium">{item.category}</span>
                      </div>
                      <p className="text-[11px] text-[var(--text-primary)]">{item.issue}</p>
                      <p className="text-[10px] text-[var(--text-secondary)]">{item.suggestion}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex gap-2">
            <div className="w-6 h-6 rounded-full bg-[var(--bg-tertiary)] flex items-center justify-center text-[10px] text-[var(--text-secondary)] shrink-0">A</div>
            <div className="flex items-center gap-2 text-sm text-[var(--accent)]">
              <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.3" />
                <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
              <span className="text-xs">{thinkingText || (mode === 'generate' ? t('status.generating') : mode === 'optimize' ? t('status.analyzing') : t('status.iterating'))}</span>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input area */}
      <div className="border-t border-[var(--border-primary)] p-4 space-y-3">
        {mode === 'generate' && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--text-secondary)]">Style:</span>
            {['modern', 'minimal', 'playful'].map((s) => (
              <button key={s} onClick={() => setStyle(s)} className={`text-xs px-2 py-1 rounded-full border transition-colors ${style === s ? 'border-[var(--accent)] text-[var(--accent)] bg-blue-50 dark:bg-blue-900/20' : 'border-[var(--border-primary)] text-[var(--text-secondary)] hover:border-[var(--border-secondary)]'}`}>
                {t(`style.${s}`)}
              </button>
            ))}
          </div>
        )}
        {mode === 'optimize' && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--text-secondary)]">{t('language.label')}:</span>
            {['react', 'html', 'vue'].map((l) => (
              <button key={l} onClick={() => setLanguage(l)} className={`text-xs px-2 py-1 rounded-full border transition-colors ${language === l ? 'border-[var(--accent)] text-[var(--accent)] bg-blue-50 dark:bg-blue-900/20' : 'border-[var(--border-primary)] text-[var(--text-secondary)] hover:border-[var(--border-secondary)]'}`}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        )}
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={getPlaceholder()}
          rows={mode === 'optimize' ? 5 : 2}
          disabled={isLoading}
          className="w-full px-3 py-2 text-sm border border-[var(--border-primary)] rounded-lg bg-[var(--bg-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] resize-none disabled:opacity-50"
        />
        <button
          onClick={handleSubmit}
          disabled={isLoading || !input.trim()}
          className="w-full px-4 py-2 text-sm font-medium rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isLoading ? '...' : getSubmitLabel()}
        </button>
      </div>

      {/* New Project Modal */}
      <InputModal
        open={modalType === 'new'}
        title={t('project.new')}
        placeholder={t('project.name.placeholder')}
        defaultValue=""
        confirmLabel={t('project.create')}
        cancelLabel={t('project.cancel')}
        onConfirm={(name) => { onNewProject(name); setModalType(null); }}
        onCancel={() => setModalType(null)}
      />

      {/* Rename Project Modal */}
      <InputModal
        open={modalType === 'rename'}
        title={t('project.rename')}
        placeholder={t('project.name.placeholder')}
        defaultValue={currentProject?.name || ''}
        confirmLabel={t('project.save')}
        cancelLabel={t('project.cancel')}
        onConfirm={(name) => { onRenameProject(name); setModalType(null); }}
        onCancel={() => setModalType(null)}
      />
    </div>
  );
}
