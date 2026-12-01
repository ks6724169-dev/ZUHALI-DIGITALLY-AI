import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  PanelLeft, MoreHorizontal, MoreVertical, Copy, Pencil, Share2, Pin,
  Archive, FolderPlus, Download, Flag, Trash2, GitBranch, Volume2,
  ThumbsUp, ThumbsDown, RefreshCw, Folder, FolderKanban, Camera, Mic,
  X, Check, Square, Box, Layers, Sparkles, Maximize2, Minimize2, Plus,
  FileText, Printer, Send, Mail, MessageCircle, ExternalLink, Loader2, CheckCircle2, AlertCircle,
  Images, Video, Search, ArrowLeft, ChevronUp, ChevronDown
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useChat } from '../../context/ChatContext';
import { useLanguage } from '../../context/LanguageContext';
import FormattedMessage from './FormattedMessage';
const ArtifactsPanel = React.lazy(() => import('./ArtifactsPanel'));
import NewChatIcon from '../common/NewChatIcon';
import SendIcon from '../common/SendIcon';
import { extractReadableTextFromFile } from '../../utils/fileGenerator';
import { getLibraryProjects, saveLibraryProjects } from '../../services/libraryService';
import {
  initWorkspaceAuth,
  signInWithGoogleWorkspace,
  getWorkspaceAccessToken,
  getCurrentWorkspaceUser,
  signOutGoogleWorkspace,
  createGoogleDocFromResponse,
  createGmailDraftFromResponse,
} from '../../services/googleWorkspace';

