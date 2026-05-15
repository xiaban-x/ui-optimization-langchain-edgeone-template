'use client';

import React, { createContext, useContext, useState, useCallback } from 'react';

type Lang = 'zh' | 'en';

const translations: Record<Lang, Record<string, string>> = {
  zh: {
    'app.title': 'UI 优化助手',
    'app.subtitle': '描述你的 UI 需求，AI 实时生成可交互预览',
    'chat.placeholder.generate': '描述你想要的 UI（例如：一个带统计卡片的仪表盘）...',
    'chat.placeholder.optimize': '粘贴你的 UI 代码（React/HTML/Vue）...',
    'chat.placeholder.feedback': '描述要修改的内容（例如：把标题改大一点）...',
    'chat.send': '生成',
    'chat.iterate': '修改',
    'chat.optimize': '优化',
    'mode.generate': '描述生成',
    'mode.optimize': '代码优化',
    'mode.iterate': '迭代修改',
    'preview.title': '实时预览',
    'preview.empty': '预览区域 — 生成 UI 后这里会实时显示',
    'preview.design': '设计模式',
    'preview.experience': '体验模式',
    'preview.design.description': '点击组件进行 AI 辅助编辑',
    'preview.experience.description': '以用户视角体验交互效果',
    'preview.design.hint': '设计模式 — 点击任意组件查看属性并通过 AI 修改',
    'preview.experience.hint': '体验模式 — 组件可正常交互，模拟真实用户体验',
    'project.list': '项目列表',
    'project.new': '新建项目',
    'project.rename': '重命名项目',
    'project.name.placeholder': '输入项目名称',
    'project.create': '创建',
    'project.save': '保存',
    'project.cancel': '取消',
    'inspector.title': '组件检查器',
    'inspector.props': '属性',
    'inspector.id': '组件 ID',
    'inspector.type': '类型',
    'inspector.close': '关闭',
    'export.title': '导出代码',
    'export.react': 'React JSX',
    'export.html': 'HTML',
    'export.copy': '复制',
    'export.copied': '已复制',
    'status.generating': '生成中...',
    'status.analyzing': '分析中...',
    'status.iterating': '修改中...',
    'status.done': '完成',
    'status.error': '错误',
    'analysis.title': '优化建议',
    'analysis.error': '错误',
    'analysis.warning': '警告',
    'analysis.info': '建议',
    'tokens.label': 'Tokens',
    'style.modern': '现代',
    'style.minimal': '极简',
    'style.playful': '活泼',
    'language.label': '语言',
    'theme.light': '浅色',
    'theme.dark': '深色',
  },
  en: {
    'app.title': 'UI Optimization Agent',
    'app.subtitle': 'Describe your UI needs, AI generates interactive preview in real-time',
    'chat.placeholder.generate': 'Describe the UI you want (e.g., a dashboard with stats cards)...',
    'chat.placeholder.optimize': 'Paste your UI code (React/HTML/Vue)...',
    'chat.placeholder.feedback': 'Describe what to change (e.g., make the title bigger)...',
    'chat.send': 'Generate',
    'chat.iterate': 'Update',
    'chat.optimize': 'Optimize',
    'mode.generate': 'Generate',
    'mode.optimize': 'Optimize Code',
    'mode.iterate': 'Iterate',
    'preview.title': 'Live Preview',
    'preview.empty': 'Preview area — will show real-time UI after generation',
    'preview.design': 'Design',
    'preview.experience': 'Experience',
    'preview.design.description': 'Click components for AI-assisted editing',
    'preview.experience.description': 'Interact with the UI as a real user would',
    'preview.design.hint': 'Design Mode — Click any component to inspect props and request AI changes',
    'preview.experience.hint': 'Experience Mode — Components are interactive, simulating real user experience',
    'project.list': 'Projects',
    'project.new': 'New Project',
    'project.rename': 'Rename Project',
    'project.name.placeholder': 'Enter project name',
    'project.create': 'Create',
    'project.save': 'Save',
    'project.cancel': 'Cancel',
    'inspector.title': 'Component Inspector',
    'inspector.props': 'Props',
    'inspector.id': 'Component ID',
    'inspector.type': 'Type',
    'inspector.close': 'Close',
    'export.title': 'Export Code',
    'export.react': 'React JSX',
    'export.html': 'HTML',
    'export.copy': 'Copy',
    'export.copied': 'Copied',
    'status.generating': 'Generating...',
    'status.analyzing': 'Analyzing...',
    'status.iterating': 'Updating...',
    'status.done': 'Done',
    'status.error': 'Error',
    'analysis.title': 'Optimization Suggestions',
    'analysis.error': 'Error',
    'analysis.warning': 'Warning',
    'analysis.info': 'Info',
    'tokens.label': 'Tokens',
    'style.modern': 'Modern',
    'style.minimal': 'Minimal',
    'style.playful': 'Playful',
    'language.label': 'Language',
    'theme.light': 'Light',
    'theme.dark': 'Dark',
  },
};

interface I18nContextType {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nContextType>({
  lang: 'zh',
  setLang: () => {},
  t: (key) => key,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => {
    if (typeof window !== 'undefined') {
      return navigator.language.startsWith('zh') ? 'zh' : 'en';
    }
    return 'zh';
  });

  const t = useCallback((key: string) => translations[lang][key] || key, [lang]);

  return (
    <I18nContext.Provider value={{ lang, setLang, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
