import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { API_BASE } from '../../services/api';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import { EditorState, Compartment } from '@codemirror/state';
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  drawSelection,
  highlightSpecialChars
} from '@codemirror/view';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  undo,
  redo
} from '@codemirror/commands';
import {
  indentOnInput,
  bracketMatching,
  foldGutter,
  foldKeymap,
  syntaxHighlighting,
  defaultHighlightStyle
} from '@codemirror/language';
import {
  autocompletion,
  completionKeymap,
  closeBrackets,
  closeBracketsKeymap
} from '@codemirror/autocomplete';
import { unifiedMergeView } from '@codemirror/merge';
import { oneDark } from '@codemirror/theme-one-dark';
import { javascript } from '@codemirror/lang-javascript';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { python } from '@codemirror/lang-python';
import { cpp } from '@codemirror/lang-cpp';
import { java } from '@codemirror/lang-java';
import { json } from '@codemirror/lang-json';
import { markdown } from '@codemirror/lang-markdown';
import { sql } from '@codemirror/lang-sql';
import { xml } from '@codemirror/lang-xml';
import {
  ArrowLeft,
  RefreshCw,
  Code2,
  Eye,
  Folder,
  FolderOpen,
  FileCode2,
  FileText,
  ChevronDown,
  ChevronRight,
  Download,
  Terminal as TerminalIcon,
  Trash2,
  CornerDownLeft,
  RotateCw,
  GitCompare,
  WrapText,
  Undo2,
  Redo2,
  Copy,
  Check,
  RotateCcw
} from 'lucide-react';
import JSZip from 'jszip';
import { triggerBlobDownload } from '../../utils/fileGenerator';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';

const XTERM_LIGHT_THEME = {
  background: '#ffffff',
  foreground: '#0f172a',
  cursor: '#059669',
  cursorAccent: '#ffffff',
  selectionBackground: 'rgba(2, 132, 199, 0.18)',
  black: '#0f172a',
  red: '#dc2626',
  green: '#059669',
  yellow: '#d97706',
  blue: '#2563eb',
  magenta: '#7c3aed',
  cyan: '#0891b2',
  white: '#475569',
  brightBlack: '#64748b',
  brightRed: '#ef4444',
  brightGreen: '#10b981',
  brightYellow: '#b45309',
  brightBlue: '#1d4ed8',
  brightMagenta: '#6d28d9',
  brightCyan: '#0e7490',
  brightWhite: '#0f172a'
};

const XTERM_DARK_THEME = {
  background: '#0b0f17',
  foreground: '#e2e8f0',
  cursor: '#34d399',
  cursorAccent: '#0b0f17',
  selectionBackground: 'rgba(56, 189, 248, 0.28)',
  black: '#0f172a',
  red: '#f87171',
  green: '#34d399',
  yellow: '#facc15',
  blue: '#38bdf8',
  magenta: '#c084fc',
  cyan: '#22d3ee',
  white: '#f8fafc',
  brightBlack: '#64748b',
  brightRed: '#fca5a5',
  brightGreen: '#6ee7b7',
  brightYellow: '#fde047',
  brightBlue: '#7dd3fc',
  brightMagenta: '#d8b4fe',
  brightCyan: '#67e8f9',
  brightWhite: '#ffffff'
};

const cmLightTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: '#ffffff',
      color: '#0f172a',
      height: '100%',
      width: '100%',
      maxWidth: '100%',
      fontSize: '12px',
      fontFamily:
        "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace"
    },
    '.cm-scroller': {
      overflowX: 'hidden',
      overflowY: 'auto',
      maxWidth: '100%',
      fontFamily: 'inherit',
      lineHeight: '1.5'
    },
    '.cm-content': {
      caretColor: '#0284c7',
      padding: '10px 8px 14px 4px',
      flexShrink: '1',
      minWidth: '0',
      width: '100%',
      maxWidth: '100%',
      boxSizing: 'border-box',
      whiteSpace: 'pre-wrap',
      wordBreak: 'break-word',
      overflowWrap: 'anywhere'
    },
    '.cm-line': {
      whiteSpace: 'pre-wrap',
      wordBreak: 'break-word',
      overflowWrap: 'anywhere',
      maxWidth: '100%'
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: '#0284c7',
      borderLeftWidth: '2px'
    },
    '.cm-gutters': {
      backgroundColor: '#f8fafc',
      color: '#64748b',
      borderRight: '1px solid #e2e8f0',
      userSelect: 'none',
      flexShrink: '0'
    },
    '.cm-activeLineGutter': {
      backgroundColor: '#e2e8f0',
      color: '#0f172a',
      fontWeight: '600'
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(2, 132, 199, 0.06)'
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
      backgroundColor: 'rgba(2, 132, 199, 0.18) !important'
    },
    '&.cm-focused .cm-matchingBracket': {
      backgroundColor: 'rgba(16, 185, 129, 0.22)',
      outline: '1px solid #10b981'
    }
  },
  { dark: false }
);

const cmDarkLayoutTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: '#0b0f17',
      color: '#e2e8f0',
      height: '100%',
      width: '100%',
      maxWidth: '100%',
      fontSize: '12px',
      fontFamily:
        "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace"
    },
    '.cm-scroller': {
      overflowX: 'hidden',
      overflowY: 'auto',
      maxWidth: '100%',
      fontFamily: 'inherit',
      lineHeight: '1.5'
    },
    '.cm-content': {
      caretColor: '#34d399',
      padding: '10px 8px 14px 4px',
      flexShrink: '1',
      minWidth: '0',
      width: '100%',
      maxWidth: '100%',
      boxSizing: 'border-box',
      whiteSpace: 'pre-wrap',
      wordBreak: 'break-word',
      overflowWrap: 'anywhere'
    },
    '.cm-line': {
      whiteSpace: 'pre-wrap',
      wordBreak: 'break-word',
      overflowWrap: 'anywhere',
      maxWidth: '100%'
    },
    '.cm-gutters': {
      backgroundColor: '#0f1623',
      color: '#64748b',
      borderRight: '1px solid rgba(148, 163, 184, 0.14)',
      flexShrink: '0'
    },
    '.cm-activeLineGutter': {
      backgroundColor: '#1e293b',
      color: '#f8fafc',
      fontWeight: '600'
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(56, 189, 248, 0.08)'
    }
  },
  { dark: true }
);

function getCodeMirrorLanguageExtension(fileName = '', mimeType = '') {
  const f = fileName.toLowerCase();
  const t = mimeType.toLowerCase();

  if (f.endsWith('.tsx') || t.includes('tsx')) {
    return javascript({ jsx: true, typescript: true });
  }
  if (f.endsWith('.ts') || t.includes('typescript')) {
    return javascript({ typescript: true });
  }
  if (f.endsWith('.jsx') || t.includes('react') || t.includes('jsx')) {
    return javascript({ jsx: true });
  }
  if (f.endsWith('.js') || f.endsWith('.mjs') || f.endsWith('.cjs') || t.includes('javascript')) {
    return javascript();
  }
  if (f.endsWith('.html') || f.endsWith('.htm') || f.endsWith('.svg') || t.includes('html') || t.includes('svg')) {
    return html();
  }
  if (f.endsWith('.css') || t.includes('css')) {
    return css();
  }
  if (f.endsWith('.py') || t.includes('python')) {
    return python();
  }
  if (f.endsWith('.cpp') || f.endsWith('.c') || f.endsWith('.h') || f.endsWith('.hpp') || t.includes('c++') || t === 'c') {
    return cpp();
  }
  if (f.endsWith('.java') || t.includes('java')) {
    return java();
  }
  if (f.endsWith('.json') || t.includes('json')) {
    return json();
  }
  if (f.endsWith('.sql') || t.includes('sql')) {
    return sql();
  }
  if (f.endsWith('.xml') || t.includes('xml')) {
    return xml();
  }
  if (f.endsWith('.md') || t.includes('markdown')) {
    return markdown();
  }
  return html();
}

