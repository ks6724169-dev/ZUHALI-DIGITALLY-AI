import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Search, X, MessageSquare } from 'lucide-react';
import { useChat } from '../../context/ChatContext';
import { useLanguage } from '../../context/LanguageContext';

function extractTimestampMs(conv) {
  if (conv?.updatedAt) {
    const parsed = Date.parse(conv.updatedAt);
    if (!Number.isNaN(parsed)) return parsed;
  }
  if (typeof conv?.id === 'string') {
    const match = conv.id.match(/(\d{10,13})/);
    if (match) {
      const num = Number(match[1]);
      if (!Number.isNaN(num)) {
        return match[1].length === 10 ? num * 1000 : num;
      }
    }
  }
  return Date.now();
}

function formatRelativeTime(timestampMs, t, isHindi) {
  const diffMs = Math.max(0, Date.now() - timestampMs);
  const diffMins = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMins < 5) return t('now');
  if (diffHours < 1) return isHindi ? `${diffMins} मि` : `${diffMins}m`;
  if (diffHours < 24) {
    const nowDay = new Date().toDateString();
    const itemDay = new Date(timestampMs).toDateString();
    return nowDay === itemDay ? (isHindi ? `${diffHours} घं` : `${diffHours}h`) : t('yesterday');
  }
  if (diffDays === 1) return t('yesterday');
  if (diffDays < 7) return isHindi ? `${diffDays} दि` : `${diffDays}d`;
  const weeks = Math.floor(diffDays / 7);
  if (weeks < 8) return isHindi ? `${weeks} स` : `${weeks}w`;
  const months = Math.floor(diffDays / 30);
  if (months < 12) return isHindi ? `${months} म` : `${months}mo`;
  return isHindi ? `${Math.floor(diffDays / 365)} व` : `${Math.floor(diffDays / 365)}y`;
}

function getMatchedSnippet(messages, queryLower) {
  if (!Array.isArray(messages) || !queryLower) return '';
  for (let i = messages.length - 1; i >= 0; i--) {
    const text = String(messages[i]?.text || '');
    const idx = text.toLowerCase().indexOf(queryLower);
    if (idx !== -1) {
      const start = Math.max(0, idx - 24);
      const end = Math.min(text.length, idx + queryLower.length + 52);
      const prefix = start > 0 ? '...' : '';
      const suffix = end < text.length ? '...' : '';
      return `${prefix}${text.slice(start, end).replace(/\s+/g, ' ').trim()}${suffix}`;
    }
  }
  return '';
}

export default function ChatSearchScreen({ onClose }) {
  const { conversations, messagesMap, selectChat } = useChat();
  const { t, isHindi } = useLanguage();
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 40);

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();

    const enriched = (conversations || []).map((conv) => {
      const ts = extractTimestampMs(conv);
      return {
        conv,
        ts,
        relativeTime: formatRelativeTime(ts, t, isHindi),
        snippet: q ? getMatchedSnippet(messagesMap?.[conv.id], q) : ''
      };
    });

    const filtered = q
      ? enriched.filter(({ conv, snippet }) => {
          const titleMatch = String(conv?.title || '').toLowerCase().includes(q);
          return titleMatch || Boolean(snippet);
        })
      : enriched;

    return filtered.sort((a, b) => b.ts - a.ts);
  }, [conversations, messagesMap, query, t, isHindi]);

  const handleSelectChat = (convId) => {
    selectChat(convId);
    onClose();
  };

  return (
    <section className="chat-search-screen" aria-label={t('searchChats')}>
      <div className="chat-search-list-wrap">
        <div className="chat-search-section-header">
          <span>{query.trim() ? t('results') : t('recent')}</span>
        </div>

        {items.length === 0 ? (
          <div className="chat-search-empty">
            <MessageSquare size={28} strokeWidth={1.7} />
            <p>{query.trim() ? t('noMatchingChats') : t('noRecentChatsYet')}</p>
          </div>
        ) : (
          <div className="chat-search-list">
            {items.map(({ conv, relativeTime, snippet }) => (
              <button
                key={conv.id}
                type="button"
                className="chat-search-row"
                onClick={() => handleSelectChat(conv.id)}
              >
                <span className="chat-search-row-icon">
                  <MessageSquare size={20} strokeWidth={1.8} />
                </span>
                <span className="chat-search-row-body">
                  <span className="chat-search-row-title">{conv.title || t('untitled')}</span>
                  {snippet && (
                    <span className="chat-search-row-snippet">{snippet}</span>
                  )}
                </span>
                <span className="chat-search-row-time">{relativeTime}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="chat-search-bottom-bar">
        <div className="chat-search-input-pill">
          <Search size={20} className="chat-search-input-icon" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchChats')}
          />
          {query && (
            <button
              type="button"
              className="chat-search-clear-btn"
              aria-label={t('closeSearch')}
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>

        <button
          type="button"
          className="chat-search-close-btn"
          aria-label={t('closeSearch')}
          title={t('close')}
          onClick={onClose}
        >
          <X size={22} />
        </button>
      </div>
    </section>
  );
}
