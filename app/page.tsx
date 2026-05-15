'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { useI18n } from '@/lib/i18n';
import { ChatPanel } from '@/components/ChatPanel';
import { PreviewPanel } from '@/components/PreviewPanel';
import { ComponentInspector } from '@/components/ComponentInspector';
import { CodeExporter } from '@/components/CodeExporter';
import type { ComponentDef, SurfaceState, A2UIMessage } from '@/lib/a2ui/protocol';
import { parseSSEData, applySurfaceMessage } from '@/lib/a2ui/protocol';
import type { Mode, Status, PreviewMode, AnalysisItem, ChatMessage, VersionSnapshot, Project } from '@/lib/types';

interface ProjectMeta {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  versionCount: number;
}

export default function HomePage() {
  const { t, lang, setLang } = useI18n();

  // Core state
  const [mode, setMode] = useState<Mode>('generate');
  const [status, setStatus] = useState<Status>('idle');
  const [previewMode, setPreviewMode] = useState<PreviewMode>('design');
  const [surface, setSurface] = useState<SurfaceState | null>(null);
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
  const [thinkingText, setThinkingText] = useState('');
  const [tokens, setTokens] = useState({ input: 0, output: 0, total: 0 });
  const [showExporter, setShowExporter] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  // Project state
  const [projectList, setProjectList] = useState<ProjectMeta[]>([]);
  const [currentProject, setCurrentProject] = useState<Project | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [saving, setSaving] = useState(false);
  const projectRef = useRef<Project | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);

  // Keep refs in sync
  useEffect(() => { projectRef.current = currentProject; }, [currentProject]);
  useEffect(() => { messagesRef.current = messages; }, [messages]);

  // Load project list on mount
  useEffect(() => {
    loadProjectList();
  }, []);

  const loadProjectList = async () => {
    try {
      const res = await fetch('/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'list' }),
      });
      if (res.ok) {
        const { projects } = await res.json();
        setProjectList(projects || []);
      }
    } catch {}
  };

  // Load a specific project
  const loadProject = useCallback(async (id: string) => {
    try {
      const res = await fetch('/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'get', id }),
      });
      if (res.ok) {
        const { project } = await res.json();
        if (project) {
          setCurrentProject(project);
          setMessages(project.messages || []);
          // Restore latest version surface
          if (project.versions && project.versions.length > 0) {
            const latest = project.versions[project.currentVersion ?? project.versions.length - 1];
            restoreSurface(latest);
          }
        }
      }
    } catch {}
  }, []);

  // Create a new project
  const createNewProject = useCallback((name: string) => {
    const project: Project = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      versions: [],
      currentVersion: -1,
      messages: [],
    };
    projectRef.current = project;
    setCurrentProject(project);
    setMessages([]);
    messagesRef.current = [];
    setSurface(null);
    setSelectedComponentId(null);
    setTokens({ input: 0, output: 0, total: 0 });
    return project;
  }, []);

  // Save current project to blob
  const saveProject = useCallback(async (project: Project) => {
    setSaving(true);
    try {
      await fetch('/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save', project }),
      });
      // Refresh list
      loadProjectList();
    } catch {} finally {
      setSaving(false);
    }
  }, []);

  // Delete a project
  const deleteProject = useCallback(async (id: string) => {
    try {
      await fetch('/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', id }),
      });
      if (currentProject?.id === id) {
        setCurrentProject(null);
        setMessages([]);
        setSurface(null);
      }
      loadProjectList();
    } catch {}
  }, [currentProject]);

  // Rename current project
  const renameProject = useCallback((newName: string) => {
    if (!projectRef.current || !newName.trim()) return;
    const updated = { ...projectRef.current, name: newName.trim() };
    projectRef.current = updated;
    setCurrentProject(updated);
    saveProject(updated);
  }, [saveProject]);
  // Restore surface from a version snapshot
  const restoreSurface = (snapshot: VersionSnapshot) => {
    const componentMap = new Map<string, ComponentDef>();
    for (const comp of snapshot.components) {
      componentMap.set(comp.id, comp);
    }
    setSurface({
      surfaceId: snapshot.surfaceId,
      catalogId: 'ui-opt',
      components: componentMap,
      dataModel: snapshot.dataModel,
    });
  };

  // Switch to a specific version within current project
  const switchVersion = useCallback((versionIndex: number) => {
    if (!currentProject || !currentProject.versions[versionIndex]) return;
    restoreSurface(currentProject.versions[versionIndex]);
    setCurrentProject(prev => prev ? { ...prev, currentVersion: versionIndex } : null);
  }, [currentProject]);

  // Add version to current project + persist
  const addVersion = useCallback((label: string, surfaceState: SurfaceState) => {
    const proj = projectRef.current;
    if (!proj) return;

    const snapshot: VersionSnapshot = {
      components: Array.from(surfaceState.components.values()),
      dataModel: surfaceState.dataModel,
      surfaceId: surfaceState.surfaceId,
      timestamp: Date.now(),
      label,
    };

    const updated: Project = {
      ...proj,
      versions: [...proj.versions, snapshot],
      currentVersion: proj.versions.length,
      messages: [...messagesRef.current],
      updatedAt: new Date().toISOString(),
    };

    projectRef.current = updated;
    setCurrentProject(updated);
    // Persist in background
    saveProject(updated);
  }, [saveProject]);

  // Handle SSE stream from agent endpoints
  const handleStream = useCallback(async (url: string, body: Record<string, unknown>, label: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus('loading');
    setErrorMsg('');
    setThinkingText('');

    let finalSurface: SurfaceState | null = null;
    let streamTokens = { input: 0, output: 0, total: 0 };
    let streamAnalysis: AnalysisItem[] = [];

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(err.error || `HTTP ${res.status}`);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error('No response body');

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6);
          const event = parseSSEData(data);
          if (!event) continue;

          switch (event.type) {
            case 'a2ui':
              setSurface(prev => {
                const next = applySurfaceMessage(prev, event.message as A2UIMessage);
                finalSurface = next;
                return next;
              });
              break;
            case 'thinking':
              setThinkingText(event.content);
              break;
            case 'analysis':
              try { streamAnalysis = JSON.parse(event.content); } catch {}
              break;
            case 'usage':
              streamTokens = { input: event.input_tokens, output: event.output_tokens, total: event.total_tokens };
              setTokens(streamTokens);
              break;
            case 'error_message':
              setErrorMsg(event.content);
              setStatus('error');
              return;
          }
        }
      }

      setStatus('done');

      // Add assistant message and update ref immediately
      const assistantMsg: ChatMessage = {
        id: `msg-${Date.now()}`,
        role: 'assistant',
        content: streamAnalysis.length > 0
          ? `${t('analysis.title')}: ${streamAnalysis.length} items`
          : t('status.done'),
        mode: mode as Mode,
        timestamp: Date.now(),
        tokens: streamTokens,
        analysis: streamAnalysis.length > 0 ? streamAnalysis : undefined,
      };
      const updatedMessages = [...messagesRef.current, assistantMsg];
      messagesRef.current = updatedMessages;
      setMessages(updatedMessages);

      // Save version on success
      if (finalSurface) {
        addVersion(label, finalSurface);
      }
    } catch (e) {
      const error = e as Error;
      if (error.name === 'AbortError') return;
      setErrorMsg(error.message);
      setStatus('error');
    } finally {
      setThinkingText('');
    }
  }, [mode, addVersion, t]);

  // Helper: add user message and update ref immediately
  const addUserMessage = useCallback((content: string, msgMode: Mode) => {
    const msg: ChatMessage = { id: `msg-${Date.now()}`, role: 'user', content, mode: msgMode, timestamp: Date.now() };
    const updated = [...messagesRef.current, msg];
    messagesRef.current = updated;
    setMessages(updated);
  }, []);

  // Generate from description
  const handleGenerate = useCallback((description: string, style?: string) => {
    if (!projectRef.current) {
      createNewProject(description.slice(0, 50));
    }
    setMode('generate');
    setSurface(null);
    setSelectedComponentId(null);
    addUserMessage(description, 'generate');
    handleStream('/generate', { description, style }, description.slice(0, 40));
  }, [handleStream, createNewProject, addUserMessage]);

  // Optimize code
  const handleOptimize = useCallback((code: string, language?: string) => {
    if (!projectRef.current) {
      createNewProject(`Optimize ${language || 'code'}`);
    }
    setMode('optimize');
    setSurface(null);
    setSelectedComponentId(null);
    addUserMessage(`[${language?.toUpperCase() || 'Code'}] ${code.slice(0, 100)}${code.length > 100 ? '...' : ''}`, 'optimize');
    handleStream('/optimize', { code, language }, `Optimize ${language || 'code'}`);
  }, [handleStream, createNewProject, addUserMessage]);

  // Iterate with feedback
  const handleIterate = useCallback((feedback: string) => {
    if (!surface) return;
    setMode('iterate');
    addUserMessage(feedback, 'iterate');
    const components = Array.from(surface.components.values());
    handleStream('/iterate', { surfaceId: surface.surfaceId, components, data: surface.dataModel, feedback }, feedback.slice(0, 40));
  }, [handleStream, surface, addUserMessage]);

  // Get selected component for inspector
  const selectedComponent = selectedComponentId ? surface?.components.get(selectedComponentId) : null;

  const versionCount = currentProject?.versions.length || 0;
  const currentVersionIndex = currentProject?.currentVersion ?? -1;

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-3 border-b border-[var(--border-primary)] bg-[var(--bg-primary)]">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-lg font-semibold">{t('app.title')}</h1>
            {currentProject && (
              <p className="text-xs text-[var(--text-secondary)]">{currentProject.name}</p>
            )}
            {!currentProject && (
              <p className="text-xs text-[var(--text-secondary)]">{t('app.subtitle')}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {saving && <span className="text-[10px] text-[var(--accent)] animate-pulse">Saving...</span>}
          {versionCount > 0 && (
            <span className="text-xs text-[var(--text-tertiary)] font-mono">
              v{currentVersionIndex + 1}/{versionCount}
            </span>
          )}
          {tokens.total > 0 && (
            <span className="text-xs text-[var(--text-tertiary)]">
              {tokens.total.toLocaleString()} tokens
            </span>
          )}
          <button
            onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')}
            className="text-xs px-2 py-1 rounded border border-[var(--border-primary)] hover:bg-[var(--bg-tertiary)]"
          >
            {lang === 'zh' ? 'EN' : '中文'}
          </button>
        </div>
      </header>

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left panel */}
        <div className="w-[420px] min-w-[380px] border-r border-[var(--border-primary)] flex flex-col bg-[var(--bg-primary)]">
          <ChatPanel
            mode={mode}
            status={status}
            thinkingText={thinkingText}
            errorMsg={errorMsg}
            messages={messages}
            projectList={projectList}
            currentProject={currentProject}
            hasSurface={!!surface}
            onGenerate={handleGenerate}
            onOptimize={handleOptimize}
            onIterate={handleIterate}
            onModeChange={setMode}
            onLoadProject={loadProject}
            onNewProject={createNewProject}
            onDeleteProject={deleteProject}
            onRenameProject={renameProject}
            onSwitchVersion={switchVersion}
          />
        </div>

        {/* Right panel */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <PreviewPanel
            surface={surface}
            status={status}
            selectedId={previewMode === 'design' ? selectedComponentId : null}
            previewMode={previewMode}
            currentVersion={currentVersionIndex + 1}
            versionCount={versionCount}
            onSelectComponent={previewMode === 'design' ? setSelectedComponentId : () => {}}
            onExport={() => setShowExporter(true)}
            onPreviewModeChange={setPreviewMode}
          />
        </div>
      </div>

      {/* Inspector overlay — only in design mode */}
      {previewMode === 'design' && selectedComponent && (
        <ComponentInspector
          component={selectedComponent}
          onClose={() => setSelectedComponentId(null)}
          onFeedback={(feedback) => { setSelectedComponentId(null); handleIterate(feedback); }}
        />
      )}

      {/* Code exporter */}
      {showExporter && surface && (
        <CodeExporter
          components={surface.components}
          dataModel={surface.dataModel}
          currentVersion={currentVersionIndex + 1}
          onClose={() => setShowExporter(false)}
        />
      )}
    </div>
  );
}