function isDocumentDarkTheme() {
  if (typeof document === 'undefined') return false;
  const root = document.documentElement;
  const body = document.body;
  return (
    root.getAttribute('data-theme') === 'dark' ||
    root.classList.contains('dark') ||
    root.classList.contains('dark-mode') ||
    body?.classList.contains('dark') ||
    body?.classList.contains('dark-mode')
  );
}

function getOrCreateGuestSessionId() {
  try {
    let id = localStorage.getItem('zuhali_guest_session_id');
    if (!id || !/^[a-zA-Z0-9_-]{8,64}$/.test(id)) {
      id = `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem('zuhali_guest_session_id', id);
    }
    return id;
  } catch {
    return 'guest_session_default';
  }
}

function getTerminalRequestHeaders() {
  const headers = {
    'Content-Type': 'application/json',
    'X-Guest-Session-ID': getOrCreateGuestSessionId()
  };
  try {
    const token = localStorage.getItem('zuhali_token');
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {}
  return headers;
}

function getExtensionForArtifact(art) {
  const t = (art?.type || '').toLowerCase();
  if (t.includes('tsx')) return '.tsx';
  if (t.includes('typescript') || t === 'ts') return '.ts';
  if (t.includes('react') || t.includes('jsx')) return '.jsx';
  if (t.includes('javascript') || t === 'js') return '.js';
  if (t.includes('css')) return '.css';
  if (t.includes('svg')) return '.svg';
  if (t.includes('html')) return '.html';
  if (t.includes('mermaid')) return '.mmd';
  if (t.includes('json')) return '.json';
  if (t.includes('python') || t === 'py') return '.py';
  if (t.includes('java')) return '.java';
  if (t.includes('cpp') || t.includes('c++')) return '.cpp';
  if (t === 'c' || t.includes('text/x-c')) return '.c';
  if (t.includes('php')) return '.php';
  if (t.includes('sql')) return '.sql';
  if (t.includes('shell') || t.includes('bash') || t === 'sh') return '.sh';
  if (t.includes('xml')) return '.xml';
  if (t.includes('yaml') || t.includes('yml')) return '.yml';
  if (t.includes('csv')) return '.csv';
  if (t.includes('rtf')) return '.rtf';
  if (t.includes('markdown') || t === 'md') return '.md';
  return '.txt';
}

function getArtifactFilePath(art) {
  if (!art) return 'index.html';
  const rawId = (art.identifier || '').trim().replace(/^\/+/, '');
  const rawTitle = (art.title || '').trim().replace(/^\/+/, '');

  if (rawId && /\.[a-z0-9]{1,8}$/i.test(rawId)) {
    return rawId;
  }
  if (rawTitle && /\.[a-z0-9]{1,8}$/i.test(rawTitle) && !/\s/.test(rawTitle)) {
    return rawTitle;
  }

  const base = (rawId || rawTitle || 'artifact')
    .toLowerCase()
    .replace(/[^a-z0-9/_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'artifact';

  return `${base}${getExtensionForArtifact(art)}`;
}

function buildFileTree(artifactsList) {
  const root = { name: 'ZUHALI PROJECT', type: 'folder', path: '', children: [] };

  for (const art of artifactsList) {
    const filePath = getArtifactFilePath(art);
    const parts = filePath.split('/').filter(Boolean);
    let currentLevel = root.children;
    let accumulatedPath = '';

    parts.forEach((segment, index) => {
      accumulatedPath = accumulatedPath ? `${accumulatedPath}/${segment}` : segment;
      const isLast = index === parts.length - 1;

      if (isLast) {
        const extMatch = segment.match(/\.([a-z0-9]+)$/i);
        const ext = extMatch ? extMatch[1].toLowerCase() : 'txt';
        currentLevel.push({
          name: segment,
          type: 'file',
          path: accumulatedPath,
          ext,
          artifact: art
        });
      } else {
        let folderNode = currentLevel.find((n) => n.type === 'folder' && n.name === segment);
        if (!folderNode) {
          folderNode = {
            name: segment,
            type: 'folder',
            path: accumulatedPath,
            children: []
          };
          currentLevel.push(folderNode);
        }
        currentLevel = folderNode.children;
      }
    });
  }

  const sortNodes = (nodes) => {
    nodes.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    nodes.forEach((n) => {
      if (n.type === 'folder' && n.children) sortNodes(n.children);
    });
  };
  sortNodes(root.children);
  return root;
}

function getFileIconColor(ext) {
  switch (ext) {
    case 'tsx':
    case 'jsx':
    case 'ts':
      return '#38bdf8';
    case 'js':
      return '#facc15';
    case 'html':
      return '#fb923c';
    case 'css':
      return '#60a5fa';
    case 'svg':
      return '#4ade80';
    case 'json':
      return '#f59e0b';
    case 'py':
      return '#a78bfa';
    case 'sql':
    case 'csv':
      return '#34d399';
    case 'xml':
    case 'yml':
    case 'yaml':
      return '#f472b6';
    case 'sh':
    case 'java':
    case 'c':
    case 'cpp':
    case 'php':
      return '#fb7185';
    case 'md':
    case 'mmd':
      return '#60a5fa';
    default:
      return '#94a3b8';
  }
}

const COMMON_SHELL_COMMANDS = [
  'ls',
  'ls -la',
  'pwd',
  'cd',
  'cat',
  'mkdir',
  'touch',
  'node',
  'npm',
  'npx',
  'python3',
  'git',
  'grep',
  'find',
  'clear',
  'help'
];

const MOBILE_CODE_SNIPPETS = [
  { label: 'Tab', insert: '  ' },
  { label: '{', insert: '{}' },
  { label: '(', insert: '()' },
  { label: '[', insert: '[]' },
  { label: '<', insert: '<>' },
  { label: '/', insert: '/' },
  { label: '=', insert: ' = ' },
  { label: '=>', insert: ' => ' },
  { label: ';', insert: ';' },
  { label: '"', insert: '""' },
  { label: "'", insert: "''" }
];

function toCrLf(str) {
  return String(str || '').replace(/\r?\n/g, '\r\n');
}

/**
 * Artifacts Panel Component
 * - Preview tab: Live sandboxed iframe preview
 * - Code tab: Real CodeMirror 6 IDE (line numbers, syntax highlighting, auto-indent, bracket matching/closing, autocompletion, Light/OneDark theme, Unified Diff view, mobile coding bar)
 * - Terminal tab: Real Xterm.js (@xterm/xterm) connected to Option A Linux Server Sandbox
 */
export default function ArtifactsPanel({
  artifact,
  artifacts = [],
  projectName = 'zuhali-project',
  initialTab = null,
  onInitialTabConsumed,
  pendingTerminalCommand = '',
  onConsumePendingTerminalCommand,
  onSandboxFilesUpdated,
  onSelectArtifact,
  onClose
}) {
  const { t } = useLanguage();
  const { theme } = useTheme();
  const [activeTab, setActiveTab] = useState(() => initialTab || 'preview');
  const [refreshKey, setRefreshKey] = useState(0);
  const [isFileDrawerOpen, setIsFileDrawerOpen] = useState(false);
  const [collapsedFolders, setCollapsedFolders] = useState({});
  const [isDarkTheme, setIsDarkTheme] = useState(() => isDocumentDarkTheme());
  const drawerRef = useRef(null);
  const fileBtnRef = useRef(null);

  // CodeMirror 6 state & refs
  const [editedContents, setEditedContents] = useState({});
  const [baselineContents, setBaselineContents] = useState({});
  const lastSeenAiContentsRef = useRef({});
  const [showDiffView, setShowDiffView] = useState(false);
  const [wordWrap, setWordWrap] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);
  const [cursorStats, setCursorStats] = useState({ line: 1, col: 1 });
  const cmHostRef = useRef(null);
  const cmViewRef = useRef(null);
  const themeCompartmentRef = useRef(new Compartment());
  const wrapCompartmentRef = useRef(new Compartment());

  // Terminal state & refs
  const [termCwd, setTermCwd] = useState('');
  const [termCommand, setTermCommand] = useState('');
  const [termRunning, setTermRunning] = useState(false);
  const [termSyncing, setTermSyncing] = useState(false);
  const [sandboxFiles, setSandboxFiles] = useState([]);

  const xtermHostRef = useRef(null);
  const xtermInstanceRef = useRef(null);
  const fitAddonRef = useRef(null);
  const lineBufferRef = useRef('');
  const termHistoryRef = useRef([]);
  const historyCursorRef = useRef(-1);
  const termRunningRef = useRef(false);
  const termCwdRef = useRef('');
  const sandboxFilesRef = useRef([]);
  const lastSyncSigRef = useRef('');
  const termInputRef = useRef(null);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
      onInitialTabConsumed?.();
    }
  }, [initialTab, onInitialTabConsumed]);

  const type = (artifact?.type || 'text/html').toLowerCase().trim();
  const title = artifact?.title || artifact?.identifier || 'Artifact Preview';
  const rawAiContent = artifact?.content || '';

  const aiArtifacts = useMemo(() => {
    if (Array.isArray(artifacts) && artifacts.length > 0) return artifacts;
    return artifact ? [artifact] : [];
  }, [artifacts, artifact]);

  const activeFilePath = useMemo(() => getArtifactFilePath(artifact), [artifact]);
  const activeFileName = useMemo(() => {
    const parts = activeFilePath.split('/');
    return parts[parts.length - 1] || activeFilePath;
  }, [activeFilePath]);

  // Track baseline content per file & apply incoming AI edits automatically so Diff View shows red/green changes
  useEffect(() => {
    if (!aiArtifacts.length) return;
    const prevAiMap = lastSeenAiContentsRef.current;
    const updatedBaseline = {};
    const clearedEdits = [];

    for (const art of aiArtifacts) {
      const p = getArtifactFilePath(art);
      const c = typeof art?.content === 'string' ? art.content : '';
      if (!(p in prevAiMap)) {
        prevAiMap[p] = c;
        updatedBaseline[p] = c;
      } else if (prevAiMap[p] !== c) {
        // AI or Sandbox updated this file! Keep previous version as baseline for red/green Diff View
        updatedBaseline[p] = prevAiMap[p];
        prevAiMap[p] = c;
        clearedEdits.push({ path: p, newContent: c });
      }
    }

    if (Object.keys(updatedBaseline).length > 0) {
      setBaselineContents((prev) => ({ ...prev, ...updatedBaseline }));
    }

    if (clearedEdits.length > 0) {
      setEditedContents((prev) => {
        const next = { ...prev };
        for (const item of clearedEdits) {
          delete next[item.path];
        }
        return next;
      });
      const activeUpdate = clearedEdits.find((u) => u.path === activeFilePath);
      if (activeUpdate && cmViewRef.current) {
        const currentDoc = cmViewRef.current.state.doc.toString();
        if (currentDoc !== activeUpdate.newContent) {
          cmViewRef.current.dispatch({
            changes: { from: 0, to: currentDoc.length, insert: activeUpdate.newContent }
          });
        }
      }
    }
  }, [aiArtifacts, activeFilePath]);

  const content = useMemo(() => {
    if (activeFilePath in editedContents) {
      return editedContents[activeFilePath];
    }
    return rawAiContent;
  }, [activeFilePath, editedContents, rawAiContent]);

  const originalBaselineForActiveFile = useMemo(() => {
    return baselineContents[activeFilePath] ?? rawAiContent;
  }, [baselineContents, activeFilePath, rawAiContent]);

  const hasDiffChanges = content !== originalBaselineForActiveFile;

  // Sync light/dark theme state with ThemeContext and document root classes
  useEffect(() => {
    const updateDarkState = () => {
      const darkNow = isDocumentDarkTheme();
      setIsDarkTheme(darkNow);
      if (xtermInstanceRef.current) {
        xtermInstanceRef.current.options.theme = darkNow ? XTERM_DARK_THEME : XTERM_LIGHT_THEME;
      }
      if (cmViewRef.current) {
        cmViewRef.current.dispatch({
          effects: themeCompartmentRef.current.reconfigure(
            darkNow
              ? [oneDark, cmDarkLayoutTheme]
              : [syntaxHighlighting(defaultHighlightStyle, { fallback: true }), cmLightTheme]
          )
        });
      }
    };
    updateDarkState();

    if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
      const obs = new MutationObserver(updateDarkState);
      obs.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class', 'data-theme']
      });
      return () => obs.disconnect();
    }
  }, [theme]);

  useEffect(() => {
    termRunningRef.current = termRunning;
  }, [termRunning]);

  useEffect(() => {
    termCwdRef.current = termCwd;
  }, [termCwd]);

  useEffect(() => {
    sandboxFilesRef.current = sandboxFiles;
  }, [sandboxFiles]);

  useEffect(() => {
    if (!isFileDrawerOpen) return;
    const handleOutsideClick = (e) => {
      const target = e.target;
      if (drawerRef.current && drawerRef.current.contains(target)) return;
      if (fileBtnRef.current && fileBtnRef.current.contains(target)) return;
      setIsFileDrawerOpen(false);
    };
    document.addEventListener('pointerdown', handleOutsideClick);
    return () => document.removeEventListener('pointerdown', handleOutsideClick);
  }, [isFileDrawerOpen]);

  const fileTree = useMemo(() => buildFileTree(aiArtifacts), [aiArtifacts]);

  const safeDisplayProject = useMemo(() => {
    return (
      String(projectName || 'zuhali-project')
        .replace(/[^a-zA-Z0-9_-]/g, '-')
        .slice(0, 40) || 'zuhali-project'
    );
  }, [projectName]);

  const promptLocation = termCwd
    ? `~/${safeDisplayProject}/${termCwd}`
    : `~/${safeDisplayProject}`;

  // Mount & configure real CodeMirror 6 instance when Code tab is active
  useEffect(() => {
    if (activeTab !== 'code') return;
    const hostEl = cmHostRef.current;
    if (!hostEl) return;

    const initialDark = isDocumentDarkTheme();
    const langExt = getCodeMirrorLanguageExtension(activeFileName, type);
    const themeCompartment = themeCompartmentRef.current;
    const wrapCompartment = wrapCompartmentRef.current;

    const extensions = [
      lineNumbers(),
      highlightActiveLineGutter(),
      highlightSpecialChars(),
      history(),
      foldGutter(),
      drawSelection(),
      EditorState.allowMultipleSelections.of(true),
      indentOnInput(),
      bracketMatching(),
      closeBrackets(),
      autocompletion(),
      highlightActiveLine(),
      keymap.of([
        ...closeBracketsKeymap,
        ...defaultKeymap,
        ...historyKeymap,
        ...foldKeymap,
        ...completionKeymap,
        indentWithTab
      ]),
      langExt,
      themeCompartment.of(
        initialDark
          ? [oneDark, cmDarkLayoutTheme]
          : [syntaxHighlighting(defaultHighlightStyle, { fallback: true }), cmLightTheme]
      ),
      wrapCompartment.of(wordWrap ? EditorView.lineWrapping : []),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          const nextCode = update.state.doc.toString();
          setEditedContents((prev) => ({
            ...prev,
            [activeFilePath]: nextCode
          }));
        }
        if (update.selectionSet || update.docChanged) {
          const pos = update.state.selection.main.head;
          const lineObj = update.state.doc.lineAt(pos);
          setCursorStats({
            line: lineObj.number,
            col: pos - lineObj.from + 1
          });
        }
      })
    ];

    if (showDiffView) {
      extensions.push(
        unifiedMergeView({
          original: originalBaselineForActiveFile,
          highlightChanges: true,
          gutter: true,
          syntaxHighlightDeletions: true,
          mergeControls: true
        })
      );
    }

    const state = EditorState.create({
      doc: content,
      extensions
    });

    const view = new EditorView({
      state,
      parent: hostEl
    });

    cmViewRef.current = view;

    return () => {
      view.destroy();
      cmViewRef.current = null;
    };
    // Re-create CodeMirror view when file switches or Diff mode toggles
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, activeFilePath, activeFileName, type, showDiffView, originalBaselineForActiveFile]);

  // Dynamically toggle word wrap in CodeMirror without losing undo history
  useEffect(() => {
    if (!cmViewRef.current) return;
    cmViewRef.current.dispatch({
      effects: wrapCompartmentRef.current.reconfigure(wordWrap ? EditorView.lineWrapping : [])
    });
  }, [wordWrap]);

  const handleInsertSnippet = useCallback((snippetText) => {
    const view = cmViewRef.current;
    if (!view) return;
    const { from, to } = view.state.selection.main;
    const isPair =
      snippetText === '{}' ||
      snippetText === '()' ||
      snippetText === '[]' ||
      snippetText === '<>' ||
      snippetText === '""' ||
      snippetText === "''";
    const nextCursor = isPair ? from + 1 : from + snippetText.length;
    view.dispatch({
      changes: { from, to, insert: snippetText },
      selection: { anchor: nextCursor }
    });
    view.focus();
  }, []);

  const handleResetCurrentFile = useCallback(() => {
    const orig = originalBaselineForActiveFile;
    setEditedContents((prev) => {
      const next = { ...prev };
      delete next[activeFilePath];
      return next;
    });
    const view = cmViewRef.current;
    if (view) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: orig }
      });
    }
  }, [activeFilePath, originalBaselineForActiveFile]);

  const handleCopyCurrentCode = useCallback(async () => {
    try {
      await navigator.clipboard?.writeText(content);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {}
  }, [content]);

  const getAnsiPrompt = useCallback(
    (relCwd = termCwdRef.current) => {
      const loc = relCwd ? `~/${safeDisplayProject}/${relCwd}` : `~/${safeDisplayProject}`;
      return `\x1b[1;32mzuhali@sandbox\x1b[0m:\x1b[1;34m${loc}\x1b[0m$ `;
    },
    [safeDisplayProject]
  );

  const replaceCurrentXtermLine = useCallback(
    (nextLine) => {
      const term = xtermInstanceRef.current;
      lineBufferRef.current = nextLine;
      setTermCommand(nextLine);
      if (!term) return;
      term.write(`\r\x1b[2K${getAnsiPrompt()}${nextLine}`);
    },
    [getAnsiPrompt]
  );

  const syncWorkspaceFiles = useCallback(
    async ({ announce = false } = {}) => {
      const filesPayload = aiArtifacts.map((art) => {
        const p = getArtifactFilePath(art);
        const latestContent =
          p in editedContents
            ? editedContents[p]
            : typeof art?.content === 'string'
              ? art.content
              : '';
        return {
          path: p,
          content: latestContent
        };
      });

      setTermSyncing(true);
      try {
        const res = await fetch(`${API_BASE}/terminal/sync`, {
          method: 'POST',
          headers: getTerminalRequestHeaders(),
          body: JSON.stringify({
            project_name: safeDisplayProject,
            files: filesPayload
          })
        });
        const data = await res.json().catch(() => ({}));
        const term = xtermInstanceRef.current;

        if (res.ok) {
          const fileList = Array.isArray(data.files) ? data.files : [];
          setSandboxFiles(fileList);
          sandboxFilesRef.current = fileList;
          if (announce && term) {
            term.write(
              `\r\x1b[2K\x1b[36m✓ ${t('terminalSyncedNote')} (${data.synced_count ?? filesPayload.length})\x1b[0m\r\n${getAnsiPrompt()}${lineBufferRef.current}`
            );
          }
        } else if (announce && term) {
          term.write(
            `\r\x1b[2K\x1b[31m✗ ${data.detail || 'Sync failed.'}\x1b[0m\r\n${getAnsiPrompt()}${lineBufferRef.current}`
          );
        }
      } catch (err) {
        const term = xtermInstanceRef.current;
        if (announce && term) {
          term.write(
            `\r\x1b[2K\x1b[31m✗ ${err?.message || 'Network error during file sync.'}\x1b[0m\r\n${getAnsiPrompt()}${lineBufferRef.current}`
          );
        }
      } finally {
        setTermSyncing(false);
      }
    },
    [aiArtifacts, editedContents, safeDisplayProject, t, getAnsiPrompt]
  );

  const runTerminalCommand = useCallback(
    async (explicitCommand, { fromXterm = false } = {}) => {
      const raw = typeof explicitCommand === 'string' ? explicitCommand : lineBufferRef.current || termCommand;
      const cmd = raw.trim();
      const term = xtermInstanceRef.current;

      if (!cmd) {
        if (term && fromXterm) {
          term.write(`\r\n${getAnsiPrompt()}`);
        }
        lineBufferRef.current = '';
        setTermCommand('');
        return;
      }

      if (termRunningRef.current) return;

      if (term && !fromXterm) {
        term.write(`\r\x1b[2K${getAnsiPrompt()}${cmd}\r\n`);
      } else if (term && fromXterm) {
        term.write('\r\n');
      }

      lineBufferRef.current = '';
      setTermCommand('');

      const prevHist = termHistoryRef.current;
      if (prevHist[prevHist.length - 1] !== cmd) {
        termHistoryRef.current = [...prevHist.slice(-49), cmd];
      }
      historyCursorRef.current = -1;

      if (cmd === 'clear' || cmd === 'cls') {
        if (term) {
          term.clear();
          term.write(getAnsiPrompt());
        }
        return;
      }

      setTermRunning(true);
      termRunningRef.current = true;

      try {
        const res = await fetch(`${API_BASE}/terminal/exec`, {
          method: 'POST',
          headers: getTerminalRequestHeaders(),
          body: JSON.stringify({
            project_name: safeDisplayProject,
            command: cmd,
            cwd: termCwdRef.current
          })
        });
        const data = await res.json().catch(() => ({}));

        let nextRelCwd = termCwdRef.current;
        if (typeof data.cwd === 'string') {
          nextRelCwd = data.cwd;
          termCwdRef.current = data.cwd;
          setTermCwd(data.cwd);
        }
        if (Array.isArray(data.files)) {
          sandboxFilesRef.current = data.files;
          setSandboxFiles(data.files);
        }
        if (Array.isArray(data.sandboxFilesData) && onSandboxFilesUpdated) {
          onSandboxFilesUpdated(data.sandboxFilesData);
        }

        if (!res.ok) {
          if (term) {
            term.writeln(`\x1b[1;31m${toCrLf(data.detail || `HTTP ${res.status}`)}\x1b[0m`);
          }
        } else if (data.clear) {
          if (term) {
            term.clear();
          }
        } else if (term) {
          if (data.stdout) {
            term.writeln(toCrLf(data.stdout));
          }
          if (data.stderr) {
            term.writeln(`\x1b[1;31m${toCrLf(data.stderr)}\x1b[0m`);
          }
          if (typeof data.exitCode === 'number' && data.exitCode !== 0 && !data.stderr) {
            term.writeln(`\x1b[33m[exit code ${data.exitCode}]\x1b[0m`);
          }
        }

        if (term) {
          term.write(getAnsiPrompt(nextRelCwd));
        }
      } catch (err) {
        if (term) {
          term.writeln(`\x1b[1;31m${toCrLf(err?.message || 'Failed to execute command.')}\x1b[0m`);
          term.write(getAnsiPrompt());
        }
      } finally {
        setTermRunning(false);
        termRunningRef.current = false;
      }
    },
    [termCommand, safeDisplayProject, getAnsiPrompt, onSandboxFilesUpdated]
  );

  const handleAutocomplete = useCallback(() => {
    const val = lineBufferRef.current || termCommand;
    const lastSpaceIdx = val.lastIndexOf(' ');
    const isFirstToken = lastSpaceIdx === -1;
    const prefix = isFirstToken ? val : val.slice(lastSpaceIdx + 1);
    const before = isFirstToken ? '' : val.slice(0, lastSpaceIdx + 1);

    const artifactPaths = aiArtifacts.map((a) => getArtifactFilePath(a));
    const candidates = isFirstToken
      ? [...COMMON_SHELL_COMMANDS, ...sandboxFilesRef.current, ...artifactPaths]
      : [...new Set([...sandboxFilesRef.current, ...artifactPaths])];

    const matches = [...new Set(candidates)].filter((c) =>
      c.toLowerCase().startsWith(prefix.toLowerCase())
    );

    if (matches.length === 1) {
      replaceCurrentXtermLine(`${before}${matches[0]}`);
    } else if (matches.length > 1) {
      const term = xtermInstanceRef.current;
      if (term) {
        term.write(
          `\r\n\x1b[36m${matches.slice(0, 20).join('   ')}\x1b[0m\r\n${getAnsiPrompt()}${val}`
        );
      }
    }
  }, [termCommand, aiArtifacts, replaceCurrentXtermLine, getAnsiPrompt]);

  const handleHistoryStep = useCallback(
    (direction) => {
      const hist = termHistoryRef.current;
      if (hist.length === 0) return;
      const cur = historyCursorRef.current;

      if (direction === 'up') {
        const nextIdx = cur === -1 ? hist.length - 1 : Math.max(0, cur - 1);
        historyCursorRef.current = nextIdx;
        replaceCurrentXtermLine(hist[nextIdx] || '');
      } else {
        if (cur === -1) return;
        const nextIdx = cur + 1;
        if (nextIdx >= hist.length) {
          historyCursorRef.current = -1;
          replaceCurrentXtermLine('');
        } else {
          historyCursorRef.current = nextIdx;
          replaceCurrentXtermLine(hist[nextIdx] || '');
        }
      }
    },
    [replaceCurrentXtermLine]
  );

  const clearXtermScreen = useCallback(() => {
    const term = xtermInstanceRef.current;
    lineBufferRef.current = '';
    setTermCommand('');
    if (term) {
      term.clear();
      term.write(`\r\x1b[2K${getAnsiPrompt()}`);
    }
  }, [getAnsiPrompt]);

  const xtermHandlersRef = useRef({
    runTerminalCommand,
    handleAutocomplete,
    handleHistoryStep,
    getAnsiPrompt,
    replaceCurrentXtermLine
  });
  useEffect(() => {
    xtermHandlersRef.current = {
      runTerminalCommand,
      handleAutocomplete,
      handleHistoryStep,
      getAnsiPrompt,
      replaceCurrentXtermLine
    };
  }, [runTerminalCommand, handleAutocomplete, handleHistoryStep, getAnsiPrompt, replaceCurrentXtermLine]);

  // Mount & configure real Xterm.js instance when Terminal tab is active
  useEffect(() => {
    if (activeTab !== 'terminal') return;
    const hostEl = xtermHostRef.current;
    if (!hostEl) return;

    const initialDark = isDocumentDarkTheme();
    const term = new XTerm({
      cursorBlink: true,
      cursorStyle: 'bar',
      fontFamily:
        "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
      fontSize: 13,
      lineHeight: 1.4,
      scrollback: 2500,
      convertEol: true,
      allowProposedApi: true,
      theme: initialDark ? XTERM_DARK_THEME : XTERM_LIGHT_THEME
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(hostEl);

    xtermInstanceRef.current = term;
    fitAddonRef.current = fitAddon;

    const safeFit = () => {
      try {
        fitAddon.fit();
      } catch {}
    };
    safeFit();
    const fitTimer = setTimeout(safeFit, 80);

    term.writeln(`\x1b[1;32m● Zuhali Xterm.js Terminal\x1b[0m · \x1b[1;34mLinux Sandbox\x1b[0m`);
    term.writeln(`\x1b[90m${t('terminalHint')}\x1b[0m`);
    term.write(xtermHandlersRef.current.getAnsiPrompt());

    const dataDisposable = term.onData((data) => {
      if (termRunningRef.current) {
        if (data === '\x03') {
          term.write('^C\r\n');
        }
        return;
      }

      if (data === '\r') {
        xtermHandlersRef.current.runTerminalCommand(lineBufferRef.current, { fromXterm: true });
      } else if (data === '\x7f' || data === '\b') {
        if (lineBufferRef.current.length > 0) {
          lineBufferRef.current = lineBufferRef.current.slice(0, -1);
          setTermCommand(lineBufferRef.current);
          term.write('\b \b');
        }
      } else if (data === '\x03') {
        lineBufferRef.current = '';
        setTermCommand('');
        term.write(`^C\r\n${xtermHandlersRef.current.getAnsiPrompt()}`);
      } else if (data === '\x0c') {
        term.clear();
        term.write(`\r\x1b[2K${xtermHandlersRef.current.getAnsiPrompt()}${lineBufferRef.current}`);
      } else if (data === '\t') {
        xtermHandlersRef.current.handleAutocomplete();
      } else if (data === '\x1b[A') {
        xtermHandlersRef.current.handleHistoryStep('up');
      } else if (data === '\x1b[B') {
        xtermHandlersRef.current.handleHistoryStep('down');
      } else if (data >= String.fromCharCode(0x20) && data !== '\x7f' && !data.startsWith('\x1b')) {
        const cleanChunk = data.replace(/[\r\n]+/g, '');
        lineBufferRef.current += cleanChunk;
        setTermCommand(lineBufferRef.current);
        term.write(cleanChunk);
      }
    });

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        safeFit();
      });
      resizeObserver.observe(hostEl);
    }
    window.addEventListener('resize', safeFit);

    return () => {
      clearTimeout(fitTimer);
      window.removeEventListener('resize', safeFit);
      if (resizeObserver) resizeObserver.disconnect();
      dataDisposable.dispose();
      term.dispose();
      xtermInstanceRef.current = null;
      fitAddonRef.current = null;
    };
  }, [activeTab, t]);

  // Auto-sync files (including user's CodeMirror edits!) whenever Terminal opens
  useEffect(() => {
    if (activeTab !== 'terminal') return;
    const sig = aiArtifacts
      .map((a) => {
        const p = getArtifactFilePath(a);
        const c = p in editedContents ? editedContents[p] : a?.content || '';
        return `${p}:${c.length}`;
      })
      .join('|');
    if (lastSyncSigRef.current !== `${safeDisplayProject}::${sig}`) {
      lastSyncSigRef.current = `${safeDisplayProject}::${sig}`;
      syncWorkspaceFiles({ announce: true }).then(() => {
        if (pendingTerminalCommand && pendingTerminalCommand.trim()) {
          const cmd = pendingTerminalCommand.trim();
          onConsumePendingTerminalCommand?.();
          setTimeout(() => {
            xtermHandlersRef.current.runTerminalCommand(cmd, { fromXterm: false });
          }, 120);
        }
      });
    } else if (pendingTerminalCommand && pendingTerminalCommand.trim()) {
      const cmd = pendingTerminalCommand.trim();
      onConsumePendingTerminalCommand?.();
      setTimeout(() => {
        xtermHandlersRef.current.runTerminalCommand(cmd, { fromXterm: false });
      }, 120);
    }
  }, [
    activeTab,
    aiArtifacts,
    editedContents,
    safeDisplayProject,
    syncWorkspaceFiles,
    pendingTerminalCommand,
    onConsumePendingTerminalCommand
  ]);

  const handleMobileInputKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runTerminalCommand(termCommand, { fromXterm: false });
    } else if (e.key === 'Tab') {
      e.preventDefault();
      handleAutocomplete();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      handleHistoryStep('up');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      handleHistoryStep('down');
    }
  };

  const toggleFolder = (folderPath) => {
    setCollapsedFolders((prev) => ({
      ...prev,
      [folderPath]: !prev[folderPath]
    }));
  };

  // Listen for inter-file navigation events from the Preview iframe (e.g. Landing Page -> Login Page)
  useEffect(() => {
    const handleMessage = (e) => {
      const data = e?.data;
      if (!data || data.type !== 'ZUHALI_SWITCH_ARTIFACT') return;
      const targetStr = String(data.target || '').toLowerCase().trim();
      if (!targetStr) return;

      const matched = aiArtifacts.find((art) => {
        if (art.id === artifact?.id) return false;
        const p = getArtifactFilePath(art).toLowerCase();
        const id = String(art.identifier || '').toLowerCase();
        const tStr = String(art.title || '').toLowerCase();
        return (
          p === targetStr ||
          p.endsWith('/' + targetStr) ||
          id === targetStr.replace(/\.html?$/, '') ||
          p.includes(targetStr) ||
          tStr.includes(targetStr)
        );
      });
      if (matched && onSelectArtifact) {
        onSelectArtifact(matched);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [aiArtifacts, artifact?.id, onSelectArtifact]);

  // Compile Preview Document (uses live edited CodeMirror content + multi-file CSS/JS injection + inter-file navigation bridge!)
  const previewDocument = useMemo(() => {
    if (!artifact) return '';
    if (type.includes('svg')) {
      const cleanSvg = content.replace(/^\uFEFF?\s*<\?xml\b[^?]*\?>\s*/i, '');
      return `<!DOCTYPE html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><style>html,body{margin:0;padding:24px;height:100%;display:flex;align-items:center;justify-content:center;background:#090d16;box-sizing:border-box}svg{display:block;max-width:100%;max-height:100%;filter:drop-shadow(0 4px 20px rgba(0,0,0,0.5))}</style></head><body>${cleanSvg}</body></html>`;
    }

    // Collect sibling CSS and JS files from the project so multi-file apps work in Preview
    const siblingCss = [];
    const siblingJs = [];
    for (const art of aiArtifacts) {
      const p = getArtifactFilePath(art);
      if (p === activeFilePath) continue;
      const fileContent = p in editedContents ? editedContents[p] : art?.content || '';
      if (p.endsWith('.css')) {
        siblingCss.push(`/* ${p} */\n${fileContent}`);
      } else if (p.endsWith('.js') && !p.endsWith('.config.js')) {
        siblingJs.push(`// ${p}\n${fileContent}`);
      }
    }
    const navBridgeScript = `<script>
(function(){
  document.addEventListener('click', function(e){
    var a = e.target && e.target.closest ? e.target.closest('a, button') : null;
    if (!a) return;
    var href = (a.getAttribute('href') || '').trim();
    if (href && !href.startsWith('http') && !href.startsWith('mailto:') && !href.startsWith('tel:')) {
      var clean = href.replace(/^[.#\\/]+/, '');
      if (clean) {
        e.preventDefault();
        window.parent.postMessage({ type: 'ZUHALI_SWITCH_ARTIFACT', target: clean }, '*');
        return;
      }
    }
    var txt = (a.textContent || '').trim().toLowerCase();
    if (href === '#' || href === '' || a.tagName === 'BUTTON') {
      if (txt === 'login' || txt === 'sign in' || txt === 'लॉगिन' || txt === 'लॉगिन करें') {
        if (!document.querySelector('input[type="password"]')) {
          window.parent.postMessage({ type: 'ZUHALI_SWITCH_ARTIFACT', target: 'login' }, '*');
        }
      }
    }
  }, true);
})();
</script>`;
    const extraCssTag = siblingCss.length ? `<style>\n${siblingCss.join('\n')}\n</style>` : '';
    const extraJsTag = (siblingJs.length ? `<script>\n${siblingJs.join('\n')}\n</script>` : '') + navBridgeScript;

    if (type === 'text/html' || type.includes('html') || activeFileName.endsWith('.html')) {
      if (content.includes('<html') || content.includes('<!DOCTYPE') || content.includes('<body')) {
        let htmlDoc = content;
        if (extraCssTag) {
          htmlDoc = htmlDoc.includes('</head>')
            ? htmlDoc.replace('</head>', `${extraCssTag}\n</head>`)
            : `${extraCssTag}\n${htmlDoc}`;
        }
        if (extraJsTag) {
          htmlDoc = htmlDoc.includes('</body>')
            ? htmlDoc.replace('</body>', `${extraJsTag}\n</body>`)
            : `${htmlDoc}\n${extraJsTag}`;
        }
        return htmlDoc;
      }
      return `<!DOCTYPE html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/tailwindcss/2.2.19/tailwind.min.css"/><style>body{margin:0;padding:16px;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;color:#1e293b;background:#f8fafc;}</style>${extraCssTag}</head><body>${content}${extraJsTag}</body></html>`;
    }

    if (type.includes('react') || activeFileName.endsWith('.jsx') || activeFileName.endsWith('.tsx')) {
      return `<!DOCTYPE html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/tailwindcss/2.2.19/tailwind.min.css"/><script src="https://cdnjs.cloudflare.com/ajax/libs/react/18.2.0/umd/react.production.min.js"></script><script src="https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.2.0/umd/react-dom.production.min.js"></script><script src="https://cdnjs.cloudflare.com/ajax/libs/babel-standalone/7.23.5/babel.min.js"></script><style>body{margin:0;padding:16px;font-family:-apple-system,BlinkMacSystemFont,sans-serif;background:#ffffff;color:#0f172a}</style>${extraCssTag}</head><body><div id="root"></div><script type="text/babel">try {
  ${content.replace(/import\s+.*?from\s+['"].*?['"];?/g, '').replace(/export\s+default\s+function\s+([A-Za-z0-9_]+)/, 'function $1')}
  const ComponentToRender = typeof App !== 'undefined' ? App : (typeof Counter !== 'undefined' ? Counter : null);
  if (ComponentToRender) {
    ReactDOM.createRoot(document.getElementById('root')).render(<ComponentToRender />);
  } else {
    document.getElementById('root').innerHTML = '<div style="padding:16px;color:#64748b;">React component rendered successfully.</div>';
  }
} catch (err) {
  document.getElementById('root').innerHTML = '<div style="color:#ef4444;padding:16px;font-family:monospace;background:#fef2f2;border-radius:8px;">Render Error: ' + err.message + '</div>';
}</script></body></html>`;
    }

    if (type.includes('mermaid')) {
      return `<!DOCTYPE html><html><head><meta charset="utf-8"/><script src="https://cdnjs.cloudflare.com/ajax/libs/mermaid/10.9.0/mermaid.min.js"></script><style>body{margin:0;padding:24px;display:flex;align-items:center;justify-content:center;background:#ffffff;height:100vh;box-sizing:border-box}.mermaid{width:100%;display:flex;justify-content:center}</style></head><body><div class="mermaid">${content}</div><script>mermaid.initialize({ startOnLoad: true, theme: 'neutral' });</script></body></html>`;
    }

    return `<!DOCTYPE html><html><head><meta charset="utf-8"/><style>body{margin:0;padding:20px;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;line-height:1.6;color:#334155;background:#ffffff}pre{white-space:pre-wrap;word-break:break-word;}</style></head><body><pre>${content.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre></body></html>`;
  }, [artifact, type, content, activeFileName, activeFilePath, aiArtifacts, editedContents]);

  const renderTreeNodes = (nodes) => {
    return nodes.map((node, idx) => {
      const isLast = idx === nodes.length - 1;
      if (node.type === 'folder') {
        const isCollapsed = !!collapsedFolders[node.path];
        return (
          <div key={`folder:${node.path}`} className={`zft-branch ${isLast ? 'is-last' : ''}`}>
            <button
              type="button"
              onClick={() => toggleFolder(node.path)}
              className="zft-row zft-folder-row"
            >
              <span className="zft-connector" aria-hidden="true" />
              <span className="zft-chevron">
                {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
              </span>
              <span className="zft-folder-icon">
                {isCollapsed ? <Folder size={15} /> : <FolderOpen size={15} />}
              </span>
              <span className="zft-label">{node.name}</span>
            </button>
            {!isCollapsed && node.children?.length > 0 && (
              <div className="zft-children">{renderTreeNodes(node.children)}</div>
            )}
          </div>
        );
      }

      const isSelected =
        node.artifact?.id === artifact?.id ||
        node.path === activeFilePath;
      const iconColor = getFileIconColor(node.ext);
      const isTextDoc = node.ext === 'md' || node.ext === 'txt';

      return (
        <div key={`file:${node.path}:${idx}`} className={`zft-branch ${isLast ? 'is-last' : ''}`}>
          <button
            type="button"
            onClick={() => {
              onSelectArtifact?.(node.artifact);
              setActiveTab('code');
              setIsFileDrawerOpen(false);
            }}
            className={`zft-row zft-file-row ${isSelected ? 'is-selected' : ''}`}
          >
            <span className="zft-connector" aria-hidden="true" />
            <span className="zft-file-icon" style={{ color: iconColor }}>
              {isTextDoc ? <FileText size={14} /> : <FileCode2 size={14} />}
            </span>
            <span className="zft-label">{node.name}</span>
          </button>
        </div>
      );
    });
  };

  if (!artifact) return null;

  return (
    <aside
      id="artifact-viewer"
      role="region"
      aria-label={title}
      className="librechat-artifacts-panel"
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '520px',
        maxWidth: '50%',
        minWidth: '380px',
        height: '100%',
        position: 'relative',
        zIndex: 20,
        boxShadow: '-4px 0 24px rgba(0,0,0,0.06)',
        boxSizing: 'border-box',
        flexShrink: 0,
        transition: 'width 0.2s ease, max-width 0.2s ease'
      }}
    >
      {/* Artifact Header */}
      <div className="artifacts-panel-header">
        {/* Left: Back to Chat Icon */}
        <div className="artifacts-header-left">
          <button
            type="button"
            onClick={onClose}
            title={t('back') || 'Back to Chat'}
            aria-label={t('back') || 'Back to Chat'}
            className="artifacts-back-btn"
          >
            <ArrowLeft size={18} strokeWidth={2.1} />
          </button>
        </div>

        {/* Center: Refresh Action */}
        <div className="artifacts-header-center">
          {activeTab === 'preview' && (
            <button
              type="button"
              onClick={() => setRefreshKey((k) => k + 1)}
              title="Refresh Preview"
              className="artifacts-icon-btn"
            >
              <RefreshCw size={14} />
            </button>
          )}
        </div>

        {/* Right: Terminal Button (just left of Code button) + Code/Preview Toggle + File Button */}
        <div className="artifacts-header-right">
          <button
            type="button"
            onClick={() => {
              setIsFileDrawerOpen(false);
              setActiveTab((prev) => (prev === 'terminal' ? 'preview' : 'terminal'));
            }}
            title={t('terminalTitle')}
            aria-pressed={activeTab === 'terminal'}
            className={`artifacts-terminal-btn ${activeTab === 'terminal' ? 'is-active' : ''}`}
          >
            <TerminalIcon size={14} />
            <span>{t('terminal')}</span>
          </button>

          {activeTab === 'terminal' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setIsFileDrawerOpen(false);
                  setActiveTab('code');
                }}
                title={t('codeLabel')}
                className="artifacts-mode-toggle-btn"
              >
                <Code2 size={14} />
                <span>{t('codeLabel')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsFileDrawerOpen(false);
                  setActiveTab('preview');
                }}
                title={t('previewLabel')}
                className="artifacts-mode-toggle-btn"
              >
                <Eye size={14} />
                <span>{t('previewLabel')}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setIsFileDrawerOpen(false);
                setActiveTab((prev) => (prev === 'preview' ? 'code' : 'preview'));
              }}
              title={activeTab === 'preview' ? t('codeLabel') : t('previewLabel')}
              className="artifacts-mode-toggle-btn"
            >
              {activeTab === 'preview' ? (
                <>
                  <Code2 size={14} />
                  <span>{t('codeLabel')}</span>
                </>
              ) : (
                <>
                  <Eye size={14} />
                  <span>{t('previewLabel')}</span>
                </>
              )}
            </button>
          )}

          {activeTab === 'code' && (
            <button
              ref={fileBtnRef}
              type="button"
              onClick={() => setIsFileDrawerOpen((v) => !v)}
              title="ZUHALI PROJECT Files"
              aria-expanded={isFileDrawerOpen}
              className={`artifacts-file-btn ${isFileDrawerOpen ? 'is-open' : ''}`}
            >
              <FolderOpen size={13} className="artifacts-file-btn-folder" />
              <span className="artifacts-file-btn-name">File</span>
              <ChevronDown size={12} className="artifacts-file-btn-chevron" />
            </button>
          )}
        </div>
      </div>

      {/* Content Area + Right-Side Project File Tree Sidebar */}
      <div style={{ flex: 1, minHeight: 0, position: 'relative', overflow: 'hidden' }}>
        {activeTab === 'preview' ? (
          <iframe
            key={refreshKey}
            title={title}
            srcDoc={previewDocument}
            sandbox="allow-scripts"
            style={{
              width: '100%',
              height: '100%',
              border: 'none',
              background: '#ffffff',
              display: 'block'
            }}
          />
        ) : activeTab === 'terminal' ? (
          <div className={`artifact-terminal-shell ${isDarkTheme ? 'is-dark' : 'is-light'}`}>
            {/* Terminal Top Sub-Bar */}
            <div className="terminal-subbar">
              <div className="terminal-subbar-left">
                <span className="terminal-dot-live" aria-hidden="true" />
                <span className="terminal-subbar-user">Xterm.js · zuhali@sandbox</span>
                <span className="terminal-subbar-sep">:</span>
                <span className="terminal-subbar-cwd" title={promptLocation}>
                  {promptLocation}
                </span>
              </div>
              <div className="terminal-subbar-actions">
                <button
                  type="button"
                  className="terminal-subbar-btn"
                  onClick={() => syncWorkspaceFiles({ announce: true })}
                  disabled={termSyncing}
                  title={t('terminalSync')}
                >
                  <RotateCw size={12} className={termSyncing ? 'spin' : ''} />
                  <span>{termSyncing ? t('terminalRunning') : t('terminalSync')}</span>
                </button>
                <button
                  type="button"
                  className="terminal-subbar-btn"
                  onClick={clearXtermScreen}
                  title={t('terminalClear')}
                >
                  <Trash2 size={12} />
                  <span>{t('terminalClear')}</span>
                </button>
              </div>
            </div>

            {/* Real Xterm.js Viewport Host */}
            <div
              ref={xtermHostRef}
              className="xterm-viewport-host"
              onClick={() => xtermInstanceRef.current?.focus()}
            />

            {/* Mobile Quick Keys Bar */}
            <div className="terminal-quickkeys">
              <button
                type="button"
                className="terminal-qkey-btn"
                onClick={handleAutocomplete}
                title="Tab Autocomplete"
              >
                Tab
              </button>
              <button
                type="button"
                className="terminal-qkey-btn"
                onClick={() => runTerminalCommand('ls -la')}
              >
                ls -la
              </button>
              <button
                type="button"
                className="terminal-qkey-btn"
                onClick={() => runTerminalCommand('pwd')}
              >
                pwd
              </button>
              <button
                type="button"
                className="terminal-qkey-btn"
                onClick={() => runTerminalCommand('node -v')}
              >
                node -v
              </button>
              <button
                type="button"
                className="terminal-qkey-btn"
                onClick={() => runTerminalCommand('python3 -V')}
              >
                python3 -V
              </button>
              <button
                type="button"
                className="terminal-qkey-btn"
                onClick={() => handleHistoryStep('up')}
                aria-label="Previous Command"
              >
                ↑
              </button>
              <button
                type="button"
                className="terminal-qkey-btn"
                onClick={() => handleHistoryStep('down')}
                aria-label="Next Command"
              >
                ↓
              </button>
              <button
                type="button"
                className="terminal-qkey-btn"
                onClick={clearXtermScreen}
              >
                clear
              </button>
            </div>

            {/* Mobile / Touch Command Input Helper Row */}
            <form
              className="terminal-input-row"
              onSubmit={(e) => {
                e.preventDefault();
                runTerminalCommand(termCommand, { fromXterm: false });
              }}
            >
              <span className="terminal-input-prompt">$</span>
              <input
                ref={termInputRef}
                type="text"
                value={termCommand}
                onChange={(e) => replaceCurrentXtermLine(e.target.value)}
                onKeyDown={handleMobileInputKeyDown}
                placeholder={t('terminalPlaceholder')}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                disabled={termRunning}
                className="terminal-cmd-input"
              />
              <button
                type="submit"
                disabled={termRunning || !termCommand.trim()}
                className="terminal-run-btn"
                title={t('terminalRun')}
              >
                <CornerDownLeft size={13} />
                <span>{t('terminalRun')}</span>
              </button>
            </form>
          </div>
        ) : (
          <div className={`codemirror-ide-shell ${isDarkTheme ? 'is-dark' : 'is-light'}`}>
            {/* CodeMirror Top Toolbar */}
            <div className="codemirror-subbar">
              <div className="codemirror-subbar-left">
                <FileCode2 size={14} className="codemirror-file-icon" />
                <span className="codemirror-filename" title={activeFilePath}>
                  {activeFileName}
                </span>
                <span className="codemirror-cursor-pill">
                  Ln {cursorStats.line}, Col {cursorStats.col}
                </span>
                {hasDiffChanges && (
                  <span className="codemirror-modified-badge">{t('cmModified')}</span>
                )}
              </div>

              <div className="codemirror-subbar-actions">
                <button
                  type="button"
                  onClick={() => setShowDiffView((v) => !v)}
                  className={`codemirror-tool-btn ${showDiffView ? 'is-active' : ''}`}
                  title={t('cmDiff')}
                >
                  <GitCompare size={13} />
                  <span>{t('cmDiff')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWordWrap((w) => !w)}
                  className={`codemirror-tool-btn ${wordWrap ? 'is-active' : ''}`}
                  title={t('cmWrap')}
                >
                  <WrapText size={13} />
                </button>
                <button
                  type="button"
                  onClick={handleCopyCurrentCode}
                  className="codemirror-tool-btn"
                  title={t('cmCopy')}
                >
                  {copiedCode ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedCode ? t('cmCopied') : t('cmCopy')}</span>
                </button>
                {hasDiffChanges && (
                  <button
                    type="button"
                    onClick={handleResetCurrentFile}
                    className="codemirror-tool-btn"
                    title={t('cmReset')}
                  >
                    <RotateCcw size={13} />
                  </button>
                )}
              </div>
            </div>

            {/* Real CodeMirror 6 Editor Viewport */}
            <div ref={cmHostRef} className="codemirror-editor-host" />

            {/* Mobile Smart Coding Bar */}
            <div className="codemirror-mobile-bar">
              <button
                type="button"
                className="codemirror-qkey-btn"
                onClick={() => {
                  if (cmViewRef.current) {
                    undo(cmViewRef.current);
                    cmViewRef.current.focus();
                  }
                }}
                title="Undo"
              >
                <Undo2 size={12} />
              </button>
              <button
                type="button"
                className="codemirror-qkey-btn"
                onClick={() => {
                  if (cmViewRef.current) {
                    redo(cmViewRef.current);
                    cmViewRef.current.focus();
                  }
                }}
                title="Redo"
              >
                <Redo2 size={12} />
              </button>
              {MOBILE_CODE_SNIPPETS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  className="codemirror-qkey-btn"
                  onClick={() => handleInsertSnippet(s.insert)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'code' && isFileDrawerOpen && (
          <>
            <div
              className="artifacts-file-drawer-backdrop"
              onClick={() => setIsFileDrawerOpen(false)}
              aria-hidden="true"
            />
            <nav
              ref={drawerRef}
              aria-label="ZUHALI PROJECT Files"
              className="artifacts-file-drawer"
            >
              <div className="zft-root-header" style={{ justifyContent: 'space-between' }}>
                <div className="zft-root-title">
                  <Folder size={16} className="zft-root-folder-icon" />
                  <span>{fileTree.name}</span>
                </div>
                {aiArtifacts.length > 0 && (
                  <button
                    type="button"
                    title="Download ZUHALI PROJECT as ZIP"
                    onClick={async () => {
                      try {
                        const zip = new JSZip();
                        for (const art of aiArtifacts) {
                          const p = getArtifactFilePath(art);
                          const c = p in editedContents ? editedContents[p] : art?.content || '';
                          zip.file(p, c);
                        }
                        const blob = await zip.generateAsync({ type: 'blob' });
                        triggerBlobDownload(blob, 'zuhali-project.zip');
                      } catch {}
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      background: 'transparent',
                      border: '1px solid var(--border-color, rgba(148,163,184,0.22))',
                      color: 'inherit',
                      borderRadius: '6px',
                      padding: '3px 7px',
                      fontSize: '11px',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    <Download size={12} />
                    <span>ZIP</span>
                  </button>
                )}
              </div>

              <div className="zft-tree-body">
                {fileTree.children.length > 0 ? (
                  renderTreeNodes(fileTree.children)
                ) : (
                  <div className="zft-empty">No AI files generated yet</div>
                )}
              </div>
            </nav>
          </>
        )}
      </div>
    </aside>
  );
}