export default function ChatWorkspace({
  onToggleSidebar
}) {
  const { user } = useAuth();
  const { t, langCode } = useLanguage();
  const userKey = user?.email ? user.email.toLowerCase().replace(/[^a-z0-9]/g, '_') : 'guest';

  const {
    currentConv,
    currentMessages,
    isGenerating,
    speakingMessageId,
    startNewChat,
    setConversationProject,
    togglePinChat,
    toggleArchiveChat,
    deleteChat,
    sendMessage,
    branchFrom,
    regenerate,
    speakResponse,
    toggleSpeakResponse,
    setActiveFeedbackModal,
    setActiveRenameModal,
    getConversationText
  } = useChat();

  const [menuOpen, setMenuOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [attachOpen, setAttachOpen] = useState(false);
  const [projectPickerOpen, setProjectPickerOpen] = useState(false);
  const [savedProjects, setSavedProjects] = useState(() => getLibraryProjects(userKey));
  const [createProjectModalOpen, setCreateProjectModalOpen] = useState(false);
  const [newProjName, setNewProjName] = useState('');
  const [newProjDesc, setNewProjDesc] = useState('');

  useEffect(() => {
    setSavedProjects(getLibraryProjects(userKey));
  }, [userKey]);

  const handleSelectProjectInChat = (proj) => {
    const normalizedProj = {
      ...proj,
      folderName:
        proj.folderName ||
        proj.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 32) ||
        'zuhali-project'
    };
    if (setConversationProject && currentConv?.id) {
      setConversationProject(currentConv.id, normalizedProj);
    }
    setProjectPickerOpen(false);
  };

  const handleCreateProjectFromChat = (e) => {
    e.preventDefault();
    const trimmedName = newProjName.trim();
    if (!trimmedName) return;

    const folderName =
      trimmedName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 32) ||
      `project-${Date.now()}`;

    const newProj = {
      id: 'proj_' + Date.now(),
      name: trimmedName,
      folderName,
      description: newProjDesc.trim(),
      updatedAt: 'Today',
      fileCount: 0,
      files: []
    };

    const currentList = getLibraryProjects(userKey);
    const updatedList = [newProj, ...currentList];
    saveLibraryProjects(userKey, updatedList);
    setSavedProjects(updatedList);

    if (setConversationProject && currentConv?.id) {
      setConversationProject(currentConv.id, newProj);
    }

    setNewProjName('');
    setNewProjDesc('');
    setCreateProjectModalOpen(false);
  };
  const [artifactMode, setArtifactMode] = useState(() => {
    try {
      return localStorage.getItem('zuhali_artifact_mode') === 'true';
    } catch {
      return false;
    }
  });
  const [artifactSubMode, setArtifactSubMode] = useState(() => {
    try {
      const saved = localStorage.getItem('zuhali_artifact_sub_mode');
      return saved === 'shadcnui' || saved === 'custom' ? saved : 'default';
    } catch {
      return 'default';
    }
  }); // 'default' | 'shadcnui' | 'custom'
  const [activeArtifact, setActiveArtifact] = useState(null);
  const [artifactInitialTab, setArtifactInitialTab] = useState(null);
  const [pendingTerminalCommand, setPendingTerminalCommand] = useState('');
  const [sandboxFilesByConv, setSandboxFilesByConv] = useState({});
  const artifactHistoryPushedRef = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem('zuhali_artifact_mode', artifactMode ? 'true' : 'false');
    } catch {}
  }, [artifactMode]);

  useEffect(() => {
    try {
      localStorage.setItem('zuhali_artifact_sub_mode', artifactSubMode);
    } catch {}
  }, [artifactSubMode]);

  const openArtifactPanel = useCallback((art, initialTab = null) => {
    setActiveArtifact(art);
    if (initialTab) {
      setArtifactInitialTab(initialTab);
    }
    if (typeof window !== 'undefined' && window.history?.pushState && !artifactHistoryPushedRef.current) {
      try {
        window.history.pushState(
          { ...(window.history.state || {}), zuhaliArtifactOpen: true },
          ''
        );
        artifactHistoryPushedRef.current = true;
      } catch {}
    }
  }, []);

  const closeArtifactPanel = useCallback(() => {
    setActiveArtifact(null);
    setArtifactInitialTab(null);
    if (artifactHistoryPushedRef.current) {
      artifactHistoryPushedRef.current = false;
      try {
        window.history.back();
      } catch {}
    }
  }, []);

  useEffect(() => {
    const handlePopState = (e) => {
      if (artifactHistoryPushedRef.current && !e.state?.zuhaliArtifactOpen) {
        artifactHistoryPushedRef.current = false;
        setActiveArtifact(null);
        setArtifactInitialTab(null);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      artifactHistoryPushedRef.current = false;
    };
  }, []);
  const [copied, setCopied] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState(null);
  const [activeUserMenu, setActiveUserMenu] = useState(null);
  const [activeResponseMenu, setActiveResponseMenu] = useState(null);
  const [responseMenuStyle, setResponseMenuStyle] = useState(null);
  const [canExpandComposer, setCanExpandComposer] = useState(false);
  const [isComposerExpanded, setIsComposerExpanded] = useState(false);
  const [isComposerMultiline, setIsComposerMultiline] = useState(false);
  const [shareSheetData, setShareSheetData] = useState(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [workspaceNeedsAuth, setWorkspaceNeedsAuth] = useState(() => !getWorkspaceAccessToken());
  const [workspaceUser, setWorkspaceUser] = useState(() => getCurrentWorkspaceUser());
  const [workspaceModal, setWorkspaceModal] = useState(null);
  const [workspaceToast, setWorkspaceToast] = useState(null);
  const [isWorkspaceSigningIn, setIsWorkspaceSigningIn] = useState(false);
  const [chatSearchOpen, setChatSearchOpen] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [searchMatchCount, setSearchMatchCount] = useState(0);
  const [activeSearchIndex, setActiveSearchIndex] = useState(0);
  const [selectTextModal, setSelectTextModal] = useState(null);

  const handleSandboxFilesUpdated = useCallback(
    (filesArray) => {
      if (!Array.isArray(filesArray) || filesArray.length === 0) return;
      const convId = currentConv?.id || 'default';
      setSandboxFilesByConv((prev) => {
        const nextForConv = { ...(prev[convId] || {}) };
        for (const item of filesArray) {
          if (!item?.path || typeof item.content !== 'string') continue;
          const cleanPath = String(item.path).replace(/^\/+/, '');
          const ext = (cleanPath.split('.').pop() || '').toLowerCase();
          const mimeType =
            ext === 'html' || ext === 'htm'
              ? 'text/html'
              : ext === 'jsx' || ext === 'tsx'
                ? 'application/vnd.react'
                : ext === 'svg'
                  ? 'image/svg+xml'
                  : ext === 'mmd'
                    ? 'application/vnd.mermaid'
                    : ext === 'css'
                      ? 'text/css'
                      : ext === 'js' || ext === 'mjs' || ext === 'ts'
                        ? 'text/javascript'
                        : ext === 'py'
                          ? 'text/x-python'
                          : 'text/markdown';
          const identifier = cleanPath.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase();
          nextForConv[cleanPath] = {
            id: `art_${identifier}_${mimeType}_${cleanPath}`.replace(/\s+/g, '_').toLowerCase(),
            identifier,
            type: mimeType,
            title: cleanPath,
            content: item.content
          };
        }
        return { ...prev, [convId]: nextForConv };
      });
    },
    [currentConv?.id]
  );

  // Extract AI-generated + Terminal-synced artifact files from the current conversation
  const conversationArtifacts = useMemo(() => {
    const artifactsMap = new Map();
    const artifactRegex = /:::artifact\{([^}]+)\}[\r\n]+([\s\S]*?)(?::::|$)/g;

    for (const msg of currentMessages || []) {
      if (!msg?.assistant || !msg?.text) continue;
      let match;
      artifactRegex.lastIndex = 0;
      while ((match = artifactRegex.exec(msg.text)) !== null) {
        const attrStr = match[1];
        const body = match[2] || '';
        let identifier = 'artifact';
        let type = 'text/html';
        let title = 'Interactive Artifact';

        const idMatch = attrStr.match(/identifier=["']([^"']+)["']/i);
        if (idMatch) identifier = idMatch[1];

        const typeMatch = attrStr.match(/type=["']([^"']+)["']/i);
        if (typeMatch) type = typeMatch[1];

        const titleMatch = attrStr.match(/title=["']([^"']+)["']/i);
        if (titleMatch) title = titleMatch[1];

        const cleanContent = body
          .trim()
          .replace(/^`{3,5}[a-zA-Z0-9_-]*\r?\n/, '')
          .replace(/\r?\n`{3,5}$/, '')
          .trim();

        const id = `art_${identifier}_${type}_${title}`.replace(/\s+/g, '_').toLowerCase();
        artifactsMap.set(identifier || id, {
          id,
          identifier,
          type,
          title,
          content: cleanContent,
        });
      }
    }

    const convId = currentConv?.id || 'default';
    const sandboxMap = sandboxFilesByConv[convId] || {};
    for (const sbArt of Object.values(sandboxMap)) {
      // Find if there's an existing artifact with the same filename or identifier
      let matchedKey = null;
      for (const [k, existingArt] of artifactsMap.entries()) {
        if (
          existingArt.title === sbArt.title ||
          existingArt.identifier === sbArt.identifier ||
          `${existingArt.identifier}.html` === sbArt.title
        ) {
          matchedKey = k;
          break;
        }
      }
      if (matchedKey) {
        const prev = artifactsMap.get(matchedKey);
        artifactsMap.set(matchedKey, {
          ...prev,
          content: sbArt.content
        });
      } else {
        artifactsMap.set(sbArt.identifier || sbArt.id, sbArt);
      }
    }

    if (activeArtifact) {
      const activeKey = activeArtifact.identifier || activeArtifact.id;
      if (!artifactsMap.has(activeKey)) {
        artifactsMap.set(activeKey, activeArtifact);
      }
    }

    return Array.from(artifactsMap.values());
  }, [currentMessages, activeArtifact, currentConv?.id, sandboxFilesByConv]);

  // Keep activeArtifact automatically updated when AI edits/updates the same artifact in chat or via terminal
  useEffect(() => {
    if (!activeArtifact || !conversationArtifacts.length) return;
    const match = conversationArtifacts.find(
      (a) =>
        (a.identifier && a.identifier === activeArtifact.identifier) ||
        a.id === activeArtifact.id ||
        (a.title && a.title === activeArtifact.title)
    );
    if (match && (match.content !== activeArtifact.content || match.title !== activeArtifact.title)) {
      setActiveArtifact(match);
    }
  }, [conversationArtifacts, activeArtifact]);

  const handleOpenTerminalFromChat = useCallback(
    (cmdToRun = '') => {
      const targetArt =
        activeArtifact ||
        conversationArtifacts[conversationArtifacts.length - 1] || {
          id: 'art_sandbox_terminal',
          identifier: 'sandbox-workspace',
          type: 'text/html',
          title: 'index.html',
          content: '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Workspace</title></head><body><h1>Zuhali Developer Sandbox</h1></body></html>'
        };
      if (cmdToRun) {
        setPendingTerminalCommand(cmdToRun);
      }
      openArtifactPanel(targetArt, 'terminal');
    },
    [activeArtifact, conversationArtifacts, openArtifactPanel]
  );

  // Model Intelligence & Speed Modes (Fast, Medium, Complex High)
  const MODES = [
    {
      id: 'fast',
      label: t('modeFast'),
      badge: '⚡',
      desc: 'Lightweight & instant speed response',
      tag: t('modeFast')
    },
    {
      id: 'medium',
      label: t('modeMedium'),
      badge: '⚖️',
      desc: 'Balanced reasoning & precision (Default)',
      tag: t('modeMedium')
    },
    {
      id: 'complex_high',
      label: t('modeHigh'),
      badge: '🧠',
      desc: 'Deep analytical reasoning & complex tasks',
      tag: t('modeHigh')
    }
  ];

  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [reasoningMode, setReasoningMode] = useState(() => {
    return localStorage.getItem('zuhali_ai_mode') || 'medium';
  });
  const activeMode = MODES.find((m) => m.id === reasoningMode) || MODES[1];

  // Voice Speech-to-Text + Live Wavelength Visualizer
  const WAVE_BAR_COUNT = 28;
  const [isListening, setIsListening] = useState(false);
  const [voiceLevels, setVoiceLevels] = useState(() => Array(WAVE_BAR_COUNT).fill(0));
  const [voiceNotice, setVoiceNotice] = useState('');
  const recognitionRef = useRef(null);
  const voiceBaseDraftRef = useRef('');
  const waveRafRef = useRef(null);
  const micStreamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const speechPulseRef = useRef({ energy: 0, lastTime: 0, speaking: false });
  const isListeningRef = useRef(false);

  const stopWaveVisualizer = () => {
    if (waveRafRef.current) {
      cancelAnimationFrame(waveRafRef.current);
      waveRafRef.current = null;
    }
    if (micStreamRef.current) {
      try {
        micStreamRef.current.getTracks().forEach((t) => t.stop());
      } catch {}
      micStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch {}
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    speechPulseRef.current = { energy: 0, lastTime: 0, speaking: false };
    setVoiceLevels(Array(WAVE_BAR_COUNT).fill(0));
  };

  const startWaveVisualizer = async (allowMicCapture = true) => {
    stopWaveVisualizer();

    if (allowMicCapture && typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
        });
        if (!isListeningRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        micStreamRef.current = stream;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 128;
          analyser.smoothingTimeConstant = 0.72;
          source.connect(analyser);
          audioCtxRef.current = ctx;
          analyserRef.current = analyser;
        }
      } catch {
        // Fallback gracefully to speech-event reactive wave envelope
      }
    }

    const freqData = new Uint8Array(64);
    let lastTick = 0;

    const renderWave = (now) => {
      if (!isListeningRef.current) return;

      if (now - lastTick >= 42) {
        lastTick = now;
        const timeSec = now * 0.0045;
        const pulse = speechPulseRef.current;
        const msSinceSpeech = now - pulse.lastTime;
        const decayedEnergy = pulse.speaking
          ? Math.max(0.45, pulse.energy)
          : Math.max(0, pulse.energy * Math.exp(-msSinceSpeech / 480));

        let hasLiveMicSignal = false;
        if (analyserRef.current) {
          analyserRef.current.getByteFrequencyData(freqData);
          let sum = 0;
          for (let i = 1; i < 30; i++) sum += freqData[i];
          hasLiveMicSignal = sum / 29 > 3;
        }

        const nextLevels = Array.from({ length: WAVE_BAR_COUNT }, (_, idx) => {
          const normPos = idx / (WAVE_BAR_COUNT - 1);
          // Fade leftmost & rightmost bars just like the reference wavelength
          const edgeEnvelope = Math.sin(Math.PI * normPos);
          const harmonic =
            0.55 +
            0.3 * Math.sin(timeSec * 2.2 + idx * 0.55) +
            0.15 * Math.cos(timeSec * 3.4 - idx * 0.85);

          let rawLevel = 0.04;
          if (hasLiveMicSignal) {
            const binIdx = 1 + Math.min(28, Math.floor(normPos * 26));
            const audioVal = freqData[binIdx] / 255;
            rawLevel = Math.min(1, audioVal * 1.35 * (0.45 + 0.55 * edgeEnvelope));
          } else {
            const activeWave = decayedEnergy > 0.06
              ? decayedEnergy * harmonic * (0.35 + 0.65 * edgeEnvelope)
              : 0.05 * (0.5 + 0.5 * Math.sin(timeSec * 1.1 + idx * 0.35)) * edgeEnvelope;
            rawLevel = Math.min(1, activeWave);
          }
          return Number(rawLevel.toFixed(3));
        });

        setVoiceLevels(nextLevels);
      }

      waveRafRef.current = requestAnimationFrame(renderWave);
    };

    waveRafRef.current = requestAnimationFrame(renderWave);
  };

  const stopListening = () => {
    isListeningRef.current = false;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    stopWaveVisualizer();
    setIsListening(false);
  };

  useEffect(() => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRec) {
      try {
        const recognition = new SpeechRec();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = langCode === 'hi' ? 'hi-IN' : (navigator.language || 'en-US');

        recognition.onaudiostart = () => {
          speechPulseRef.current = { energy: 0.25, lastTime: performance.now(), speaking: false };
        };

        recognition.onsoundstart = () => {
          speechPulseRef.current = { energy: 0.65, lastTime: performance.now(), speaking: true };
        };

        recognition.onspeechstart = () => {
          speechPulseRef.current = { energy: 0.9, lastTime: performance.now(), speaking: true };
        };

        recognition.onspeechend = () => {
          speechPulseRef.current = { ...speechPulseRef.current, speaking: false, lastTime: performance.now() };
        };

        recognition.onsoundend = () => {
          speechPulseRef.current = { ...speechPulseRef.current, speaking: false, lastTime: performance.now() };
        };

        recognition.onresult = (event) => {
          speechPulseRef.current = { energy: 1.0, lastTime: performance.now(), speaking: true };
          let sessionTranscript = '';
          for (let i = 0; i < event.results.length; i++) {
            sessionTranscript += event.results[i][0].transcript;
          }
          const cleanTranscript = sessionTranscript.trim();
          const base = voiceBaseDraftRef.current;
          setDraft(base ? (cleanTranscript ? `${base} ${cleanTranscript}` : base) : cleanTranscript);
        };

        recognition.onerror = (e) => {
          console.warn('[Speech Recognition]:', e.error);
          if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
            setVoiceNotice(t('micBlocked'));
            stopListening();
          } else if (e.error !== 'no-speech' && e.error !== 'aborted') {
            stopListening();
          }
        };

        recognition.onend = () => {
          if (isListeningRef.current) {
            stopListening();
          }
        };

        recognitionRef.current = recognition;
      } catch (err) {
        console.warn('SpeechRecognition init error:', err);
      }
    }

    return () => {
      isListeningRef.current = false;
      try { recognitionRef.current?.stop(); } catch {}
      stopWaveVisualizer();
    };
  }, []);

  useEffect(() => {
    if (recognitionRef.current) {
      recognitionRef.current.lang = langCode === 'hi' ? 'hi-IN' : (typeof navigator !== 'undefined' && navigator.language) || 'en-US';
    }
  }, [langCode]);

  const toggleListening = () => {
    setVoiceNotice('');
    if (isListening) {
      stopListening();
      return;
    }

    voiceBaseDraftRef.current = draft.trim();
    const isAndroid = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

    if (recognitionRef.current) {
      try {
        recognitionRef.current.lang = langCode === 'hi' ? 'hi-IN' : (typeof navigator !== 'undefined' && navigator.language) || 'en-US';
        isListeningRef.current = true;
        setIsListening(true);
        recognitionRef.current.start();
        // Avoid stealing hardware mic from SpeechRecognition on Android Chrome
        startWaveVisualizer(!isAndroid);
      } catch (err) {
        console.warn('Recognition start error:', err);
        stopListening();
      }
    } else if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      isListeningRef.current = true;
      setIsListening(true);
      startWaveVisualizer(true);
    } else {
      setVoiceNotice(t('voiceUnsupported'));
    }
  };

  const handleSelectMode = (modeId) => {
    setReasoningMode(modeId);
    localStorage.setItem('zuhali_ai_mode', modeId);
    setModeMenuOpen(false);
  };

  const fileRef = useRef(null);
  const cameraRef = useRef(null);
  const galleryRef = useRef(null);
  const videoRef = useRef(null);
  const inputRef = useRef(null);
  const expandedInputRef = useRef(null);
  const longPressTimer = useRef(null);
  const conversationRef = useRef(null);
  const messageListRef = useRef(null);
  const chatSearchInputRef = useRef(null);
  const searchMarksRef = useRef([]);
  const messagesEndRef = useRef(null);

  const hasConversation = currentMessages.length > 0;

  const scrollToBottom = (behavior = 'smooth') => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior, block: 'end' });
    } else if (conversationRef.current) {
      conversationRef.current.scrollTop = conversationRef.current.scrollHeight;
    }
  };

  // Auto scroll to last line of chat when opening or selecting recent chat
  useEffect(() => {
    if (hasConversation) {
      scrollToBottom('instant');
      const t1 = setTimeout(() => scrollToBottom('instant'), 50);
      const t2 = setTimeout(() => scrollToBottom('smooth'), 180);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }
  }, [currentConv?.id]);

  // Auto scroll when new messages arrive or during AI streaming
  useEffect(() => {
    if (hasConversation && !chatSearchOpen) {
      scrollToBottom('smooth');
    }
  }, [currentMessages.length, isGenerating, chatSearchOpen]);

  // Reset chat search when switching conversations
  useEffect(() => {
    setChatSearchOpen(false);
    setChatSearchQuery('');
    setSearchMatchCount(0);
    setActiveSearchIndex(0);
    searchMarksRef.current = [];
  }, [currentConv?.id]);

  // Auto-focus search input when Search in chat opens
  useEffect(() => {
    if (!chatSearchOpen) return;
    const t = setTimeout(() => {
      chatSearchInputRef.current?.focus();
    }, 40);
    return () => clearTimeout(t);
  }, [chatSearchOpen]);

  // Highlight matching text inside assistant formatted bodies & collect all marks
  useEffect(() => {
    const listEl = messageListRef.current;

    const clearAssistantHighlights = () => {
      if (!listEl) return;
      const existingMarks = listEl.querySelectorAll('.formatted-markdown-body mark.chat-search-highlight');
      existingMarks.forEach((mark) => {
        const parent = mark.parentNode;
        if (parent) {
          parent.replaceChild(document.createTextNode(mark.textContent || ''), mark);
          parent.normalize();
        }
      });
    };

    clearAssistantHighlights();

    const trimmedQuery = chatSearchOpen ? chatSearchQuery.trim() : '';
    if (!trimmedQuery || !listEl) {
      searchMarksRef.current = [];
      setSearchMatchCount(0);
      setActiveSearchIndex(0);
      return;
    }

    const lowerQuery = trimmedQuery.toLowerCase();
    const queryLen = trimmedQuery.length;
    const bodies = listEl.querySelectorAll('.formatted-markdown-body');

    bodies.forEach((body) => {
      const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
          const parentEl = node.parentElement;
          if (!parentEl) return NodeFilter.FILTER_REJECT;
          if (parentEl.closest('script, style, svg, textarea, input, mark.chat-search-highlight')) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      });

      const textNodes = [];
      let cur;
      while ((cur = walker.nextNode())) {
        textNodes.push(cur);
      }

      textNodes.forEach((textNode) => {
        const text = textNode.nodeValue || '';
        const lowerText = text.toLowerCase();
        if (!lowerText.includes(lowerQuery)) return;

        const frag = document.createDocumentFragment();
        let lastIdx = 0;
        let matchIdx = lowerText.indexOf(lowerQuery, lastIdx);

        while (matchIdx !== -1) {
          if (matchIdx > lastIdx) {
            frag.appendChild(document.createTextNode(text.slice(lastIdx, matchIdx)));
          }
          const mark = document.createElement('mark');
          mark.className = 'chat-search-highlight';
          mark.textContent = text.slice(matchIdx, matchIdx + queryLen);
          frag.appendChild(mark);
          lastIdx = matchIdx + queryLen;
          matchIdx = lowerText.indexOf(lowerQuery, lastIdx);
        }

        if (lastIdx < text.length) {
          frag.appendChild(document.createTextNode(text.slice(lastIdx)));
        }

        textNode.parentNode?.replaceChild(frag, textNode);
      });
    });

    const allMarks = Array.from(listEl.querySelectorAll('mark.chat-search-highlight'));
    searchMarksRef.current = allMarks;
    setSearchMatchCount(allMarks.length);
    setActiveSearchIndex(allMarks.length > 0 ? allMarks.length - 1 : 0);

    return () => {
      clearAssistantHighlights();
    };
  }, [chatSearchOpen, chatSearchQuery, currentMessages, isGenerating]);

  // Update active highlight & scroll into view when navigating matches
  useEffect(() => {
    const marks = searchMarksRef.current || [];
    marks.forEach((m) => m.classList.remove('is-active'));
    if (!chatSearchOpen || !chatSearchQuery.trim() || marks.length === 0) return;

    const safeIdx = Math.min(Math.max(0, activeSearchIndex), marks.length - 1);
    const activeMark = marks[safeIdx];
    if (activeMark) {
      activeMark.classList.add('is-active');
      activeMark.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeSearchIndex, searchMatchCount, chatSearchOpen, chatSearchQuery]);

  const closeChatSearch = () => {
    setChatSearchOpen(false);
    setChatSearchQuery('');
    setSearchMatchCount(0);
    setActiveSearchIndex(0);
  };

  const goToNextSearchMatch = () => {
    if (searchMatchCount <= 0) return;
    setActiveSearchIndex((prev) => (prev + 1) % searchMatchCount);
  };

  const goToPrevSearchMatch = () => {
    if (searchMatchCount <= 0) return;
    setActiveSearchIndex((prev) => (prev - 1 + searchMatchCount) % searchMatchCount);
  };

  const renderHighlightedUserText = (text, query) => {
    if (!text || !query) return text;
    const lowerText = text.toLowerCase();
    const lowerQuery = query.toLowerCase();
    if (!lowerText.includes(lowerQuery)) return text;

    const parts = [];
    let lastIdx = 0;
    let idx = lowerText.indexOf(lowerQuery, lastIdx);
    let keyCounter = 0;
    while (idx !== -1) {
      if (idx > lastIdx) {
        parts.push(text.slice(lastIdx, idx));
      }
      parts.push(
        <mark key={`um_${keyCounter++}`} className="chat-search-highlight">
          {text.slice(idx, idx + query.length)}
        </mark>
      );
      lastIdx = idx + query.length;
      idx = lowerText.indexOf(lowerQuery, lastIdx);
    }
    if (lastIdx < text.length) {
      parts.push(text.slice(lastIdx));
    }
    return parts;
  };

  // Close popups when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (!e.target || !document.body.contains(e.target)) return;
      if (menuOpen && !e.target.closest('.topbar .menu-anchor')) {
        setMenuOpen(false);
      }
      if (attachOpen && !e.target.closest('.attach-anchor')) {
        setAttachOpen(false);
      }
      if (projectPickerOpen && !e.target.closest('.attach-anchor') && !e.target.closest('.project-select-popup')) {
        setProjectPickerOpen(false);
      }
      if (modeMenuOpen && !e.target.closest('.mode-anchor')) {
        setModeMenuOpen(false);
      }
      if (activeUserMenu !== null && !e.target.closest('.user-message-menu')) {
        setActiveUserMenu(null);
      }
      if (activeResponseMenu !== null && !e.target.closest('.response-more-anchor') && !e.target.closest('.response-more-menu')) {
        setActiveResponseMenu(null);
        setResponseMenuStyle(null);
      }
    };

    const handleViewportChange = () => {
      if (activeResponseMenu !== null) {
        setActiveResponseMenu(null);
        setResponseMenuStyle(null);
      }
    };

    const convEl = conversationRef.current;
    if (menuOpen || attachOpen || projectPickerOpen || modeMenuOpen || activeUserMenu !== null || activeResponseMenu !== null) {
      document.addEventListener('pointerdown', handleOutsideClick);
      document.addEventListener('click', handleOutsideClick);
    }
    if (activeResponseMenu !== null) {
      convEl?.addEventListener('scroll', handleViewportChange, { passive: true });
      window.addEventListener('resize', handleViewportChange);
    }
    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick);
      document.removeEventListener('click', handleOutsideClick);
      convEl?.removeEventListener('scroll', handleViewportChange);
      window.removeEventListener('resize', handleViewportChange);
    };
  }, [menuOpen, attachOpen, projectPickerOpen, modeMenuOpen, activeUserMenu, activeResponseMenu]);

  useEffect(() => {
    const unsub = initWorkspaceAuth(
      (authUser) => {
        setWorkspaceUser(authUser);
        setWorkspaceNeedsAuth(false);
      },
      () => {
        setWorkspaceUser(getCurrentWorkspaceUser());
        setWorkspaceNeedsAuth(!getWorkspaceAccessToken());
      }
    );
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  // Auto-grow composer textarea as message gets longer & switch cleanly between compact single-line pill and multiline layout
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    const lineBreaks = (draft.match(/\n/g) || []).length;
    const hasNewline = lineBreaks > 0;

    if (!draft) {
      setIsComposerMultiline(false);
      setCanExpandComposer(false);
      el.style.height = '24px';
      return;
    }

    if (!isComposerMultiline && !isListening) {
      el.style.height = '24px';
      if (hasNewline || el.scrollHeight > 32) {
        setIsComposerMultiline(true);
      }
      setCanExpandComposer(false);
    } else {
      if (!hasNewline && draft.length < 14 && !isListening) {
        setIsComposerMultiline(false);
        el.style.height = '24px';
        setCanExpandComposer(false);
        return;
      }
      el.style.height = 'auto';
      const maxInlineHeight = 210;
      const nextHeight = Math.min(el.scrollHeight, maxInlineHeight);
      el.style.height = `${Math.max(34, nextHeight)}px`;
      setCanExpandComposer(el.scrollHeight > 66 || lineBreaks >= 2);
    }
  }, [draft, isComposerExpanded, isComposerMultiline, isListening]);

  // Focus expanded textarea and support Escape to collapse
  useEffect(() => {
    if (!isComposerExpanded) return;
    const focusTimer = setTimeout(() => {
      const el = expandedInputRef.current;
      if (el) {
        el.focus();
        const len = el.value.length;
        try { el.setSelectionRange(len, len); } catch {}
      }
    }, 30);

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsComposerExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isComposerExpanded]);

  const handleSend = (e) => {
    e?.preventDefault();
    if (!draft.trim() && attachments.length === 0) {
      if (isListening) stopListening();
      return;
    }
    if (isListening) {
      stopListening();
    }
    sendMessage(draft, attachments, {
      mode: reasoningMode,
      artifactMode,
      artifactSubMode
    });
    setDraft('');
    setAttachments([]);
    setAttachOpen(false);
    setModeMenuOpen(false);
    setIsComposerExpanded(false);
    setCanExpandComposer(false);
  };

  const removeAttachment = (id) => {
    setAttachments((prev) => prev.filter((att) => att.id !== id));
  };

  const copyConversation = async () => {
    try {
      await navigator.clipboard.writeText(getConversationText());
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
    setMenuOpen(false);
  };

  const triggerSystemShare = async ({ title, text, fileName }) => {
    const cleanText = (text || '').trim();
    if (!cleanText) return;
    const safeTitle = (title || 'Zuhali AI Response').trim();
    const safeFileName = fileName || 'zuhali_response.txt';

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        const shareFile = new File([cleanText], safeFileName, { type: 'text/plain' });
        const payloadWithFile = { title: safeTitle, text: cleanText, files: [shareFile] };
        if (typeof navigator.canShare === 'function' && navigator.canShare(payloadWithFile)) {
          await navigator.share(payloadWithFile);
          return;
        }
        await navigator.share({ title: safeTitle, text: cleanText });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }

    setShareCopied(false);
    setShareSheetData({ title: safeTitle, text: cleanText, fileName: safeFileName });
  };

  const shareResponse = async (message) => {
    const cleanText = (message?.text || '').trim();
    if (!cleanText) return;
    const baseTitle = currentConv?.title && currentConv.title !== 'New Chat'
      ? currentConv.title
      : 'Zuhali AI Response';
    const safeSlug = baseTitle.replace(/[^a-z0-9\u0900-\u097f_-]+/gi, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'response';
    await triggerSystemShare({
      title: baseTitle,
      text: cleanText,
      fileName: `${safeSlug}.txt`
    });
  };

  const shareUserPrompt = async (message) => {
    const rawText = (message?.text || '').trim() || message?.attachment || 'Shared message';
    await triggerSystemShare({
      title: 'Shared Prompt',
      text: rawText,
      fileName: 'prompt.txt'
    });
  };

  const formatUserMessageTime = (message) => {
    if (typeof message?.id === 'number' && message.id > 1000000000000) {
      try {
        const dt = new Date(message.id);
        const locale = langCode === 'hi' ? 'hi-IN' : 'en-US';
        const weekday = dt.toLocaleDateString(locale, { weekday: 'long' });
        const timeStr = (message.timestamp || dt.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })).toLowerCase();
        return `${weekday}, ${timeStr}`;
      } catch {}
    }
    return message?.timestamp ? String(message.timestamp).toLowerCase() : '';
  };

  const shareConversation = async () => {
    const text = getConversationText();
    const baseTitle = currentConv?.title || 'Zuhali Chat';
    const safeSlug = baseTitle.replace(/[^a-z0-9\u0900-\u097f_-]+/gi, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'chat';
    setMenuOpen(false);
    await triggerSystemShare({
      title: baseTitle,
      text,
      fileName: `${safeSlug}_chat.txt`
    });
  };

  const downloadShareFile = (content, filename, mimeType = 'text/plain;charset=utf-8') => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const exportChat = () => {
    const blob = new Blob([getConversationText()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentConv.title.replace(/\s+/g, '_')}_chat.txt`;
    a.click();
    setMenuOpen(false);
  };

  const copySingleResponse = async (msgId, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(msgId);
      setTimeout(() => {
        setCopiedMsgId((prev) => (prev === msgId ? null : prev));
      }, 2000);
    } catch {}
    setActiveUserMenu(null);
  };

  const toggleResponseMenu = (msgId, btnEl) => {
    if (activeResponseMenu === msgId) {
      setActiveResponseMenu(null);
      setResponseMenuStyle(null);
      return;
    }
    if (btnEl && typeof window !== 'undefined') {
      const rect = btnEl.getBoundingClientRect();
      const menuWidth = 225;
      const margin = 14;
      const maxLeft = Math.max(margin, window.innerWidth - menuWidth - margin);
      const idealLeft = rect.left + rect.width / 2 - menuWidth / 2;
      const clampedLeft = Math.min(Math.max(margin, idealLeft), maxLeft);
      const spaceAbove = rect.top;
      const spaceBelow = window.innerHeight - rect.bottom;
      const openDownward = spaceAbove < 280 && spaceBelow > spaceAbove;

      setResponseMenuStyle({
        position: 'fixed',
        left: `${clampedLeft}px`,
        right: 'auto',
        ...(openDownward
          ? { top: `${rect.bottom + 8}px`, bottom: 'auto' }
          : { bottom: `${window.innerHeight - rect.top + 8}px`, top: 'auto' }),
        zIndex: 120
      });
    }
    setActiveResponseMenu(msgId);
  };

  const exportResponseAsDoc = (message) => {
    const raw = (message?.text || '').trim();
    if (!raw) return;
    const baseTitle = currentConv?.title && currentConv.title !== 'New Chat'
      ? currentConv.title
      : 'Zuhali AI Response';
    const safeSlug = baseTitle.replace(/[^a-z0-9\u0900-\u097f_-]+/gi, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'response';

    const escapeHtml = (str) =>
      String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const formatInline = (line) =>
      escapeHtml(line)
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/`([^`]+)`/g, '<code>$1</code>');

    const bodyHtml = raw
      .split(/\r?\n/)
      .map((line) => {
        const trimmed = line.trim();
        if (!trimmed) return '<p>&nbsp;</p>';
        if (trimmed.startsWith('### ')) return `<h3>${formatInline(trimmed.slice(4))}</h3>`;
        if (trimmed.startsWith('## ')) return `<h2>${formatInline(trimmed.slice(3))}</h2>`;
        if (trimmed.startsWith('# ')) return `<h1>${formatInline(trimmed.slice(2))}</h1>`;
        if (/^[-*•]\s+/.test(trimmed)) return `<p>&#8226;&nbsp;${formatInline(trimmed.replace(/^[-*•]\s+/, ''))}</p>`;
        return `<p>${formatInline(trimmed)}</p>`;
      })
      .join('\n');

    const docHtml = `\ufeff<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${escapeHtml(baseTitle)}</title>
<style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.55;color:#111827;}h1,h2,h3{color:#0f172a;margin:12px 0 6px;}p{margin:0 0 8px;}code{font-family:Consolas,monospace;background:#f3f4f6;padding:1px 4px;}</style>
</head><body><h1>${escapeHtml(baseTitle)}</h1>${bodyHtml}</body></html>`;

    downloadShareFile(docHtml, `${safeSlug}.doc`, 'application/msword;charset=utf-8');
  };

  const getGmailDraftUrl = (message) => {
    const raw = (message?.text || '').trim();
    const subject = currentConv?.title && currentConv.title !== 'New Chat'
      ? currentConv.title
      : 'Zuhali AI Response';
    const maxBodyLen = 1750;
    const body = raw.length > maxBodyLen
      ? `${raw.slice(0, maxBodyLen)}\n\n...`
      : raw;
    return `https://mail.google.com/mail/?view=cm&fs=1&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const openExternalUrlSafely = (url) => {
    try {
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {}
  };

  const runWorkspaceDirect = async (action, message, title) => {
    setWorkspaceToast({
      action,
      status: 'loading',
      title,
      url: null,
    });
    try {
      const res = action === 'doc'
        ? await createGoogleDocFromResponse({ title, text: message.text })
        : await createGmailDraftFromResponse({ title, text: message.text });

      setWorkspaceToast({
        action,
        status: 'success',
        title,
        url: res.url,
      });
      openExternalUrlSafely(res.url);
      setTimeout(() => {
        setWorkspaceToast((prev) => (prev?.url === res.url ? null : prev));
      }, 7000);
    } catch (err) {
      setWorkspaceToast(null);
      if (err?.code === 'AUTH_REQUIRED') {
        setWorkspaceNeedsAuth(true);
        setWorkspaceModal({
          action,
          message,
          title,
          step: 'auth',
          resultUrl: null,
          error: err.message,
        });
      } else {
        setWorkspaceModal({
          action,
          message,
          title,
          step: 'error',
          resultUrl: null,
          error: err?.message || 'Could not complete action.',
        });
      }
    }
  };

  const openWorkspaceModal = (action, message) => {
    const baseTitle = currentConv?.title && currentConv.title !== 'New Chat'
      ? currentConv.title
      : 'Zuhali AI Response';
    const needsAuth = !getWorkspaceAccessToken();
    setWorkspaceNeedsAuth(needsAuth);
    if (!needsAuth) {
      runWorkspaceDirect(action, message, baseTitle);
      return;
    }
    setWorkspaceModal({
      action,
      message,
      title: baseTitle,
      step: 'auth',
      resultUrl: null,
      error: '',
    });
  };

  const handleWorkspaceGoogleSignIn = async () => {
    setIsWorkspaceSigningIn(true);
    setWorkspaceModal((prev) => (prev ? { ...prev, error: '' } : prev));
    try {
      const result = await signInWithGoogleWorkspace();
      if (result) {
        setWorkspaceUser(result.user);
        setWorkspaceNeedsAuth(false);
        const currentModal = workspaceModal;
        setWorkspaceModal(null);
        if (currentModal) {
          await runWorkspaceDirect(currentModal.action, currentModal.message, currentModal.title);
        }
      }
    } catch (err) {
      const msg = err?.message || 'Google sign-in failed. If blocked inside preview, open the app in Chrome or use quick fallback below.';
      setWorkspaceModal((prev) => (prev ? { ...prev, error: msg } : prev));
    } finally {
      setIsWorkspaceSigningIn(false);
    }
  };

  const executeWorkspaceAction = async () => {
    if (!workspaceModal) return;
    const { action, message, title } = workspaceModal;
    setWorkspaceModal(null);
    await runWorkspaceDirect(action, message, title);
  };

  const editUserMessage = (msg) => {
    setDraft(msg.text || '');
    setActiveUserMenu(null);
    inputRef.current?.focus();
  };

  const compressImageFile = (file) => {
    return new Promise((resolve) => {
      const isCompressibleImage = file.type?.startsWith('image/') || /\.(png|jpe?g|webp|bmp)$/i.test(file.name);
      if (!isCompressibleImage || file.type?.includes('svg') || file.type?.includes('gif')) {
        const reader = new FileReader();
        reader.onload = () => {
          resolve({
            dataUrl: reader.result,
            size: file.size,
            originalSize: file.size,
            compressed: false
          });
        };
        reader.readAsDataURL(file);
        return;
      }

      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        // Ultra compression: max dimension 800px (crystal clear for AI vision & UI preview, super tiny footprint)
        const maxDim = 800;
        let width = img.width;
        let height = img.height;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        // Try WebP compression at 0.55 quality (ultra high compression)
        let dataUrl = canvas.toDataURL('image/webp', 0.55);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.55);
        }

        const compressedSizeBytes = Math.round((dataUrl.length * 3) / 4);
        const percentSaved = Math.max(0, Math.round(((file.size - compressedSizeBytes) / file.size) * 100));

        resolve({
          dataUrl,
          size: compressedSizeBytes,
          originalSize: file.size,
          percentSaved,
          compressed: file.size > compressedSizeBytes
        });
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        const reader = new FileReader();
        reader.onload = () => {
          resolve({
            dataUrl: reader.result,
            size: file.size,
            originalSize: file.size,
            percentSaved: 0,
            compressed: false
          });
        };
        reader.readAsDataURL(file);
      };
      img.src = objectUrl;
    });
  };

  const processSelectedFiles = async (fileList) => {
    if (!fileList || fileList.length === 0) return;
    const currentCount = attachments.length;
    const remainingSlots = 10 - currentCount;

    if (remainingSlots <= 0) {
      setVoiceNotice(t('maxAttachments'));
      return;
    }

    const filesArray = Array.from(fileList).slice(0, remainingSlots);

    for (const file of filesArray) {
      const isImage = file.type?.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(file.name);

      if (isImage) {
        const compressedRes = await compressImageFile(file);
        setAttachments((prev) => {
          if (prev.length >= 10) return prev;
          return [
            ...prev,
            {
              id: 'att_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
              name: file.name,
              type: file.type || 'image/jpeg',
              size: compressedRes.size,
              originalSize: compressedRes.originalSize,
              compressed: compressedRes.compressed,
              dataUrl: compressedRes.dataUrl,
              preview: compressedRes.dataUrl,
              isImage: true
            }
          ];
        });
      } else {
        const extractedText = await extractReadableTextFromFile(file);
        setAttachments((prev) => {
          if (prev.length >= 10) return prev;
          return [
            ...prev,
            {
              id: 'att_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
              name: file.name,
              type: file.type || 'text/plain',
              size: file.size,
              originalSize: file.size,
              compressed: false,
              textContent: extractedText,
              preview: null,
              isImage: false
            }
          ];
        });
      }
    }
  };

  return (
    <div
      className={`workspace-split-view ${activeArtifact ? 'with-artifact-open' : ''}`}
      style={{
        display: 'flex',
        flex: 1,
        minWidth: 0,
        height: '100%',
        width: '100%',
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      <div
        className="workspace-chat-pane"
        style={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          minWidth: 0,
          height: '100%',
          position: 'relative'
        }}
      >
        {/* TOPBAR */}
        <header className={`topbar ${chatSearchOpen ? 'is-searching' : ''}`}>
        {chatSearchOpen ? (
          <div className="chat-search-bar" role="search" aria-label={t('searchInChat')}>
            <button
              type="button"
              className="chat-search-icon-btn"
              aria-label={t('closeSearch')}
              title={t('back')}
              onClick={closeChatSearch}
            >
              <ArrowLeft size={20} />
            </button>
            <input
              ref={chatSearchInputRef}
              type="text"
              className="chat-search-input"
              value={chatSearchQuery}
              onChange={(e) => setChatSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  closeChatSearch();
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  if (e.shiftKey) {
                    goToPrevSearchMatch();
                  } else {
                    goToNextSearchMatch();
                  }
                }
              }}
              placeholder={t('searchInChat')}
              aria-label={t('searchInChat')}
            />
            {chatSearchQuery.trim() && (
              <span className="chat-search-count" aria-live="polite">
                {searchMatchCount > 0 ? `${activeSearchIndex + 1}/${searchMatchCount}` : '0/0'}
              </span>
            )}
            <button
              type="button"
              className="chat-search-icon-btn"
              aria-label={t('nextMatch')}
              title={t('nextMatch')}
              disabled={searchMatchCount === 0}
              onClick={goToNextSearchMatch}
            >
              <ChevronDown size={20} />
            </button>
            <button
              type="button"
              className="chat-search-icon-btn"
              aria-label={t('prevMatch')}
              title={t('prevMatch')}
              disabled={searchMatchCount === 0}
              onClick={goToPrevSearchMatch}
            >
              <ChevronUp size={20} />
            </button>
          </div>
        ) : (
          <>
            <div className="header-left-group">
              <div className="header-left">
                <button
                  className="icon-button"
                  aria-label={t('openSidebar')}
                  title={t('openSidebar')}
                  onClick={onToggleSidebar}
                >
                  <PanelLeft size={19} />
                </button>
              </div>
              {currentConv?.activeProject?.name && (
                <div className="header-project-badge" title={currentConv.activeProject.name}>
                  <Folder size={15} />
                  <span>{currentConv.activeProject.name}</span>
                </div>
              )}
            </div>

            {hasConversation && (
              <div className="header-actions">
                <button
                  className="icon-button"
                  aria-label={t('newChat')}
                  title={t('newChat')}
                  onClick={startNewChat}
                >
                  <NewChatIcon size={18} />
                </button>

                <div className="menu-anchor">
                  <button
                    className="icon-button"
                    aria-label={t('moreOptions')}
                    title={t('moreOptions')}
                    onClick={() => setMenuOpen((v) => !v)}
                  >
                    <MoreHorizontal size={19} />
                  </button>
                  {menuOpen && (
                    <div className="dropdown-menu">
                      {currentConv?.title && (
                        <div className="dropdown-menu-title">{currentConv.title}</div>
                      )}
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          setChatSearchOpen(true);
                        }}
                      >
                        <Search size={19} strokeWidth={2.1} />
                        <span>{t('searchInChat')}</span>
                      </button>
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          setActiveRenameModal({ convId: currentConv.id, currentTitle: currentConv.title });
                        }}
                      >
                        <Pencil size={19} strokeWidth={2.1} />
                        <span>{t('renameChat')}</span>
                      </button>
                      <button onClick={shareConversation}>
                        <Share2 size={19} strokeWidth={2.1} />
                        <span>{t('shareChat')}</span>
                      </button>
                      <button onClick={() => { togglePinChat(currentConv.id); setMenuOpen(false); }}>
                        <Pin size={19} strokeWidth={2.1} />
                        <span>{currentConv.isPinned ? t('unpinChat') : t('pinChat')}</span>
                      </button>
                      <button onClick={() => { toggleArchiveChat(currentConv.id); setMenuOpen(false); }}>
                        <Archive size={19} strokeWidth={2.1} />
                        <span>{currentConv.isArchived ? t('unarchiveChat') : t('archiveChat')}</span>
                      </button>
                      <div className="menu-divider" />
                      <button
                        className="danger-item"
                        onClick={() => {
                          deleteChat(currentConv.id);
                          setMenuOpen(false);
                        }}
                      >
                        <Trash2 size={19} strokeWidth={2.1} />
                        <span>{t('deleteChat')}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </header>

      {/* CONVERSATION AREA */}
      <section ref={conversationRef} className={`conversation ${hasConversation ? 'has-messages' : 'empty-state'}`}>
        {!hasConversation ? (
          <div className="welcome">
            <h1>{t('welcomeTitle')}</h1>
            <p>{t('welcomeSubtitle')}</p>
          </div>
        ) : (
          <div ref={messageListRef} className="message-list">
            {currentMessages.map((message) => (
              <article
                className={
                  message.assistant
                    ? `message assistant-message${message.isStreaming && message.text ? ' is-streaming-live' : ''}`
                    : 'message user-message'
                }
                key={message.id}
              >
                {message.assistant ? (
                  <>


                    {message.isStreaming && !message.text && (
                      <div className="ai-thinking-indicator" aria-label={t('thinking')}>
                        <span className="spinning-snowflake">❄️</span>
                        <span className="thinking-text">{t('thinking')}</span>
                      </div>
                    )}
                    <FormattedMessage
                      text={message.text}
                      disableArtifacts={message.artifactMode === false}
                      projectName={currentConv?.activeProject?.folderName || currentConv?.id || 'zuhali-project'}
                      conversationArtifacts={conversationArtifacts}
                      onSelectChoice={(val) => sendMessage(val, null, { mode: reasoningMode, artifactMode, artifactSubMode })}
                      onOpenArtifact={(art) => openArtifactPanel(art)}
                      onOpenTerminal={handleOpenTerminalFromChat}
                      onSandboxFilesUpdated={handleSandboxFilesUpdated}
                    />
                    {!message.isStreaming && message.text && (
                      <div className="response-tools" aria-label="Response actions">
                        <button
                          type="button"
                          className={copiedMsgId === message.id ? 'is-copied' : ''}
                          title={copiedMsgId === message.id ? t('copiedToClipboard') : t('copyResponse')}
                          aria-label={copiedMsgId === message.id ? t('copiedToClipboard') : t('copyResponse')}
                          onClick={() => copySingleResponse(message.id, message.text)}
                        >
                          {copiedMsgId === message.id ? (
                            <Check size={18} strokeWidth={1.9} className="copied-check-icon" />
                          ) : (
                            <Copy size={18} strokeWidth={1.75} />
                          )}
                        </button>
                        {message.feedback !== 'dislike' && (
                          <button
                            type="button"
                            className={message.feedback === 'like' ? 'is-liked' : ''}
                            title={t('likeResponse')}
                            aria-label={t('likeResponse')}
                            onClick={() => setActiveFeedbackModal({ messageId: message.id, type: 'like' })}
                          >
                            <ThumbsUp
                              size={18}
                              strokeWidth={1.75}
                              fill={message.feedback === 'like' ? 'currentColor' : 'none'}
                            />
                          </button>
                        )}
                        {message.feedback !== 'like' && (
                          <button
                            type="button"
                            className={message.feedback === 'dislike' ? 'is-active' : ''}
                            title={t('dislikeResponse')}
                            aria-label={t('dislikeResponse')}
                            onClick={() => setActiveFeedbackModal({ messageId: message.id, type: 'dislike' })}
                          >
                            <ThumbsDown
                              size={18}
                              strokeWidth={1.75}
                              fill={message.feedback === 'dislike' ? 'currentColor' : 'none'}
                            />
                          </button>
                        )}
                        <button
                          type="button"
                          className={`response-speaker-btn ${speakingMessageId === message.id ? 'is-speaking' : ''}`}
                          title={speakingMessageId === message.id ? t('stopReading') : t('readAloud')}
                          aria-label={speakingMessageId === message.id ? t('stopReading') : t('readAloud')}
                          onClick={() => toggleSpeakResponse(message.id, message.text)}
                        >
                          {speakingMessageId === message.id ? (
                            <Square size={15} fill="currentColor" className="speaking-square-icon" />
                          ) : (
                            <Volume2 size={18} strokeWidth={1.75} />
                          )}
                        </button>
                        <button
                          type="button"
                          title={t('shareResponse')}
                          aria-label={t('shareResponse')}
                          onClick={() => shareResponse(message)}
                        >
                          <Share2 size={18} strokeWidth={1.75} />
                        </button>

                        <div className="response-more-anchor">
                          <button
                            type="button"
                            className={`response-more-btn ${activeResponseMenu === message.id ? 'is-open' : ''}`}
                            title={t('moreActions')}
                            aria-label={t('moreActions')}
                            aria-expanded={activeResponseMenu === message.id}
                            onClick={(e) => toggleResponseMenu(message.id, e.currentTarget)}
                          >
                            <MoreVertical size={18} strokeWidth={1.85} />
                          </button>

                          {activeResponseMenu === message.id && (
                            <div
                              className="response-more-menu"
                              role="menu"
                              style={responseMenuStyle || undefined}
                            >
                              {message.timestamp && (
                                <div className="response-more-time">{message.timestamp}</div>
                              )}
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setActiveResponseMenu(null);
                                  setResponseMenuStyle(null);
                                  branchFrom(message.id);
                                }}
                              >
                                <GitBranch size={19} strokeWidth={2.1} />
                                <span>{t('branchNewChat')}</span>
                              </button>
                              <div className="response-more-divider" />
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setActiveResponseMenu(null);
                                  setResponseMenuStyle(null);
                                  regenerate(message.id);
                                }}
                              >
                                <RefreshCw size={19} strokeWidth={2.1} />
                                <span>{t('retry')}</span>
                              </button>
                              <div className="response-more-divider" />
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setActiveResponseMenu(null);
                                  setResponseMenuStyle(null);
                                  openWorkspaceModal('doc', message);
                                }}
                              >
                                <FileText size={19} strokeWidth={2.1} />
                                <span>{t('exportInDoc')}</span>
                              </button>
                              <div className="response-more-divider" />
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setActiveResponseMenu(null);
                                  setResponseMenuStyle(null);
                                  openWorkspaceModal('gmail', message);
                                }}
                              >
                                <Mail size={19} strokeWidth={2.1} />
                                <span>{t('draftInGmail')}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </>

                ) : (
                  <div className="user-message-wrap">
                    <div
                      className={!message.text && (
                        (Array.isArray(message.attachments) && message.attachments.some(a => a.dataUrl?.startsWith('data:image') || a.type?.startsWith('image/'))) ||
                        (message.attachmentData && (message.attachmentType?.startsWith('image/') || message.attachmentData.startsWith('data:image/')))
                      ) ? "user-bubble-image-only" : "user-bubble"}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setActiveUserMenu(message.id);
                      }}
                      onTouchStart={() => {
                        clearTimeout(longPressTimer.current);
                        longPressTimer.current = setTimeout(() => setActiveUserMenu(message.id), 460);
                      }}
                      onTouchMove={() => clearTimeout(longPressTimer.current)}
                      onTouchCancel={() => clearTimeout(longPressTimer.current)}
                      onTouchEnd={() => clearTimeout(longPressTimer.current)}
                    >
                      {message.text && (
                        <p>
                          {chatSearchOpen && chatSearchQuery.trim()
                            ? renderHighlightedUserText(message.text, chatSearchQuery.trim())
                            : message.text}
                        </p>
                      )}
                      {Array.isArray(message.attachments) && message.attachments.length > 0 ? (
                        <div className="attached-media-grid" style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '6px',
                          marginTop: message.text ? '8px' : '0'
                        }}>
                          {message.attachments.map((att, idx) => (
                            att.dataUrl && (att.type?.startsWith('image/') || att.dataUrl.startsWith('data:image/')) ? (
                              <div key={idx} className="attached-image-card" style={{ border: 'none', background: 'transparent', padding: 0 }}>
                                <img
                                  src={att.dataUrl}
                                  alt=""
                                  style={{
                                    maxWidth: message.attachments.length === 1 ? '240px' : '140px',
                                    maxHeight: message.attachments.length === 1 ? '320px' : '140px',
                                    borderRadius: '14px',
                                    objectFit: 'cover',
                                    display: 'block',
                                    border: 'none',
                                    boxShadow: '0 2px 8px rgba(0,0,0,0.12)'
                                  }}
                                />
                              </div>
                            ) : (
                              <div key={idx} className="attached-file" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 10px', background: 'rgba(0,0,0,0.18)', borderRadius: '8px', fontSize: '12px' }}>
                                {att.type?.startsWith('video/') ? <Video size={15} /> : <Folder size={15} />}
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{att.name}</span>
                              </div>
                            )
                          ))}
                        </div>
                      ) : (
                        message.attachment && (
                          message.attachmentData && (message.attachmentType?.startsWith('image/') || message.attachmentData.startsWith('data:image/')) ? (
                            <div className="attached-image-card" style={{ border: 'none', background: 'transparent', padding: 0 }}>
                              <img
                                src={message.attachmentData}
                                alt=""
                                style={{
                                  maxWidth: '240px',
                                  maxHeight: '320px',
                                  borderRadius: '14px',
                                  objectFit: 'cover',
                                  display: 'block',
                                  border: 'none',
                                  boxShadow: '0 2px 8px rgba(0,0,0,0.12)'
                                }}
                              />
                            </div>
                          ) : (
                            <div className="attached-file" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 10px', background: 'rgba(0,0,0,0.18)', borderRadius: '8px', marginBottom: '6px', fontSize: '12px' }}>
                              {message.attachmentType?.startsWith('video/') ? <Video size={15} /> : <Folder size={15} />}
                              <span>{message.attachment}</span>
                            </div>
                          )
                        )
                      )}
                    </div>
                    {activeUserMenu === message.id && (
                      <div className="user-message-menu" role="menu">
                        {formatUserMessageTime(message) && (
                          <div className="dropdown-menu-title user-message-menu-time">
                            {formatUserMessageTime(message)}
                          </div>
                        )}
                        <button
                          role="menuitem"
                          onClick={() => {
                            copySingleResponse(message.id, message.text || message.attachment || '');
                            setTimeout(() => setActiveUserMenu(null), 220);
                          }}
                        >
                          {copiedMsgId === message.id ? (
                            <>
                              <Check size={19} strokeWidth={2.1} style={{ color: '#10b981' }} />
                              <span>{t('copied')}</span>
                            </>
                          ) : (
                            <>
                              <Copy size={19} strokeWidth={2.1} />
                              <span>{t('copy')}</span>
                            </>
                          )}
                        </button>
                        <button
                          role="menuitem"
                          onClick={() => {
                            setActiveUserMenu(null);
                            setSelectTextModal({
                              text: (message.text || '').trim() || message.attachment || ''
                            });
                          }}
                        >
                          <FileText size={19} strokeWidth={2.1} />
                          <span>{t('selectText')}</span>
                        </button>
                        <button role="menuitem" onClick={() => editUserMessage(message)}>
                          <Pencil size={19} strokeWidth={2.1} />
                          <span>{t('editMessage')}</span>
                        </button>
                        <button
                          role="menuitem"
                          onClick={() => {
                            setActiveUserMenu(null);
                            shareUserPrompt(message);
                          }}
                        >
                          <Share2 size={19} strokeWidth={2.1} />
                          <span>{t('sharePrompt')}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </article>
            ))}
            <div ref={messagesEndRef} style={{ height: 1 }} />
          </div>
        )}
      </section>

      {/* COMPOSER */}
      <div className="composer-wrap">
        {attachments.length > 0 && (
          <div className="composer-attachments-bar" style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            overflowX: 'auto',
            padding: '6px 4px 10px',
            marginBottom: '4px',
            maxWidth: '100%',
            scrollbarWidth: 'thin'
          }}>
            {attachments.map((att) => (
              <div
                key={att.id}
                className="square-attachment-card"
                style={{
                  position: 'relative',
                  width: '68px',
                  height: '68px',
                  borderRadius: '14px',
                  flexShrink: 0,
                  background: 'var(--surface-active, #f1f5f9)',
                  border: '1px solid var(--border-color, #cbd5e1)',
                  boxShadow: '0 3px 10px rgba(0,0,0,0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'visible'
                }}
              >
                {att.isImage && att.preview ? (
                  <>
                    <img
                      src={att.preview}
                      alt="attachment preview"
                      style={{
                        width: '100%',
                        height: '100%',
                        borderRadius: '13px',
                        objectFit: 'cover',
                        display: 'block'
                      }}
                    />
                    {att.compressed && (
                      <span
                        title={`Original: ${(att.originalSize / 1024 / 1024).toFixed(2)}MB | Ultra Compressed: ${(att.size / 1024).toFixed(0)}KB (${att.percentSaved || 85}% smaller)`}
                        style={{
                          position: 'absolute',
                          bottom: '3px',
                          left: '3px',
                          background: 'rgba(16, 185, 129, 0.92)',
                          color: '#ffffff',
                          fontSize: '8px',
                          fontWeight: 700,
                          padding: '1.5px 4px',
                          borderRadius: '5px',
                          backdropFilter: 'blur(2px)',
                          lineHeight: 1,
                          pointerEvents: 'none',
                          boxShadow: '0 1px 4px rgba(0,0,0,0.2)'
                        }}
                      >
                        ⚡{(att.size / 1024).toFixed(0)}K
                      </span>
                    )}
                  </>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px', color: '#64748b' }}>
                    {att.type?.startsWith('video/') ? <Video size={22} /> : <Folder size={22} />}
                    <span style={{ fontSize: '9px', fontWeight: 600, maxWidth: '58px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {att.name?.split('.').pop()?.toUpperCase() || 'FILE'}
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => removeAttachment(att.id)}
                  style={{
                    position: 'absolute',
                    top: '-6px',
                    right: '-6px',
                    width: '20px',
                    height: '20px',
                    borderRadius: '50%',
                    background: '#0f172a',
                    color: '#ffffff',
                    border: '1.5px solid #ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    zIndex: 10,
                    boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
                    padding: 0
                  }}
                  aria-label="Remove image"
                >
                  <X size={12} strokeWidth={2.5} />
                </button>
              </div>
            ))}
            {attachments.length < 10 && (
              <div style={{
                fontSize: '11px',
                fontWeight: 600,
                color: 'var(--text-secondary, #64748b)',
                padding: '0 6px',
                flexShrink: 0
              }}>
                ({attachments.length}/10)
              </div>
            )}
          </div>
        )}

        {artifactMode && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '3px 8px',
              borderRadius: '6px',
              background: 'rgba(37, 99, 235, 0.08)',
              border: '1px solid rgba(37, 99, 235, 0.25)',
              color: '#2563eb',
              fontSize: '11.5px',
              fontWeight: 500,
              marginBottom: '6px',
              userSelect: 'none'
            }}
          >
            <Layers size={13} style={{ color: '#2563eb' }} />
            <span style={{ fontWeight: 600 }}>{t('artifacts')}</span>
            <span style={{
              fontSize: '10.5px',
              padding: '1px 5px',
              borderRadius: '4px',
              background: 'rgba(37, 99, 235, 0.12)',
              color: '#1d4ed8',
              textTransform: 'capitalize'
            }}>
              {artifactSubMode}
            </span>
            <button
              type="button"
              onClick={() => {
                const modes = ['default', 'shadcnui', 'custom'];
                const nextIdx = (modes.indexOf(artifactSubMode) + 1) % modes.length;
                setArtifactSubMode(modes[nextIdx]);
              }}
              title="Change Artifact Mode (Default / Shadcn UI / Custom)"
              style={{
                border: 'none',
                background: 'transparent',
                color: '#2563eb',
                cursor: 'pointer',
                fontSize: '10.5px',
                padding: '1px 4px',
                textDecoration: 'underline'
              }}
            >
              {t('switchLabel')}
            </button>
            <button
              type="button"
              onClick={() => setArtifactMode(false)}
              title={t('turnOffArtifacts')}
              style={{
                border: 'none',
                background: 'transparent',
                color: '#64748b',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                padding: '2px',
                marginLeft: '2px'
              }}
            >
              <X size={12} />
            </button>
          </div>
        )}

        {voiceNotice && (
          <div className="voice-notice-pill" role="status">
            <span>{voiceNotice}</span>
            <button type="button" aria-label={t('close')} onClick={() => setVoiceNotice('')}>
              <X size={13} />
            </button>
          </div>
        )}

        <form className={`composer ${isListening ? 'is-voice-listening' : ''} ${(isComposerMultiline || isListening) ? 'is-multiline' : 'is-compact-pill'}`} onSubmit={handleSend}>
          {isListening && (
            <div className="voice-waveform-strip" aria-label="Voice recording wavelength">
              {voiceLevels.map((lvl, idx) => {
                const isEdge = idx < 3 || idx >= WAVE_BAR_COUNT - 5;
                const activeScale = isEdge ? lvl * 0.45 : lvl;
                const barHeight = Math.round(6 + activeScale * 22);
                const isActiveBar = !isEdge && (activeScale > 0.07 || idx >= 3 && idx < WAVE_BAR_COUNT - 5);
                return (
                  <span
                    key={idx}
                    className={`voice-wave-bar ${isActiveBar ? 'is-active' : 'is-edge'}`}
                    style={{
                      height: `${barHeight}px`,
                      opacity: isEdge ? 0.35 + activeScale * 0.35 : 0.72 + activeScale * 0.28
                    }}
                  />
                );
              })}
            </div>
          )}

          <textarea
            ref={inputRef}
            className={isListening && !draft.trim() ? 'is-voice-hidden-placeholder' : ''}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={isListening ? '' : t('messagePlaceholder')}
            rows={1}
          />

          <div className="composer-tools">
            {!isListening && (
              <div className="menu-anchor attach-anchor">
                <button
                  type="button"
                  className={`plus-button ${attachOpen || projectPickerOpen ? 'is-open' : ''}`}
                  aria-label={t('addAttachment')}
                  onClick={() => {
                    if (projectPickerOpen) {
                      setProjectPickerOpen(false);
                    } else {
                      setAttachOpen((v) => !v);
                    }
                  }}
                >
                  <Plus size={22} strokeWidth={2.2} />
                </button>
                {!isComposerExpanded && attachOpen && (
                  <div className="attachment-menu">
                    <button
                      type="button"
                      onClick={() => {
                        setAttachOpen(false);
                        setArtifactMode((v) => !v);
                      }}
                      style={{
                        background: artifactMode ? 'rgba(37, 99, 235, 0.1)' : undefined,
                        color: artifactMode ? '#2563eb' : undefined,
                        fontWeight: artifactMode ? 600 : undefined,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        width: '100%'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                        <Layers size={19} strokeWidth={2.1} style={artifactMode ? { color: '#2563eb' } : undefined} />
                        <span>{t('artifacts')}</span>
                      </div>
                      {artifactMode && (
                        <span style={{
                          fontSize: '10px',
                          padding: '1px 5px',
                          borderRadius: '4px',
                          background: '#2563eb',
                          color: '#ffffff',
                          fontWeight: 700
                        }}>
                          ON
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setAttachOpen(false);
                        setSavedProjects(getLibraryProjects(userKey));
                        setProjectPickerOpen(true);
                      }}
                    >
                      <FolderKanban size={19} strokeWidth={2.1} />
                      <span>{t('project')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAttachOpen(false);
                        cameraRef.current?.click();
                      }}
                    >
                      <Camera size={19} strokeWidth={2.1} />
                      <span>{t('camera')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAttachOpen(false);
                        galleryRef.current?.click();
                      }}
                    >
                      <Images size={19} strokeWidth={2.1} />
                      <span>{t('gallery')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAttachOpen(false);
                        videoRef.current?.click();
                      }}
                    >
                      <Video size={19} strokeWidth={2.1} />
                      <span>{t('video')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAttachOpen(false);
                        fileRef.current?.click();
                      }}
                    >
                      <Folder size={19} strokeWidth={2.1} />
                      <span>{t('files')}</span>
                    </button>
                  </div>
                )}
                {!isComposerExpanded && projectPickerOpen && (
                  <div className="project-select-popup" onClick={(e) => e.stopPropagation()}>
                    <div className="project-select-header">{t('selectYourProject')}</div>
                    <div className="project-select-divider" />
                    <div className="project-select-list">
                      {savedProjects.map((proj) => {
                        const isSelected =
                          (proj.id && currentConv?.activeProject?.id === proj.id) ||
                          (proj.folderName && currentConv?.activeProject?.folderName === proj.folderName);
                        return (
                          <button
                            key={proj.id}
                            type="button"
                            className={`project-select-item ${isSelected ? 'is-selected' : ''}`}
                            onClick={() => handleSelectProjectInChat(proj)}
                          >
                            <Folder size={19} strokeWidth={2} />
                            <span>{proj.name}</span>
                            {isSelected && <Check size={16} className="project-select-check" />}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        className="project-select-item project-select-new-btn"
                        onClick={() => {
                          setProjectPickerOpen(false);
                          setNewProjName('');
                          setNewProjDesc('');
                          setCreateProjectModalOpen(true);
                        }}
                      >
                        <FolderPlus size={19} strokeWidth={2} />
                        <span>{t('newProject')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="composer-spacer" />

            {!isListening && (
              <>
                {/* Model Speed & Reasoning Mode Popup Selector */}
                <div className="menu-anchor mode-anchor">
                  <button
                    type="button"
                    className={`mode-button ${modeMenuOpen ? 'is-open' : ''}`}
                    aria-label={activeMode.label}
                    title={activeMode.label}
                    onClick={() => setModeMenuOpen((v) => !v)}
                  >
                    <span className="mode-button-label">{activeMode.label}</span>
                  </button>

                  {modeMenuOpen && (
                    <div className="mode-popup-menu">
                      {MODES.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          className={`mode-option-btn ${reasoningMode === m.id ? 'is-selected' : ''}`}
                          onClick={() => handleSelectMode(m.id)}
                        >
                          <span className="mode-option-name">{m.label}</span>
                          {reasoningMode === m.id && <Check size={16} className="mode-check" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Expand Editor Button (shown when input grows multi-line) */}
                {canExpandComposer && (
                  <button
                    type="button"
                    className="composer-expand-button"
                    aria-label={t('expandEditor')}
                    title={t('expandEditor')}
                    onClick={() => setIsComposerExpanded(true)}
                  >
                    <Maximize2 size={17} />
                  </button>
                )}

                {/* Mic Button for Speech-to-Text */}
                <button
                  type="button"
                  className="mic-button"
                  aria-label={t('speakToType')}
                  title={t('speakToType')}
                  onClick={toggleListening}
                >
                  <Mic size={18} />
                </button>
              </>
            )}

            {isListening && (
              <button
                type="button"
                className="voice-stop-pill"
                aria-label={t('stopListening')}
                title={t('stopListening')}
                onClick={stopListening}
              >
                <Square size={12} fill="currentColor" />
              </button>
            )}

            <button
              type={isGenerating ? "button" : "submit"}
              className={`send-button ${isGenerating ? 'is-generating-square' : ''} ${isListening ? 'is-listening-send' : ''}`}
              aria-label={isGenerating ? t('aiGenerating') : t('sendMessage')}
              disabled={!isGenerating && !isListening && (!draft.trim() && attachments.length === 0)}
            >
              {isGenerating ? (
                <Square size={13} fill="currentColor" />
              ) : (
                <SendIcon size={19} />
              )}
            </button>
          </div>
        </form>

      </div>

      <input
        ref={fileRef}
        type="file"
        multiple
        accept="image/*,.pdf,.txt,.md,.csv,.rtf,.doc,.docx,.xls,.xlsx,.ods,.ppt,.pptx,.zip,.json,.xml,.yaml,.yml,.sql,.sh,.py,.java,.c,.cpp,.h,.php,.js,.jsx,.ts,.tsx,.css,.html,.htm,.svg,.mmd,.env,.log,.ini,.toml"
        style={{ display: 'none' }}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            processSelectedFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: 'none' }}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            processSelectedFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />
      <input
        ref={galleryRef}
        type="file"
        multiple
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            processSelectedFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />
      <input
        ref={videoRef}
        type="file"
        multiple
        accept="video/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            processSelectedFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />
      </div>

      {isComposerExpanded && (
        <div
          className="composer-expanded-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Expanded message editor"
        >
          <div className="composer-expanded-top">
            <textarea
              ref={expandedInputRef}
              className="composer-expanded-textarea"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={t('messagePlaceholder')}
            />
            <button
              type="button"
              className="composer-collapse-button"
              aria-label={t('collapseEditor')}
              title={t('collapseEditor')}
              onClick={() => setIsComposerExpanded(false)}
            >
              <Minimize2 size={20} />
            </button>
          </div>

          {attachments.length > 0 && (
            <div className="composer-expanded-attachments">
              {attachments.map((att) => (
                <div key={att.id} className="composer-expanded-att-chip">
                  {att.isImage && att.preview ? (
                    <img src={att.preview} alt={att.name || 'attachment'} className="composer-expanded-att-thumb" />
                  ) : att.type?.startsWith('video/') ? (
                    <Video size={15} />
                  ) : (
                    <Folder size={15} />
                  )}
                  <span>{att.name}</span>
                  <button
                    type="button"
                    aria-label="Remove attachment"
                    onClick={() => removeAttachment(att.id)}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="composer-expanded-bottom">
            <div className="menu-anchor attach-anchor">
              <button
                type="button"
                className={`plus-button composer-expanded-plus ${attachOpen || projectPickerOpen ? 'is-open' : ''}`}
                aria-label={t('addAttachment')}
                title={t('addAttachment')}
                onClick={() => {
                  if (projectPickerOpen) {
                    setProjectPickerOpen(false);
                  } else {
                    setAttachOpen((v) => !v);
                  }
                }}
              >
                <Plus size={23} strokeWidth={2.2} />
              </button>
              {attachOpen && (
                <div className="attachment-menu">
                  <button
                    type="button"
                    onClick={() => {
                      setAttachOpen(false);
                      setArtifactMode((v) => !v);
                    }}
                    style={{
                      background: artifactMode ? 'rgba(37, 99, 235, 0.1)' : undefined,
                      color: artifactMode ? '#2563eb' : undefined,
                      fontWeight: artifactMode ? 600 : undefined,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      width: '100%'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                      <Layers size={19} strokeWidth={2.1} style={artifactMode ? { color: '#2563eb' } : undefined} />
                      <span>{t('artifacts')}</span>
                    </div>
                    {artifactMode && (
                      <span style={{
                        fontSize: '10px',
                        padding: '1px 5px',
                        borderRadius: '4px',
                        background: '#2563eb',
                        color: '#ffffff',
                        fontWeight: 700
                      }}>
                        ON
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setAttachOpen(false);
                      setSavedProjects(getLibraryProjects(userKey));
                      setProjectPickerOpen(true);
                    }}
                  >
                    <FolderKanban size={19} strokeWidth={2.1} />
                    <span>{t('project')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAttachOpen(false);
                      cameraRef.current?.click();
                    }}
                  >
                    <Camera size={19} strokeWidth={2.1} />
                    <span>{t('camera')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAttachOpen(false);
                      galleryRef.current?.click();
                    }}
                  >
                    <Images size={19} strokeWidth={2.1} />
                    <span>{t('gallery')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAttachOpen(false);
                      videoRef.current?.click();
                    }}
                  >
                    <Video size={19} strokeWidth={2.1} />
                    <span>{t('video')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAttachOpen(false);
                      fileRef.current?.click();
                    }}
                  >
                    <Folder size={19} strokeWidth={2.1} />
                    <span>{t('files')}</span>
                  </button>
                </div>
              )}
              {projectPickerOpen && (
                <div className="project-select-popup" onClick={(e) => e.stopPropagation()}>
                  <div className="project-select-header">{t('selectYourProject')}</div>
                  <div className="project-select-divider" />
                  <div className="project-select-list">
                    {savedProjects.map((proj) => {
                      const isSelected =
                        (proj.id && currentConv?.activeProject?.id === proj.id) ||
                        (proj.folderName && currentConv?.activeProject?.folderName === proj.folderName);
                      return (
                        <button
                          key={proj.id}
                          type="button"
                          className={`project-select-item ${isSelected ? 'is-selected' : ''}`}
                          onClick={() => handleSelectProjectInChat(proj)}
                        >
                          <Folder size={19} strokeWidth={2} />
                          <span>{proj.name}</span>
                          {isSelected && <Check size={16} className="project-select-check" />}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      className="project-select-item project-select-new-btn"
                      onClick={() => {
                        setProjectPickerOpen(false);
                        setNewProjName('');
                        setNewProjDesc('');
                        setCreateProjectModalOpen(true);
                      }}
                    >
                      <FolderPlus size={19} strokeWidth={2} />
                      <span>{t('newProject')}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="composer-spacer" />

            <button
              type="button"
              className={`send-button composer-expanded-send ${isGenerating ? 'is-generating-square' : ''}`}
              aria-label={isGenerating ? t('aiGenerating') : t('sendMessage')}
              disabled={!isGenerating && (!draft.trim() && attachments.length === 0)}
              onClick={handleSend}
            >
              {isGenerating ? (
                <Square size={14} fill="currentColor" />
              ) : (
                <SendIcon size={21} />
              )}
            </button>
          </div>
        </div>
      )}

      {shareSheetData && (
        <div
          className="share-sheet-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={t('shareAndSave')}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShareSheetData(null);
          }}
        >
          <div className="share-sheet-card">
            <div className="share-sheet-header">
              <div>
                <h3>{t('shareAndSave')}</h3>
                <p>{shareSheetData.title}</p>
              </div>
              <button
                type="button"
                className="share-sheet-close"
                aria-label={t('close')}
                onClick={() => setShareSheetData(null)}
              >
                <X size={18} />
              </button>
            </div>

            {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
              <div className="share-sheet-native-row">
                <button
                  type="button"
                  className="share-sheet-primary-btn"
                  onClick={async () => {
                    try {
                      await navigator.share({ title: shareSheetData.title, text: shareSheetData.text });
                      setShareSheetData(null);
                    } catch {}
                  }}
                >
                  <Send size={17} />
                  <span>{t('sendViaApps')}</span>
                </button>
                <button
                  type="button"
                  className="share-sheet-primary-btn"
                  onClick={async () => {
                    try {
                      const file = new File([shareSheetData.text], shareSheetData.fileName, { type: 'text/plain' });
                      await navigator.share({ title: shareSheetData.title, text: shareSheetData.text, files: [file] });
                      setShareSheetData(null);
                    } catch {}
                  }}
                >
                  <Share2 size={17} />
                  <span>{t('saveSendFileApps')}</span>
                </button>
              </div>
            )}

            <div className="share-sheet-grid">
              <button
                type="button"
                className="share-sheet-action"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(shareSheetData.text);
                    setShareCopied(true);
                    setTimeout(() => setShareCopied(false), 1800);
                  } catch {}
                }}
              >
                {shareCopied ? <Check size={18} style={{ color: '#10b981' }} /> : <Copy size={18} />}
                <span>{shareCopied ? t('copiedBang') : t('copyText')}</span>
              </button>

              <button
                type="button"
                className="share-sheet-action"
                onClick={() => downloadShareFile(shareSheetData.text, shareSheetData.fileName, 'text/plain;charset=utf-8')}
              >
                <Download size={18} />
                <span>{t('saveTxt')}</span>
              </button>

              <button
                type="button"
                className="share-sheet-action"
                onClick={() => downloadShareFile(
                  shareSheetData.text,
                  shareSheetData.fileName.replace(/\.txt$/i, '.md'),
                  'text/markdown;charset=utf-8'
                )}
              >
                <FileText size={18} />
                <span>{t('saveMd')}</span>
              </button>

              <button
                type="button"
                className="share-sheet-action"
                onClick={() => {
                  setShareSheetData(null);
                  setTimeout(() => window.print?.(), 80);
                }}
              >
                <Printer size={18} />
                <span>{t('savePdfPrint')}</span>
              </button>
            </div>

            <div className="share-sheet-apps-label">{t('quickSend')}</div>
            <div className="share-sheet-apps-row">
              <a
                className="share-app-chip"
                href={`https://wa.me/?text=${encodeURIComponent(shareSheetData.text)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle size={17} />
                <span>WhatsApp</span>
              </a>
              <a
                className="share-app-chip"
                href={`https://t.me/share/url?url=${encodeURIComponent(' ')}&text=${encodeURIComponent(shareSheetData.text)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Send size={17} />
                <span>Telegram</span>
              </a>
              <a
                className="share-app-chip"
                href={`mailto:?subject=${encodeURIComponent(shareSheetData.title)}&body=${encodeURIComponent(shareSheetData.text)}`}
              >
                <Mail size={17} />
                <span>{t('emailApp')}</span>
              </a>
              <a
                className="share-app-chip"
                href={`sms:?body=${encodeURIComponent(shareSheetData.text)}`}
              >
                <MessageCircle size={17} />
                <span>{t('messagesApp')}</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {workspaceToast && (
        <div className="workspace-toast" role="status" aria-live="polite">
          {workspaceToast.status === 'loading' ? (
            <>
              <Loader2 size={16} className="workspace-spin" />
              <span>
                {workspaceToast.action === 'doc'
                  ? t('openingDocs')
                  : t('openingGmail')}
              </span>
            </>
          ) : (
            <>
              <CheckCircle2 size={16} style={{ color: '#10b981', flexShrink: 0 }} />
              <span>
                {workspaceToast.action === 'doc'
                  ? t('docReady')
                  : t('gmailSaved')}
              </span>
              {workspaceToast.url && (
                <a
                  className="workspace-toast-link"
                  href={workspaceToast.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setWorkspaceToast(null)}
                >
                  <span>{workspaceToast.action === 'doc' ? t('openDocs') : t('openGmail')}</span>
                  <ExternalLink size={14} />
                </a>
              )}
              <button
                type="button"
                className="workspace-toast-close"
                aria-label={t('close')}
                onClick={() => setWorkspaceToast(null)}
              >
                <X size={14} />
              </button>
            </>
          )}
        </div>
      )}

      {workspaceModal && (
        <div
          className="share-sheet-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={workspaceModal.action === 'doc' ? t('exportToDocs') : t('draftInGmailTitle')}
          onClick={(e) => {
            if (e.target === e.currentTarget && workspaceModal.step !== 'loading') {
              setWorkspaceModal(null);
            }
          }}
        >
          <div className="share-sheet-card workspace-modal-card">
            <div className="share-sheet-header">
              <div>
                <h3>
                  {workspaceModal.action === 'doc' ? t('exportToDocs') : t('draftInGmailTitle')}
                </h3>
                <p>{workspaceModal.title}</p>
              </div>
              {workspaceModal.step !== 'loading' && (
                <button
                  type="button"
                  className="share-sheet-close"
                  aria-label={t('close')}
                  onClick={() => setWorkspaceModal(null)}
                >
                  <X size={18} />
                </button>
              )}
            </div>

            {workspaceModal.error && (
              <div className="workspace-modal-alert" role="alert">
                <AlertCircle size={16} />
                <span>{workspaceModal.error}</span>
              </div>
            )}

            {(workspaceModal.step === 'auth' || workspaceNeedsAuth && workspaceModal.step !== 'success' && workspaceModal.step !== 'loading' && workspaceModal.step !== 'error') && (
              <div className="workspace-modal-body">
                <p className="workspace-modal-desc">
                  {workspaceModal.action === 'doc'
                    ? t('docsSignInDesc')
                    : t('gmailSignInDesc')}
                </p>
                <div className="workspace-gsi-wrap">
                  <button
                    type="button"
                    className="gsi-material-button"
                    disabled={isWorkspaceSigningIn}
                    onClick={handleWorkspaceGoogleSignIn}
                  >
                    <div className="gsi-material-button-state" />
                    <div className="gsi-material-button-content-wrapper">
                      <div className="gsi-material-button-icon">
                        <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                          <path fill="none" d="M0 0h48v48H0z" />
                        </svg>
                      </div>
                      <span className="gsi-material-button-contents">
                        {isWorkspaceSigningIn ? t('connecting') : t('signInGoogle')}
                      </span>
                      <span style={{ display: 'none' }}>{t('signInGoogle')}</span>
                    </div>
                  </button>
                </div>
              </div>
            )}

            {workspaceModal.step === 'error' && !workspaceNeedsAuth && (
              <div className="workspace-modal-body">
                {workspaceUser?.email && (
                  <div className="workspace-account-pill">
                    <span>{t('connectedAs')} <strong>{workspaceUser.email}</strong></span>
                    <button
                      type="button"
                      className="workspace-switch-btn"
                      onClick={async () => {
                        await signOutGoogleWorkspace();
                        setWorkspaceUser(null);
                        setWorkspaceNeedsAuth(true);
                        setWorkspaceModal((prev) => (prev ? { ...prev, step: 'auth', error: '' } : prev));
                      }}
                    >
                      {t('switchAccount')}
                    </button>
                  </div>
                )}
                <div className="workspace-modal-actions">
                  <button
                    type="button"
                    className="workspace-cancel-btn"
                    onClick={() => setWorkspaceModal(null)}
                  >
                    {t('cancel')}
                  </button>
                  <button
                    type="button"
                    className="workspace-confirm-btn"
                    onClick={executeWorkspaceAction}
                  >
                    {t('tryAgain')}
                  </button>
                </div>
              </div>
            )}

            <div className="workspace-fallback-row">
              {workspaceModal.action === 'doc' ? (
                <button
                  type="button"
                  className="workspace-fallback-btn"
                  onClick={() => {
                    exportResponseAsDoc(workspaceModal.message);
                    setWorkspaceModal(null);
                  }}
                >
                  <Download size={15} />
                  <span>{t('downloadDocOffline')}</span>
                </button>
              ) : (
                <a
                  className="workspace-fallback-btn"
                  href={getGmailDraftUrl(workspaceModal.message)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    if ((workspaceModal.message?.text || '').length > 1750) {
                      try { navigator.clipboard?.writeText(workspaceModal.message.text); } catch {}
                    }
                    setWorkspaceModal(null);
                  }}
                >
                  <ExternalLink size={15} />
                  <span>{t('openGmailCompose')}</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {selectTextModal && (
        <div
          className="select-text-screen"
          role="dialog"
          aria-modal="true"
          aria-label={t('selectText')}
        >
          <div className="select-text-header">
            <button
              type="button"
              className="select-text-back-btn"
              aria-label={t('back')}
              title={t('back')}
              onClick={() => setSelectTextModal(null)}
            >
              <ArrowLeft size={20} strokeWidth={2.1} />
            </button>
            <h2>{t('selectText')}</h2>
            <div className="select-text-header-spacer" aria-hidden="true" />
          </div>
          <div className="select-text-body">
            {selectTextModal.text}
          </div>
        </div>
      )}

      {createProjectModalOpen && (
        <div
          className="chat-project-modal-backdrop"
          onClick={() => setCreateProjectModalOpen(false)}
        >
          <div className="create-project-modal" onClick={(e) => e.stopPropagation()}>
            <h2>{t('createNewProject')}</h2>
            <form onSubmit={handleCreateProjectFromChat}>
              <div className="project-input-group">
                <label htmlFor="chat-proj-name">{t('projectName')}</label>
                <input
                  id="chat-proj-name"
                  type="text"
                  required
                  autoFocus
                  placeholder={t('enterProjectName')}
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                />
              </div>

              <div className="project-input-group">
                <label htmlFor="chat-proj-desc">{t('descriptionOptional')}</label>
                <textarea
                  id="chat-proj-desc"
                  placeholder={t('enterProjectDesc')}
                  rows={3}
                  value={newProjDesc}
                  onChange={(e) => setNewProjDesc(e.target.value)}
                />
              </div>

              <button
                type="submit"
                className="create-project-submit-btn"
                disabled={!newProjName.trim()}
              >
                {t('createProject')}
              </button>

              <button
                type="button"
                className="create-project-cancel-btn"
                onClick={() => setCreateProjectModalOpen(false)}
              >
                {t('cancel')}
              </button>
            </form>
          </div>
        </div>
      )}

      {activeArtifact && (
        <React.Suspense fallback={null}>
          <ArtifactsPanel
            artifact={activeArtifact}
            artifacts={conversationArtifacts}
            projectName={currentConv?.activeProject?.folderName || currentConv?.id || 'zuhali-project'}
            initialTab={artifactInitialTab}
            onInitialTabConsumed={() => setArtifactInitialTab(null)}
            pendingTerminalCommand={pendingTerminalCommand}
            onConsumePendingTerminalCommand={() => setPendingTerminalCommand('')}
            onSandboxFilesUpdated={handleSandboxFilesUpdated}
            onSelectArtifact={(art) => setActiveArtifact(art)}
            onClose={closeArtifactPanel}
          />
        </React.Suspense>
      )}
    </div>
  );
}
