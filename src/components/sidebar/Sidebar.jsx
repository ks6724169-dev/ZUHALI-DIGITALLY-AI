import React, { useState, useRef, useEffect } from 'react';
import {
  Search, MessageSquare, Settings,
  CreditCard, CircleHelp, LogOut, Pin, FolderKanban, Folder,
  Pencil, Trash2
} from 'lucide-react';
import { useChat } from '../../context/ChatContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import NewChatIcon from '../common/NewChatIcon';
import ProfileIcon from '../common/ProfileIcon';

export default function Sidebar({
  isOpen,
  onClose,
  onOpenProfile,
  onOpenSettings,
  onOpenBilling,
  onOpenHelp,
  onOpenLibrary,
  onOpenProjects,
  onOpenSearch
}) {
  const {
    conversations,
    activeConvId,
    selectChat,
    startNewChat,
    setActiveRenameModal,
    togglePinChat,
    deleteChat
  } = useChat();
  const { user, logout } = useAuth();
  const { t } = useLanguage();

  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [longPressConvId, setLongPressConvId] = useState(null);
  const [showAllChats, setShowAllChats] = useState(false);

  const sidebarTouchStart = useRef(null);
  const longPressTimer = useRef(null);

  // Close popup menu on click outside
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (longPressConvId && !e.target.closest('.sidebar-chat-menu')) {
        setLongPressConvId(null);
      }
      if (profileMenuOpen && !e.target.closest('.chat-sidebar-profile-wrap')) {
        setProfileMenuOpen(false);
      }
    };

    if (longPressConvId || profileMenuOpen) {
      document.addEventListener('pointerdown', handleOutsideClick);
      document.addEventListener('click', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick);
      document.removeEventListener('click', handleOutsideClick);
    };
  }, [longPressConvId, profileMenuOpen]);

  if (!isOpen) return null;

  const filteredChats = conversations;
  const hasMoreChats = filteredChats.length > 5;
  const visibleChats = showAllChats ? filteredChats : filteredChats.slice(0, 5);

  return (
    <>
      <button
        className="sidebar-backdrop"
        aria-label={t('closeSidebar')}
        onClick={onClose}
      />
      <aside
        className="chat-sidebar"
        onTouchStart={(e) => { sidebarTouchStart.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (sidebarTouchStart.current !== null && sidebarTouchStart.current - e.changedTouches[0].clientX > 70) {
            onClose();
          }
          sidebarTouchStart.current = null;
        }}
      >
        <div
          className="chat-sidebar-brand"
          style={{ padding: '6px 4px 12px 11px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <span style={{ fontSize: '22px', fontWeight: 800, color: 'var(--text-primary, #0f172a)', letterSpacing: '-0.4px' }}>
            Rhynia
          </span>
          <button
            type="button"
            className="chat-sidebar-search-btn"
            aria-label={t('searchChats')}
            title={t('searchChats')}
            onClick={() => {
              onClose();
              onOpenSearch && onOpenSearch();
            }}
          >
            <Search size={21} />
          </button>
        </div>

        <nav className="chat-sidebar-actions" style={{ marginTop: '4px' }}>
          <button
            type="button"
            onClick={() => {
              startNewChat();
              onClose();
            }}
          >
            <NewChatIcon size={21} />
            <span>{t('newChat')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenLibrary();
              onClose();
            }}
          >
            <FolderKanban size={21} />
            <span>{t('library')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenProjects && onOpenProjects();
              onClose();
            }}
          >
            <Folder size={21} />
            <span>{t('projects')}</span>
          </button>
        </nav>

        <div className="chat-sidebar-section" style={{ marginTop: '14px' }}>
          <div className="chat-sidebar-section-label">{t('recentChats')}</div>
          <div className="chat-sidebar-recent">
            {filteredChats.length === 0 ? (
              <div style={{
                padding: '24px 12px',
                textAlign: 'center',
                color: 'var(--text-secondary, #94a3b8)',
                fontSize: '13px',
                lineHeight: '1.6'
              }}>
                <MessageSquare size={22} style={{ opacity: 0.35, margin: '0 auto 8px', display: 'block' }} />
                <span>{t('noSavedChats')}</span>
                <div style={{ fontSize: '11px', opacity: 0.7, marginTop: '2px' }}>
                  {t('startNewConv')}
                </div>
              </div>
            ) : (
              visibleChats.map((conv) => (
                <div key={conv.id} style={{ position: 'relative' }}>
                  <button
                    type="button"
                    className={conv.id === activeConvId ? 'is-active-chat' : ''}
                    onClick={() => {
                      if (longPressConvId) {
                        setLongPressConvId(null);
                        return;
                      }
                      selectChat(conv.id);
                      onClose();
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setLongPressConvId(conv.id);
                    }}
                    onTouchStart={() => {
                      longPressTimer.current = setTimeout(() => setLongPressConvId(conv.id), 450);
                    }}
                    onTouchEnd={() => clearTimeout(longPressTimer.current)}
                    onTouchMove={() => clearTimeout(longPressTimer.current)}
                    onMouseDown={() => {
                      longPressTimer.current = setTimeout(() => setLongPressConvId(conv.id), 450);
                    }}
                    onMouseUp={() => clearTimeout(longPressTimer.current)}
                    onMouseLeave={() => clearTimeout(longPressTimer.current)}
                  >
                    <span style={{ flex: 1, textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {conv.title}
                    </span>
                    {conv.isPinned && <Pin size={14} style={{ opacity: 0.7 }} />}
                  </button>

                  {longPressConvId === conv.id && (
                    <div
                      className="sidebar-chat-menu"
                      onClick={(e) => e.stopPropagation()}
                      role="menu"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setLongPressConvId(null);
                          setActiveRenameModal({ convId: conv.id, currentTitle: conv.title });
                        }}
                      >
                        <Pencil size={17} />
                        <span>{t('rename')}</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          togglePinChat(conv.id);
                          setLongPressConvId(null);
                        }}
                      >
                        <Pin size={17} />
                        <span>{conv.isPinned ? t('unpin') : t('pin')}</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="danger-item"
                        onClick={() => {
                          deleteChat(conv.id);
                          setLongPressConvId(null);
                        }}
                      >
                        <Trash2 size={17} />
                        <span>{t('delete')}</span>
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
            {hasMoreChats && !showAllChats && (
              <button
                type="button"
                className="chat-sidebar-see-all"
                onClick={() => setShowAllChats(true)}
              >
                {t('seeAllDots')}
              </button>
            )}
          </div>
        </div>

        <div className="chat-sidebar-profile-wrap">
          {profileMenuOpen && (
            <div className="profile-menu">
              <div className="profile-menu-heading">
                <span className="chat-sidebar-avatar">
                  {user?.name ? user.name[0].toUpperCase() : 'U'}
                </span>
                <div>
                  <strong>{user?.name || t('yourAccount')}</strong>
                  <small>{user?.email || t('manageAccount')}</small>
                </div>
              </div>
              <div className="profile-menu-divider" />
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  onClose();
                  onOpenProfile();
                }}
              >
                <ProfileIcon size={18} />
                <span>{t('profile')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  onClose();
                  onOpenSettings();
                }}
              >
                <Settings size={18} />
                <span>{t('settings')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  onClose();
                  onOpenBilling();
                }}
              >
                <CreditCard size={18} />
                <span>{t('planBilling')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  onClose();
                  onOpenHelp();
                }}
              >
                <CircleHelp size={18} />
                <span>{t('helpSupport')}</span>
              </button>
              <div className="profile-menu-divider" />
              <button
                className="profile-menu-logout"
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  onClose();
                  logout();
                }}
              >
                <LogOut size={18} />
                <span>{t('logOut')}</span>
              </button>
            </div>
          )}

          <button
            className="chat-sidebar-profile"
            type="button"
            aria-label={t('openAccountMenu')}
            aria-expanded={profileMenuOpen}
            onClick={() => setProfileMenuOpen((v) => !v)}
          >
            <ProfileIcon size={23} />
          </button>
        </div>
      </aside>
    </>
  );
}
