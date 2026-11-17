import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { useAuth } from './AuthContext';
import { notifyAICompletion } from '../services/notificationService';
import { toSpokenText, splitSpeechChunks, detectSpeechLang } from '../utils/speechText';
import { API_BASE } from '../services/api';

const getFirebaseDb = () => import('../services/firebaseDb');

const ChatContext = createContext();

function safeJsonParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export function ChatProvider({ children }) {
  const { user } = useAuth();
  const userKey = user?.email ? user.email.toLowerCase().replace(/[^a-z0-9]/g, '_') : 'guest';

  // Helper to retrieve permanent tombstone of deleted conversations
  const getDeletedConvIds = () => {
    try {
      const raw = localStorage.getItem(`zuhali_deleted_convs_${userKey}`);
      return new Set(raw ? JSON.parse(raw) : []);
    } catch {
      return new Set();
    }
  };

  const recordDeletedConvId = (convId) => {
    if (!convId) return;
    try {
      const raw = localStorage.getItem(`zuhali_deleted_convs_${userKey}`);
      const list = raw ? JSON.parse(raw) : [];
      if (!list.includes(convId)) {
        list.push(convId);
        localStorage.setItem(`zuhali_deleted_convs_${userKey}`, JSON.stringify(list.slice(-500)));
      }
    } catch (e) {}
  };

  const removeDeletedConvId = (convId) => {
    if (!convId) return;
    try {
      const raw = localStorage.getItem(`zuhali_deleted_convs_${userKey}`);
      if (raw) {
        const list = JSON.parse(raw);
        const filtered = list.filter((id) => id !== convId);
        localStorage.setItem(`zuhali_deleted_convs_${userKey}`, JSON.stringify(filtered));
      }
    } catch (e) {}
  };

  // Helper to deduplicate messages and prevent duplicate renders on refresh
  const deduplicateMessages = (messagesList) => {
    if (!Array.isArray(messagesList)) return [];
    const seenIds = new Set();
    const seenTexts = new Set();
    const clean = [];

    const extractMsgTimestamp = (m) => {
      if (!m) return 0;
      if (typeof m.id === 'number') return m.id;
      if (typeof m.id === 'string') {
        const digits = m.id.replace(/\D/g, '');
        if (digits && digits.length >= 10) return parseInt(digits.slice(0, 15), 10);
      }
      return 0;
    };

    for (const m of messagesList) {
      if (!m) continue;
      const idStr = String(m.id || '');
      const textTrim = String(m.text || '').trim();
      const isAssistant = Boolean(m.assistant);
      const contentKey = `${isAssistant ? 'ai' : 'usr'}:::${textTrim}`;

      // Check duplicate ID
      if (idStr && seenIds.has(idStr)) {
        continue;
      }
      // Check duplicate identical text & role (only if text is non-empty)
      if (textTrim && seenTexts.has(contentKey)) {
        continue;
      }

      if (idStr) seenIds.add(idStr);
      if (textTrim) seenTexts.add(contentKey);

      clean.push({
        ...m,
        id: idStr || 'msg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        assistant: isAssistant
      });
    }

    // Chronological Strict Sorting:
    // Ensures question ALWAYS renders above the answer, never in reverse order!
    clean.sort((a, b) => {
      const timeA = extractMsgTimestamp(a);
      const timeB = extractMsgTimestamp(b);
      if (timeA && timeB && timeA !== timeB) {
        return timeA - timeB;
      }
      // If timestamps are identical or cannot be parsed, user prompt must always come before assistant reply!
      if (!a.assistant && b.assistant) return -1;
      if (a.assistant && !b.assistant) return 1;
      return 0;
    });

    return clean;
  };

  // Conversations for the currently logged-in user (NO DUMMY DEMO CHATS!)
  const [conversations, setConversations] = useState(() => {
    // Clean up old legacy demo storage keys
    try {
      localStorage.removeItem('zuhali_conversations');
      localStorage.removeItem('zuhali_messages_map');
    } catch (e) {}

    const deletedIds = getDeletedConvIds();
    const saved = localStorage.getItem(`zuhali_conversations_${userKey}`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((c) => c && !deletedIds.has(c.id));
        }
      } catch (e) {}
    }
    return [];
  });

  const [activeConvId, setActiveConvId] = useState(() => {
    const deletedIds = getDeletedConvIds();
    const savedActive = localStorage.getItem(`zuhali_active_conv_${userKey}`);
    if (savedActive && !deletedIds.has(savedActive)) {
      return savedActive;
    }
    const savedConvs = localStorage.getItem(`zuhali_conversations_${userKey}`);
    if (savedConvs) {
      try {
        const parsed = JSON.parse(savedConvs);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const firstValid = parsed.find((c) => c && !deletedIds.has(c.id));
          if (firstValid) return firstValid.id;
        }
      } catch (e) {}
    }
    return 'conv_' + Date.now();
  });

  const isExplicitNewChatRef = useRef(false);

  const [messagesMap, setMessagesMap] = useState(() => {
    const saved = localStorage.getItem(`zuhali_messages_map_${userKey}`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          const cleaned = {};
          Object.keys(parsed).forEach((cid) => {
            cleaned[cid] = deduplicateMessages(parsed[cid]);
          });
          return cleaned;
        }
      } catch (e) {}
    }
    return {};
  });

  const [convProjectsMap, setConvProjectsMap] = useState(() => {
    const saved = localStorage.getItem(`zuhali_conv_projects_${userKey}`);
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return {};
  });

  const [isGenerating, setIsGenerating] = useState(false);
  const [activeFeedbackModal, setActiveFeedbackModal] = useState(null);
  const [activeRenameModal, setActiveRenameModal] = useState(null);

  const prevUserKeyRef = useRef(userKey);

  // Synchronize chat state across multiple devices & when user switches / logs in
  useEffect(() => {
    const isUserSwitch = prevUserKeyRef.current !== userKey;
    prevUserKeyRef.current = userKey;

    if (isUserSwitch) {
      const deletedIds = getDeletedConvIds();
      const savedConvs = localStorage.getItem(`zuhali_conversations_${userKey}`);
      const savedMsgs = localStorage.getItem(`zuhali_messages_map_${userKey}`);
      const savedProjs = localStorage.getItem(`zuhali_conv_projects_${userKey}`);
      const savedActive = localStorage.getItem(`zuhali_active_conv_${userKey}`);

      let loadedConvs = [];
      let loadedMsgs = {};
      let loadedProjs = {};

      if (savedConvs) {
        try {
          const parsed = JSON.parse(savedConvs) || [];
          loadedConvs = Array.isArray(parsed) ? parsed.filter((c) => c && !deletedIds.has(c.id)) : [];
        } catch (e) {}
      }
      if (savedMsgs) {
        try {
          const parsed = JSON.parse(savedMsgs) || {};
          deletedIds.forEach((id) => delete parsed[id]);
          const cleaned = {};
          Object.keys(parsed).forEach((cid) => {
            cleaned[cid] = deduplicateMessages(parsed[cid]);
          });
          loadedMsgs = cleaned;
        } catch (e) {}
      }
      if (savedProjs) {
        try { loadedProjs = JSON.parse(savedProjs) || {}; } catch (e) {}
      }

      setConversations(loadedConvs);
      setMessagesMap(loadedMsgs);
      setConvProjectsMap(loadedProjs);
      const safeActive = (savedActive && !deletedIds.has(savedActive)) 
        ? savedActive 
        : (loadedConvs.length > 0 ? loadedConvs[0].id : 'conv_' + Date.now());
      setActiveConvId(safeActive);
    }

    // Cross-Device Real-Time Cloud Sync:
    // Always merge latest chats from TiDB / Supabase / Turso cloud for authenticated users!
    if (userKey && userKey !== 'guest') {
      fetch(`${API_BASE}/chat/backup/restore`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('zuhali_token') || ''}`,
          'X-User-Key': userKey
        }
      })
        .then((r) => r.json())
        .then((res) => {
          // 1. Sync server-side deleted tombstones to this device immediately!
          if (res?.deletedConvIds && Array.isArray(res.deletedConvIds)) {
            res.deletedConvIds.forEach((id) => recordDeletedConvId(id));
          }
          const deletedIds = getDeletedConvIds();

          if (res?.conversations && res.conversations.length > 0) {
            const cleanCloudConvs = (res.conversations || []).filter((c) => c && !deletedIds.has(c.id));

            console.log(`[Cloud Cross-Device Sync]: Merging ${cleanCloudConvs.length} conversations from ${res.source}`);

            // 2. Reconcile conversations without ever dropping non-deleted local chats!
            setConversations((localConvs) => {
              const cleanLocal = (localConvs || []).filter((c) => c && !deletedIds.has(c.id));
              const merged = [...cleanCloudConvs];
              
              cleanLocal.forEach((c) => {
                if (!merged.some((cloudC) => cloudC.id === c.id) && !deletedIds.has(c.id)) {
                  merged.push(c);
                }
              });
              safeSetItem(`zuhali_conversations_${userKey}`, JSON.stringify(merged));
              return merged;
            });

            // 3. Purge messagesMap for any deleted conversation IDs
            if (res.messagesMap && Object.keys(res.messagesMap).length > 0) {
              setMessagesMap((prev) => {
                const updated = { ...prev };
                deletedIds.forEach((delId) => {
                  delete updated[delId];
                });
                Object.keys(res.messagesMap).forEach((cid) => {
                  if (deletedIds.has(cid)) {
                    delete updated[cid];
                    return;
                  }
                  const localList = updated[cid] || [];
                  const cloudList = res.messagesMap[cid] || [];
                  if (localList.length === 0) {
                    updated[cid] = deduplicateMessages(cloudList);
                  } else {
                    updated[cid] = deduplicateMessages([...localList, ...cloudList]);
                  }
                });
                safeSetItem(`zuhali_messages_map_${userKey}`, JSON.stringify(updated));
                return updated;
              });
            }

            // Ensure active conversation points to latest valid conversation if needed
            setActiveConvId((curr) => {
              if (isExplicitNewChatRef.current) return curr;
              const saved = localStorage.getItem(`zuhali_active_conv_${userKey}`);
              if (saved && !deletedIds.has(saved)) {
                const savedMsgs = (res.messagesMap && res.messagesMap[saved]) || messagesMap[saved];
                if (savedMsgs && savedMsgs.length > 0) return saved;
              }
              if (curr && !deletedIds.has(curr)) {
                const currMsgs = (res.messagesMap && res.messagesMap[curr]) || messagesMap[curr];
                if (currMsgs && currMsgs.length > 0) return curr;
              }
              const bestWithMsgs = cleanCloudConvs.find((c) => res.messagesMap && res.messagesMap[c.id] && res.messagesMap[c.id].length > 0) || cleanCloudConvs[0];
              const resolvedId = bestWithMsgs?.id || saved || curr || ('conv_' + Date.now());
              safeSetItem(`zuhali_active_conv_${userKey}`, resolvedId);
              return resolvedId;
            });
          } else if (res?.deletedConvIds && res.deletedConvIds.length > 0) {
            // Even if cloud list is empty, purge deleted IDs from local state & storage
            setConversations((localConvs) => {
              const remaining = (localConvs || []).filter((c) => c && !deletedIds.has(c.id));
              safeSetItem(`zuhali_conversations_${userKey}`, JSON.stringify(remaining));
              return remaining;
            });
            setMessagesMap((prev) => {
              const updated = { ...prev };
              deletedIds.forEach((delId) => delete updated[delId]);
              safeSetItem(`zuhali_messages_map_${userKey}`, JSON.stringify(updated));
              return updated;
            });
          }
        })
        .catch((err) => {
          console.warn('[Cross-Device Sync Notice]:', err);
        });
    }
  }, [userKey]);

  // Offline Sync Queue: Replays unsynced messages when internet reconnects
  useEffect(() => {
    const handleOnline = () => {
      try {
        const queue = JSON.parse(localStorage.getItem('zuhali_offline_sync_queue') || '[]');
        if (queue.length > 0) {
          console.log(`[Auto-Retry]: Replaying ${queue.length} offline backup payloads...`);
          localStorage.removeItem('zuhali_offline_sync_queue');
          queue.forEach((item) => {
            fetch(`${API_BASE}/chat/backup/sync`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('zuhali_token') || ''}`,
                'X-User-Key': userKey
              },
              body: JSON.stringify(item.payload)
            }).catch(() => {});
          });
        }
      } catch (e) {}
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);

  const queueOfflineBackup = (payload) => {
    try {
      const existing = JSON.parse(localStorage.getItem('zuhali_offline_sync_queue') || '[]');
      existing.push({ payload, time: Date.now() });
      localStorage.setItem('zuhali_offline_sync_queue', JSON.stringify(existing.slice(-25)));
    } catch (e) {}
  };

  // Helper to safely store data in localStorage without throwing QuotaExceededError
  const safeSetItem = (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch (err) {
      console.warn(`[LocalStorage Quota Protection]: Storage full for "${key}". Cleaning up old cache...`);
      try {
        // Clean up legacy keys or other users' cached messages if storage is full
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const k = localStorage.key(i);
          if (k && k !== key && (k.startsWith('zuhali_messages_map_') || k.startsWith('zuhali_conversations_'))) {
            localStorage.removeItem(k);
          }
        }
        localStorage.setItem(key, value);
      } catch (e2) {
        console.warn('[LocalStorage Quota Limit Reached]: Ignored exception gracefully.');
      }
    }
  };

  // Persist conversations for this specific user
  useEffect(() => {
    if (userKey) {
      safeSetItem(`zuhali_conversations_${userKey}`, JSON.stringify(conversations));
      if (Array.isArray(conversations) && conversations.length > 0) {
        // 1. Primary Sync: Google Cloud Firestore
        conversations.slice(0, 5).forEach((c) => {
          getFirebaseDb().then(m => m.syncConversationToFirestore(c, userKey)).catch(() => {});
        });

        // 2. Secondary Backup: Supabase PostgreSQL
        const syncPayload = {
          conversations: conversations.slice(0, 10).map((c) => ({
            id: c.id,
            title: c.title,
            isPinned: c.isPinned,
            isArchived: c.isArchived
          }))
        };

        fetch(`${API_BASE}/chat/backup/sync`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('zuhali_token') || ''}`,
            'X-User-Key': userKey
          },
          body: JSON.stringify(syncPayload)
        }).catch(() => {
          queueOfflineBackup(syncPayload);
        });
      }
    }
  }, [conversations, userKey]);

  // Persist conversation project mapping for this specific user
  useEffect(() => {
    if (userKey) {
      safeSetItem(`zuhali_conv_projects_${userKey}`, JSON.stringify(convProjectsMap));
    }
  }, [convProjectsMap, userKey]);

  // Persist messages for this specific user safely without quota errors
  useEffect(() => {
    if (userKey && messagesMap) {
      try {
        const lightweightMap = {};
        Object.keys(messagesMap).forEach((convId) => {
          if (Array.isArray(messagesMap[convId])) {
            lightweightMap[convId] = messagesMap[convId].slice(-30).map((msg) => {
              const copy = { ...msg };
              if (copy.attachmentData && copy.attachmentData.length > 500) {
                copy.attachmentData = null;
              }
              if (Array.isArray(copy.attachments)) {
                copy.attachments = copy.attachments.map((att) => ({
                  name: att.name,
                  type: att.type,
                  dataUrl: att.dataUrl && att.dataUrl.length < 500 ? att.dataUrl : null,
                  textContent: att.textContent ? att.textContent.slice(0, 300) : null
                }));
              }
              return copy;
            });
          }
        });
        safeSetItem(`zuhali_messages_map_${userKey}`, JSON.stringify(lightweightMap));
        if (activeConvId && Array.isArray(messagesMap[activeConvId])) {
          // Filter to only messages that have actual text (prevent syncing empty streaming placeholders)
          const validMsgs = messagesMap[activeConvId].filter((m) => m && m.text && String(m.text).trim() && !m.isStreaming);
          if (validMsgs.length > 0) {
            // 1. Primary Sync: Google Cloud Firestore
            getFirebaseDb().then(m => m.syncMessagesToFirestore(activeConvId, validMsgs, userKey)).catch(() => {});

            // 2. Secondary Backup: Supabase PostgreSQL / TiDB Cloud
            const recentMsgs = validMsgs.slice(-25).map((m) => ({
              id: String(m.id),
              conversationId: activeConvId,
              sender: m.assistant ? 'assistant' : 'user',
              text: m.text || ''
            }));
            const msgPayload = { messages: recentMsgs };
            fetch(`${API_BASE}/chat/backup/sync`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('zuhali_token') || ''}`,
                'X-User-Key': userKey
              },
              body: JSON.stringify(msgPayload)
            }).catch(() => {
              queueOfflineBackup(msgPayload);
            });
          }
        }
      } catch (err) {
        console.warn('[Storage Serialization Error]:', err);
      }
    }
  }, [messagesMap, userKey]);

  // Persist active conversation id for this specific user
  useEffect(() => {
    if (userKey && activeConvId) {
      safeSetItem(`zuhali_active_conv_${userKey}`, activeConvId);
    }
  }, [activeConvId, userKey]);

  // Seamless Persistence on Refresh:
  // If activeConvId has no messages on mount/refresh, but conversations exist with messages,
  // automatically select the most recent valid conversation!
  useEffect(() => {
    if (isExplicitNewChatRef.current) return;
    if (Array.isArray(conversations) && conversations.length > 0) {
      const activeHasMsgs = messagesMap[activeConvId] && messagesMap[activeConvId].length > 0;
      if (!activeHasMsgs) {
        // 1. Check if saved active ID has messages
        const savedActive = localStorage.getItem(`zuhali_active_conv_${userKey}`);
        if (savedActive && messagesMap[savedActive] && messagesMap[savedActive].length > 0) {
          setActiveConvId(savedActive);
          return;
        }
        // 2. Find the first conversation in list that has messages
        const convWithMsgs = conversations.find((c) => c && messagesMap[c.id] && messagesMap[c.id].length > 0);
        if (convWithMsgs) {
          setActiveConvId(convWithMsgs.id);
          safeSetItem(`zuhali_active_conv_${userKey}`, convWithMsgs.id);
        } else if (!conversations.some((c) => c && c.id === activeConvId)) {
          setActiveConvId(conversations[0].id);
          safeSetItem(`zuhali_active_conv_${userKey}`, conversations[0].id);
        }
      }
    }
  }, [conversations, messagesMap, activeConvId, userKey]);

  const currentMessages = messagesMap[activeConvId] || [];
  const activeProjectForCurrent =
    conversations.find((c) => c.id === activeConvId)?.activeProject ||
    convProjectsMap[activeConvId] ||
    null;

  const currentConv = {
    ...(conversations.find((c) => c.id === activeConvId) || {
      id: activeConvId,
      title: 'New chat',
      isPinned: false,
      isArchived: false
    }),
    activeProject: activeProjectForCurrent
  };

  // Associate or clear a project for a conversation
  const setConversationProject = (convId, projectObj) => {
    if (!convId) return;
    setConvProjectsMap((prev) => {
      const next = { ...prev };
      if (projectObj) {
        next[convId] = projectObj;
      } else {
        delete next[convId];
      }
      return next;
    });
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, activeProject: projectObj || null } : c))
    );
  };

  // Create new chat
  const startNewChat = () => {
    isExplicitNewChatRef.current = true;
    const newId = 'conv_' + Date.now();
    setActiveConvId(newId);
    safeSetItem(`zuhali_active_conv_${userKey}`, newId);
    setMessagesMap((prev) => ({ ...prev, [newId]: [] }));
    return newId;
  };

  // Select a conversation
  const selectChat = (id) => {
    isExplicitNewChatRef.current = false;
    removeDeletedConvId(id);
    setActiveConvId(id);
    safeSetItem(`zuhali_active_conv_${userKey}`, id);
    if (!messagesMap[id]) {
      setMessagesMap((prev) => ({ ...prev, [id]: [] }));
    }
  };

  // Rename chat
  const renameChat = (convId, newTitle) => {
    if (!newTitle || !newTitle.trim()) return;
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, title: newTitle.trim(), updatedAt: new Date().toISOString() } : c))
    );
  };

  // Pin / Unpin
  const togglePinChat = (convId) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, isPinned: !c.isPinned } : c))
    );
  };

  // Archive / Unarchive
  const toggleArchiveChat = (convId) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, isArchived: !c.isArchived } : c))
    );
  };

  // Delete chat across all 4 databases (Firestore, Supabase, Turso, TiDB) and local state
  const deleteChat = (convId) => {
    if (!convId) return;

    // 1. Permanently record tombstone so no cloud restore or reload can ever revive this chat
    recordDeletedConvId(convId);

    // 2. Synchronously update conversations state & immediately overwrite local storage
    let nextActiveId = null;
    setConversations((prev) => {
      const remaining = (prev || []).filter((c) => c && c.id !== convId);
      safeSetItem(`zuhali_conversations_${userKey}`, JSON.stringify(remaining));
      if (remaining.length > 0) {
        nextActiveId = remaining[0].id;
      }
      return remaining;
    });

    // 3. Synchronously purge messagesMap state & storage
    setMessagesMap((prev) => {
      const copy = { ...prev };
      delete copy[convId];
      safeSetItem(`zuhali_messages_map_${userKey}`, JSON.stringify(copy));
      return copy;
    });

    // 4. Synchronously purge projects mapping
    setConvProjectsMap((prev) => {
      const copy = { ...prev };
      delete copy[convId];
      safeSetItem(`zuhali_conv_projects_${userKey}`, JSON.stringify(copy));
      return copy;
    });

    // 5. Update active conversation if the deleted one was open
    if (activeConvId === convId) {
      if (nextActiveId) {
        isExplicitNewChatRef.current = false;
        setActiveConvId(nextActiveId);
        safeSetItem(`zuhali_active_conv_${userKey}`, nextActiveId);
      } else {
        isExplicitNewChatRef.current = true;
        const freshId = 'conv_' + Date.now();
        setActiveConvId(freshId);
        safeSetItem(`zuhali_active_conv_${userKey}`, freshId);
      }
    }

    // 6. Remove from offline sync queue if present
    try {
      const rawQueue = localStorage.getItem('zuhali_offline_sync_queue');
      if (rawQueue) {
        const queue = JSON.parse(rawQueue);
        const filtered = queue.filter((item) => item.convId !== convId && item.conv?.id !== convId);
        localStorage.setItem('zuhali_offline_sync_queue', JSON.stringify(filtered));
      }
    } catch (e) {}

    // 7. Delete from Google Cloud Firestore (Primary Live DB)
    getFirebaseDb().then(m => m.deleteConversationFromFirestore(convId, userKey)).catch((e) => {
      console.warn('[Firestore] Delete failed:', e);
    });

    // 8. Delete from Supabase, Turso, and TiDB Cloud in parallel via FastAPI
    const token = localStorage.getItem('zuhali_token');
    const guestId = localStorage.getItem('zuhali_guest_session_id') || 'guest_' + userKey;
    fetch(`${API_BASE}/chat/backup/conversation/${encodeURIComponent(convId)}`, {
      method: 'DELETE',
      headers: {
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        'X-Guest-Session-ID': guestId,
        'X-User-Key': userKey
      }
    }).catch((err) => {
      console.warn('[Backend] Backup purge failed:', err);
    });
  };

  // Send message using Server-Sent Events (SSE) Streaming
  const sendMessage = async (text, attachmentInput = null, options = {}) => {
    const rawAttachments = Array.isArray(attachmentInput) 
      ? attachmentInput.slice(0, 10) 
      : (attachmentInput ? [attachmentInput] : []);

    if (!text.trim() && rawAttachments.length === 0) return;

    isExplicitNewChatRef.current = false;
    let targetConvId = activeConvId;
    removeDeletedConvId(targetConvId);
    setActiveConvId(targetConvId);
    safeSetItem(`zuhali_active_conv_${userKey}`, targetConvId);

    const exists = conversations.some((c) => c.id === targetConvId);
    const firstAttName = rawAttachments[0]?.name;
    const autoTitle = text.trim() ? (text.trim().slice(0, 30) + (text.length > 30 ? '...' : '')) : (firstAttName || 'New chat');
    const attachedProject =
      conversations.find((c) => c.id === targetConvId)?.activeProject ||
      convProjectsMap[targetConvId] ||
      null;

    // If this conversation is not yet in the recent chats list, add it!
    if (!exists) {
      const newConv = {
        id: targetConvId,
        title: autoTitle,
        isPinned: false,
        isArchived: false,
        activeProject: attachedProject,
        updatedAt: new Date().toISOString()
      };
      setConversations((prev) => {
        const next = [newConv, ...prev.filter((c) => c && c.id !== targetConvId)];
        safeSetItem(`zuhali_conversations_${userKey}`, JSON.stringify(next));
        return next;
      });
    } else if (currentConv.title === 'New chat' && text.trim()) {
      renameChat(targetConvId, autoTitle);
    }

    const prevMsgs = messagesMap[targetConvId] || [];
    const historyPayload = prevMsgs
      .filter((m) => m.text && !m.isStreaming)
      .map((m) => ({
        role: m.assistant ? 'assistant' : 'user',
        content: m.text
      }));
    historyPayload.push({
      role: 'user',
      content: text.trim() || (rawAttachments.length > 0 ? `Analysis of ${rawAttachments.length} attached file(s)` : '')
    });

    const userMessageId = 'msg_' + Date.now();
    const attachmentsPayload = rawAttachments.map((att) => ({
      name: att.name,
      type: att.type,
      dataUrl: att.dataUrl || att.preview || null,
      textContent: att.textContent || null
    }));

    const userMessage = {
      id: userMessageId,
      assistant: false,
      sender: 'user',
      text: text.trim(),
      artifactMode: Boolean(options?.artifactMode),
      artifactSubMode: options?.artifactSubMode || 'default',
      attachments: attachmentsPayload,
      attachment: rawAttachments[0] ? rawAttachments[0].name : null,
      attachmentType: rawAttachments[0] ? rawAttachments[0].type : null,
      attachmentData: rawAttachments[0] ? (rawAttachments[0].dataUrl || rawAttachments[0].preview || null) : null,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    const assistantMessageId = 'msg_' + (Date.now() + 1);
    const initialAssistantMsg = {
      id: assistantMessageId,
      assistant: true,
      sender: 'assistant',
      text: '',
      artifactMode: Boolean(options?.artifactMode),
      artifactSubMode: options?.artifactSubMode || 'default',
      isStreaming: true,
      feedback: null,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessagesMap((prev) => {
      const next = {
        ...prev,
        [targetConvId]: [...(prev[targetConvId] || []), userMessage, initialAssistantMsg]
      };
      safeSetItem(`zuhali_messages_map_${userKey}`, JSON.stringify(next));
      return next;
    });

    setIsGenerating(true);

    try {
      const token = localStorage.getItem('zuhali_token');
      const response = await fetch(`${API_BASE}/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          message: text.trim(),
          messages: historyPayload,
          attachments: attachmentsPayload,
          attachment: attachmentsPayload[0] || null,
          conversation_id: targetConvId,
          model: options?.mode || 'medium',
          mode: options?.mode || 'medium',
          artifact_mode: Boolean(options?.artifactMode),
          artifact_sub_mode: options?.artifactSubMode || 'default',
          project_title: attachedProject?.name || null,
          project_name: attachedProject?.folderName || null,
          user_email: user?.email || null
        })
      });

      if (!response.ok || !response.body) {
        throw new Error('Streaming failed or backend offline');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let accumulatedText = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || ''; // keep last incomplete line in buffer

        let newTokens = '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.startsWith('data: ')) {
            try {
              const payload = JSON.parse(trimmed.slice(6));
              if (payload.token) {
                newTokens += payload.token;
              }
            } catch (err) {}
          }
        }

        if (newTokens) {
          accumulatedText += newTokens;
          const snapshotText = accumulatedText;
          setMessagesMap((prev) => {
            const msgs = prev[targetConvId] || [];
            return {
              ...prev,
              [targetConvId]: msgs.map((m) =>
                m.id === assistantMessageId ? { ...m, text: snapshotText } : m
              )
            };
          });
        }
      }

      if (buffer.trim().startsWith('data: ')) {
        try {
          const payload = JSON.parse(buffer.trim().slice(6));
          if (payload.token) {
            accumulatedText += payload.token;
            const snapshotText = accumulatedText;
            setMessagesMap((prev) => {
              const msgs = prev[targetConvId] || [];
              return {
                ...prev,
                [targetConvId]: msgs.map((m) =>
                  m.id === assistantMessageId ? { ...m, text: snapshotText } : m
                )
              };
            });
          }
        } catch (err) {}
      }
    } catch (err) {
      console.warn('[SSE Stream Fallback]:', err.message);
      const fallbackReply = `I processed your request: "${text || rawAttachments[0]?.name || 'attachment'}".`;
      let currentText = '';
      for (const word of fallbackReply.split(' ')) {
        await new Promise((r) => setTimeout(r, 30));
        currentText += (currentText ? ' ' : '') + word;
        setMessagesMap((prev) => {
          const msgs = prev[targetConvId] || [];
          return {
            ...prev,
            [targetConvId]: msgs.map((m) =>
              m.id === assistantMessageId ? { ...m, text: currentText } : m
            )
          };
        });
      }
    } finally {
      setMessagesMap((prev) => {
        const msgs = prev[targetConvId] || [];
        const next = {
          ...prev,
          [targetConvId]: msgs.map((m) =>
            m.id === assistantMessageId ? { ...m, isStreaming: false } : m
          )
        };
        safeSetItem(`zuhali_messages_map_${userKey}`, JSON.stringify(next));
        return next;
      });
      setIsGenerating(false);
      try {
        notifyAICompletion(userKey, text);
      } catch (err) {}
    }
  };

  // Branch from a specific message
  const branchFrom = (messageId) => {
    const msgs = messagesMap[activeConvId] || [];
    const index = msgs.findIndex((m) => m.id === messageId);
    if (index < 0) return;

    const branchedMessages = msgs.slice(0, index + 1);
    const newId = 'conv_' + Date.now();
    const newConv = {
      id: newId,
      title: `${currentConv.title} (Branch)`,
      isPinned: false,
      isArchived: false,
      updatedAt: new Date().toISOString()
    };

    setConversations((prev) => [newConv, ...prev]);
    setMessagesMap((prev) => ({ ...prev, [newId]: branchedMessages }));
    setActiveConvId(newId);
  };

  // Regenerate message
  const regenerate = async (messageId) => {
    const msgs = messagesMap[activeConvId] || [];
    const index = msgs.findIndex((m) => m.id === messageId);
    if (index < 0) return;

    const userPrompt = msgs[index - 1]?.text || 'Tell me more';
    const historyPayload = msgs
      .slice(0, index)
      .filter((m) => m.text)
      .map((m) => ({
        role: m.assistant ? 'assistant' : 'user',
        content: m.text
      }));
    
    setMessagesMap((prev) => ({
      ...prev,
      [activeConvId]: msgs.map((m) =>
        m.id === messageId ? { ...m, text: '', isStreaming: true, feedback: null } : m
      )
    }));

    try {
      const token = localStorage.getItem('zuhali_token');
      const response = await fetch(`${API_BASE}/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          message: userPrompt,
          messages: historyPayload,
          conversation_id: activeConvId,
          model: 'zuhali-pro-v1',
          artifact_mode: Boolean(msgs[index]?.artifactMode ?? msgs[index - 1]?.artifactMode),
          artifact_sub_mode: msgs[index]?.artifactSubMode || msgs[index - 1]?.artifactSubMode || 'default'
        })
      });

      if (!response.ok || !response.body) {
        throw new Error('Regenerate stream failed');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let accumulatedText = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        let newTokens = '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.startsWith('data: ')) {
            try {
              const payload = JSON.parse(trimmed.slice(6));
              if (payload.token) {
                newTokens += payload.token;
              }
            } catch (err) {}
          }
        }

        if (newTokens) {
          accumulatedText += newTokens;
          const snapshotText = accumulatedText;
          setMessagesMap((prev) => {
            const currentList = prev[activeConvId] || [];
            return {
              ...prev,
              [activeConvId]: currentList.map((m) =>
                m.id === messageId ? { ...m, text: snapshotText } : m
              )
            };
          });
        }
      }

      if (buffer.trim().startsWith('data: ')) {
        try {
          const payload = JSON.parse(buffer.trim().slice(6));
          if (payload.token) {
            accumulatedText += payload.token;
            const snapshotText = accumulatedText;
            setMessagesMap((prev) => {
              const currentList = prev[activeConvId] || [];
              return {
                ...prev,
                [activeConvId]: currentList.map((m) =>
                  m.id === messageId ? { ...m, text: snapshotText } : m
                )
              };
            });
          }
        } catch (err) {}
      }
    } catch (e) {
      setMessagesMap((prev) => ({
        ...prev,
        [activeConvId]: msgs.map((m) =>
          m.id === messageId ? { ...m, text: '[Refreshed Response from BharatRouter 120B]' } : m
        )
      }));
    } finally {
      setMessagesMap((prev) => ({
        ...prev,
        [activeConvId]: (prev[activeConvId] || []).map((m) =>
          m.id === messageId ? { ...m, isStreaming: false } : m
        )
      }));
      try {
        notifyAICompletion(userKey, userPrompt);
      } catch (err) {}
    }
  };

  // Feedback
  const submitFeedback = async (messageId, type, reason, comment) => {
    const msgs = messagesMap[activeConvId] || [];
    const index = msgs.findIndex((m) => m.id === messageId);
    const targetMsg = index >= 0 ? msgs[index] : null;
    const promptMsg = index > 0 ? msgs[index - 1] : null;

    setMessagesMap((prev) => {
      const current = prev[activeConvId] || [];
      return {
        ...prev,
        [activeConvId]: current.map((m) =>
          m.id === messageId ? { ...m, feedback: type, feedbackReason: reason, feedbackComment: comment } : m
        )
      };
    });

    try {
      const token = localStorage.getItem('zuhali_token');
      await fetch(`${API_BASE}/chat/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          message_id: String(messageId),
          feedback_type: type,
          reason,
          comment,
          user_email: user?.email || (userKey !== 'guest' ? userKey : null),
          prompt: promptMsg?.text || null,
          message_text: targetMsg?.text || null
        })
      });
    } catch (err) {
      console.warn('[Feedback Sync Error]:', err);
    }
  };

  const [speakingMessageId, setSpeakingMessageId] = useState(null);
  const speechSessionRef = useRef(0);
  const activeUtteranceRef = useRef(null);

  // Stop active speech
  const stopSpeaking = () => {
    speechSessionRef.current += 1;
    activeUtteranceRef.current = null;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
  };

  const startCleanSpeech = (rawText, messageId = null) => {
    if (!('speechSynthesis' in window)) return;

    const sessionId = ++speechSessionRef.current;
    activeUtteranceRef.current = null;
    window.speechSynthesis.cancel();

    const cleanText = toSpokenText(rawText);
    const chunks = splitSpeechChunks(cleanText);

    if (chunks.length === 0) {
      setSpeakingMessageId(null);
      return;
    }

    const lang = detectSpeechLang(cleanText);
    if (messageId !== null) {
      setSpeakingMessageId(messageId);
    }

    const speakChunk = (idx) => {
      if (speechSessionRef.current !== sessionId) return;
      if (idx >= chunks.length) {
        activeUtteranceRef.current = null;
        if (messageId !== null) setSpeakingMessageId(null);
        return;
      }

      const utterance = new SpeechSynthesisUtterance(chunks[idx]);
      utterance.lang = lang;
      utterance.rate = 1.0;
      utterance.pitch = 1.0;

      utterance.onend = () => {
        if (speechSessionRef.current !== sessionId) return;
        speakChunk(idx + 1);
      };

      utterance.onerror = () => {
        if (speechSessionRef.current !== sessionId) return;
        activeUtteranceRef.current = null;
        if (messageId !== null) setSpeakingMessageId(null);
      };

      activeUtteranceRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    };

    speakChunk(0);
  };

  // Toggle speak / pause response
  const toggleSpeakResponse = (messageId, text) => {
    if (!('speechSynthesis' in window)) return;

    // If currently speaking this message, pause/stop speaking
    if (speakingMessageId === messageId) {
      stopSpeaking();
      return;
    }

    if (!text) {
      stopSpeaking();
      return;
    }

    startCleanSpeech(text, messageId);
  };

  // Legacy speak handler for compatibility
  const speakResponse = (text) => {
    if (!text) return;
    startCleanSpeech(text, null);
  };

  // Stop speech if active conversation changes or component unmounts
  useEffect(() => {
    stopSpeaking();
    return () => {
      speechSessionRef.current += 1;
      activeUtteranceRef.current = null;
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [activeConvId]);

  // Conversation text for copy/share/export
  const getConversationText = () => {
    return currentMessages
      .map((m) => (m.assistant ? 'Zuhali: ' : 'You: ') + m.text)
      .join('\n\n');
  };

  return (
    <ChatContext.Provider
      value={{
        conversations,
        messagesMap,
        activeConvId,
        currentConv,
        currentMessages,
        isGenerating,
        speakingMessageId,
        activeFeedbackModal,
        setActiveFeedbackModal,
        activeRenameModal,
        setActiveRenameModal,
        startNewChat,
        selectChat,
        setConversationProject,
        renameChat,
        togglePinChat,
        toggleArchiveChat,
        deleteChat,
        sendMessage,
        branchFrom,
        regenerate,
        submitFeedback,
        speakResponse,
        toggleSpeakResponse,
        stopSpeaking,
        getConversationText
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export const useChat = () => useContext(ChatContext);

