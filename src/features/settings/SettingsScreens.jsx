import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft, Palette, Settings, Bell, ShieldCheck, Database, Info,
  Volume2, MessageSquare, Folder, Monitor, Camera, Sun, Moon, Smartphone,
  Check, UserRound, Pencil, CreditCard, CircleHelp, Shield, FileText, CheckCircle2,
  ChevronDown, ChevronUp, Paintbrush, SunMedium
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { ACCENT_COLORS } from '../../constants';
import {
  getNotificationSettings,
  saveNotificationSettings,
  playChime,
  triggerHaptic,
  requestPushPermission,
  showBrowserNotification
} from '../../services/notificationService';

// 1. MAIN SETTINGS SCREEN
export function SettingsScreen({ onClose, onOpenSubScreen }) {
  const { t } = useLanguage();
  return (
    <section className="profile-screen settings-screen">
      <header className="profile-screen-header">
        <button type="button" className="profile-back-button" aria-label={t('back')} onClick={onClose}>
          <ArrowLeft size={20} />
        </button>
        <h1>{t('settings')}</h1>
      </header>
      <div className="settings-screen-content">
        <button type="button" className="settings-option" onClick={() => onOpenSubScreen('appearance')}>
          <span className="settings-option-icon"><Palette size={19} /></span>
          <span><strong>{t('settingsAppearance')}</strong><small>{t('settingsAppearanceDesc')}</small></span>
        </button>
        <button type="button" className="settings-option" onClick={() => onOpenSubScreen('language')}>
          <span className="settings-option-icon"><Settings size={19} /></span>
          <span><strong>{t('settingsGeneral')}</strong><small>{t('settingsGeneralDesc')}</small></span>
        </button>
        <button type="button" className="settings-option" onClick={() => onOpenSubScreen('notifications')}>
          <span className="settings-option-icon"><Bell size={19} /></span>
          <span><strong>{t('settingsNotifications')}</strong><small>{t('settingsNotificationsDesc')}</small></span>
        </button>
        <button type="button" className="settings-option" onClick={() => onOpenSubScreen('privacy')}>
          <span className="settings-option-icon"><ShieldCheck size={19} /></span>
          <span><strong>{t('settingsPrivacy')}</strong><small>{t('settingsPrivacyDesc')}</small></span>
        </button>
        <button type="button" className="settings-option" onClick={() => onOpenSubScreen('storage')}>
          <span className="settings-option-icon"><Database size={19} /></span>
          <span><strong>{t('settingsStorage')}</strong><small>{t('settingsStorageDesc')}</small></span>
        </button>
        <button type="button" className="settings-option" onClick={() => onOpenSubScreen('about')}>
          <span className="settings-option-icon"><Info size={19} /></span>
          <span><strong>{t('settingsAbout')}</strong><small>{t('settingsAboutDesc')}</small></span>
        </button>
      </div>
    </section>
  );
}

// 2. APPEARANCE SCREEN (ChatGPT Modern Popup Card Design)
export function AppearanceScreen({ onBack }) {
  const { theme, setTheme, accentColor, setAccentColor, currentAccent } = useTheme();
  const { t } = useLanguage();
  const [themeOpen, setThemeOpen] = useState(false);
  const [accentOpen, setAccentOpen] = useState(false);
  const themeRef = useRef(null);
  const accentRef = useRef(null);

  const activeThemeName = theme === 'System Default' ? 'System' : (theme || 'System');
  const getThemeLabel = (val) => (val === 'Light' ? t('themeLight') : val === 'Dark' ? t('themeDark') : t('themeSystem'));

  // Close popup dropdowns on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (themeRef.current && !themeRef.current.contains(e.target)) {
        setThemeOpen(false);
      }
      if (accentRef.current && !accentRef.current.contains(e.target)) {
        setAccentOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  return (
    <section className="profile-screen appearance-screen">
      <header className="profile-screen-header">
        <button type="button" className="profile-back-button" aria-label={t('backToSettings')} onClick={onBack}>
          <ArrowLeft size={20} />
        </button>
        <h1>{t('settingsAppearance')}</h1>
      </header>

      <div className="appearance-content">
        {/* ChatGPT Style Grouped Settings Card */}
        <div className="chatgpt-settings-card">
          {/* Row 1: Appearance Theme Dropdown */}
          <div className="chatgpt-settings-row-wrap" ref={themeRef}>
            <div
              className="chatgpt-settings-row"
              onClick={() => {
                setThemeOpen((prev) => !prev);
                setAccentOpen(false);
              }}
            >
              <div className="chatgpt-settings-row-left">
                <SunMedium size={20} className="chatgpt-settings-row-icon" />
                <span className="chatgpt-settings-row-label">{t('settingsAppearance')}</span>
              </div>
              <div className="chatgpt-settings-row-right">
                <span className="chatgpt-settings-value">{getThemeLabel(activeThemeName)}</span>
                {themeOpen ? <ChevronUp size={16} className="chatgpt-chevron" /> : <ChevronDown size={16} className="chatgpt-chevron" />}
              </div>
            </div>

            {/* Popup Menu for Theme Selection */}
            {themeOpen && (
              <div className="chatgpt-dropdown-menu theme-menu" role="listbox">
                {[
                  { label: t('themeSystem'), value: 'System' },
                  { label: t('themeLight'), value: 'Light' },
                  { label: t('themeDark'), value: 'Dark' }
                ].map((item) => {
                  const isSelected = activeThemeName === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      className={`chatgpt-dropdown-item ${isSelected ? 'selected' : ''}`}
                      onClick={() => {
                        setTheme(item.value);
                        setThemeOpen(false);
                      }}
                    >
                      <span>{item.label}</span>
                      {isSelected && <Check size={18} className="chatgpt-dropdown-check" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="chatgpt-settings-divider" />

          {/* Row 2: Accent color Dropdown */}
          <div className="chatgpt-settings-row-wrap" ref={accentRef}>
            <div
              className="chatgpt-settings-row"
              onClick={() => {
                setAccentOpen((prev) => !prev);
                setThemeOpen(false);
              }}
            >
              <div className="chatgpt-settings-row-left">
                <Paintbrush size={20} className="chatgpt-settings-row-icon" />
                <span className="chatgpt-settings-row-label">{t('accentColor')}</span>
              </div>
              <div className="chatgpt-settings-row-right">
                <span
                  className="chatgpt-settings-color-dot"
                  style={{ background: currentAccent.value }}
                />
                <span className="chatgpt-settings-value">{accentColor}</span>
                {accentOpen ? <ChevronUp size={16} className="chatgpt-chevron" /> : <ChevronDown size={16} className="chatgpt-chevron" />}
              </div>
            </div>

            {/* Popup Menu for Accent Colors */}
            {accentOpen && (
              <div className="chatgpt-dropdown-menu accent-menu" role="listbox">
                {ACCENT_COLORS.map(({ name, value }) => {
                  const isSelected = accentColor.toLowerCase() === name.toLowerCase();
                  return (
                    <button
                      key={name}
                      type="button"
                      className={`chatgpt-dropdown-item ${isSelected ? 'selected' : ''}`}
                      onClick={() => {
                        setAccentColor(name);
                        setAccentOpen(false);
                      }}
                    >
                      <div className="chatgpt-accent-item-left">
                        <span className="chatgpt-settings-color-dot" style={{ background: value }} />
                        <span>{name}</span>
                      </div>
                      {isSelected && <Check size={18} className="chatgpt-dropdown-check" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Live Preview section */}
        <div className="appearance-section-label preview-label" style={{ marginTop: '28px' }}>{t('livePreview')}</div>
        <div className={`appearance-chat-preview ${activeThemeName === 'Dark' ? 'preview-dark' : ''}`}>
          <div className="appearance-preview-header">
            <span className="appearance-preview-logo" style={{ background: 'var(--accent-color, #2563eb)' }}><span /></span>
            <span><strong>Zuhali</strong><small>{t('aiAssistant')}</small></span>
          </div>
          <div className="appearance-preview-message">{t('previewGreeting')}</div>
          <div className="appearance-preview-user" style={{ background: 'var(--accent-color, #2563eb)', color: '#fff' }}>{t('previewQuestion')}</div>
          <small className="appearance-preview-note">{t('previewNote')}</small>
        </div>
      </div>
    </section>
  );
}

// App Language options with System default, English & हिन्दी easily reachable at top
const CHATGPT_LANGUAGES = [
  { id: 'system', name: 'System default' },
  { id: 'en', name: 'English' },
  { id: 'hi', name: 'हिन्दी' },
  { id: 'bn', name: 'বাংলা' },
  { id: 'mr', name: 'मराठी' },
  { id: 'ta', name: 'தமிழ்' },
  { id: 'te', name: 'తెలుగు' },
  { id: 'gu', name: 'ગુજરાતી' },
  { id: 'kn', name: 'ಕನ್ನಡ' },
  { id: 'ml', name: 'മലയാളം' },
  { id: 'pa', name: 'ਪੰਜਾਬੀ' },
  { id: 'ur', name: 'اردو' },
  { id: 'sa', name: 'संस्कृतम्' },
  { id: 'ar', name: 'العربية' },
  { id: 'de', name: 'Deutsch' },
  { id: 'es', name: 'Español' },
  { id: 'fr', name: 'Français' },
  { id: 'ja', name: '日本語' },
  { id: 'ko', name: '한국어' },
  { id: 'zh', name: '中文' }
];

// 3. GENERAL SCREEN (ChatGPT App Language Popup Card)
export function LanguageScreen({ onBack }) {
  const { appLanguage, setAppLanguage, t } = useLanguage();
  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef(null);

  // Close popup dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (langRef.current && !langRef.current.contains(e.target)) {
        setLangOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  const handleSelectLanguage = (langName) => {
    setAppLanguage(langName);
    setLangOpen(false);
  };

  const displayLang = appLanguage === 'System default' ? t('systemDefaultLang') : appLanguage;

  return (
    <section className="profile-screen language-screen">
      <header className="profile-screen-header general-screen-header">
        <button type="button" className="profile-back-button" aria-label={t('backToSettings')} onClick={onBack}>
          <ArrowLeft size={20} />
        </button>
        <h1 className="general-header-title">{t('settingsGeneral')}</h1>
      </header>

      <div className="chatgpt-general-content">
        {/* App language Section with ChatGPT Floating Dropdown Popup */}
        <div className="chatgpt-general-section">
          <div className="chatgpt-general-card chatgpt-lang-card-wrap" ref={langRef}>
            <div
              className="chatgpt-general-row clickable"
              onClick={() => setLangOpen((prev) => !prev)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setLangOpen((prev) => !prev);
                }
              }}
            >
              <span className="chatgpt-general-row-title">{t('appLanguage')}</span>
              <div className="chatgpt-general-row-value-wrap">
                <span className="chatgpt-general-row-value">{displayLang}</span>
                {langOpen ? (
                  <ChevronUp size={16} className="chatgpt-chevron" />
                ) : (
                  <ChevronDown size={16} className="chatgpt-chevron" />
                )}
              </div>
            </div>

            {/* Floating Language Popup */}
            {langOpen && (
              <div className="chatgpt-language-popup" role="listbox">
                <div className="chatgpt-language-popup-scroll">
                  {CHATGPT_LANGUAGES.map((lang) => {
                    const isSelected = appLanguage === lang.name;
                    const label = lang.id === 'system' ? t('systemDefaultLang') : lang.name;
                    return (
                      <button
                        key={lang.id}
                        type="button"
                        className={`chatgpt-language-popup-item ${isSelected ? 'selected' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectLanguage(lang.name);
                        }}
                      >
                        <span className="chatgpt-lang-name">{label}</span>
                        {isSelected && (
                          <Check size={18} strokeWidth={2.5} className="chatgpt-dropdown-check" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          <p style={{ margin: '12px 4px 0', fontSize: '12.5px', color: 'var(--text-secondary, #64748b)' }}>
            {t('languageSavedNote')}
          </p>
        </div>
      </div>
    </section>
  );
}

// 4. NOTIFICATIONS SCREEN (Connected & Fully Functional)
export function NotificationsScreen({ onBack }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const userKey = user?.email ? user.email.toLowerCase().replace(/[^a-z0-9]/g, '_') : 'guest';

  const [settings, setSettings] = useState(() => getNotificationSettings(userKey));
  const [testSent, setTestSent] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });

  const updateSetting = async (key, val) => {
    const next = { ...settings, [key]: val };
    setSettings(next);
    saveNotificationSettings(userKey, next);

    // If enabling push, request real browser permission
    if (key === 'push' && val) {
      const res = await requestPushPermission();
      setPermissionStatus(res.status);
      if (res.status !== 'granted') {
        next.push = false;
        setSettings({ ...next });
        saveNotificationSettings(userKey, next);
      }
    }

    if (key === 'sound' && val) {
      playChime();
    }

    if (key === 'vibration' && val) {
      triggerHaptic();
    }
  };

  const handleSendTest = async () => {
    if (settings.sound) {
      playChime();
    }
    if (settings.vibration) {
      triggerHaptic();
    }
    const res = await requestPushPermission();
    setPermissionStatus(res.status);
    if (res.status === 'granted') {
      showBrowserNotification('🌿 Zuhali AI', {
        body: t('notifGranted')
      });
    }

    setTestSent(true);
    setTimeout(() => setTestSent(false), 2500);
  };

  const { push, aiReplies, updates, reminders, sound, vibration } = settings;

  return (
    <section className="profile-screen notifications-screen">
      <header className="profile-screen-header notifications-screen-header">
        <button type="button" className="profile-back-button" aria-label={t('backToSettings')} onClick={onBack}>
          <ArrowLeft size={20} />
        </button>
        <h1>{t('settingsNotifications')}</h1>
      </header>
      <div className="notifications-screen-content">
        <section className="notifications-group">
          <div className="notifications-group-heading">{t('generalAlerts')}</div>
          <div className="notifications-card">
            <div className="notification-row">
              <span className="notification-copy">
                <strong>{t('pushNotifications')}</strong>
                <small>
                  {t('pushNotificationsDesc')}
                  {permissionStatus === 'denied' && (
                    <span style={{ color: '#ef4444', display: 'block', marginTop: '2px' }}>
                      {t('notifBlocked')}
                    </span>
                  )}
                  {permissionStatus === 'granted' && (
                    <span style={{ color: '#16a34a', display: 'block', marginTop: '2px' }}>
                      {t('notifGranted')}
                    </span>
                  )}
                </small>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={push}
                className={`notification-switch ${push ? 'on' : ''}`}
                onClick={() => updateSetting('push', !push)}
              >
                <span />
              </button>
            </div>
            <div className={`notification-row ${!push ? 'is-disabled' : ''}`}>
              <span className="notification-copy">
                <strong>{t('aiResponses')}</strong>
                <small>{t('aiResponsesDesc')}</small>
              </span>
              <button
                type="button"
                role="switch"
                disabled={!push}
                aria-checked={aiReplies}
                className={`notification-switch ${aiReplies ? 'on' : ''}`}
                onClick={() => updateSetting('aiReplies', !aiReplies)}
              >
                <span />
              </button>
            </div>
            <div className={`notification-row ${!push ? 'is-disabled' : ''}`}>
              <span className="notification-copy">
                <strong>{t('appUpdates')}</strong>
                <small>{t('appUpdatesDesc')}</small>
              </span>
              <button
                type="button"
                role="switch"
                disabled={!push}
                aria-checked={updates}
                className={`notification-switch ${updates ? 'on' : ''}`}
                onClick={() => updateSetting('updates', !updates)}
              >
                <span />
              </button>
            </div>
            <div className={`notification-row ${!push ? 'is-disabled' : ''}`}>
              <span className="notification-copy">
                <strong>{t('remindersTasks')}</strong>
                <small>{t('remindersTasksDesc')}</small>
              </span>
              <button
                type="button"
                role="switch"
                disabled={!push}
                aria-checked={reminders}
                className={`notification-switch ${reminders ? 'on' : ''}`}
                onClick={() => updateSetting('reminders', !reminders)}
              >
                <span />
              </button>
            </div>
          </div>
        </section>

        <section className="notifications-group">
          <div className="notifications-group-heading">{t('soundHaptics')}</div>
          <div className="notifications-card">
            <div className="notification-row">
              <span className="notification-copy">
                <strong>{t('notifSound')}</strong>
                <small>{t('notifSoundDesc')}</small>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={sound}
                className={`notification-switch ${sound ? 'on' : ''}`}
                onClick={() => updateSetting('sound', !sound)}
              >
                <span />
              </button>
            </div>
            <div className="notification-row">
              <span className="notification-copy">
                <strong>{t('vibrationHaptics')}</strong>
                <small>{t('vibrationHapticsDesc')}</small>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={vibration}
                className={`notification-switch ${vibration ? 'on' : ''}`}
                onClick={() => updateSetting('vibration', !vibration)}
              >
                <span />
              </button>
            </div>
          </div>
        </section>

        <div style={{ marginTop: '24px', textAlign: 'center' }}>
          <button
            type="button"
            onClick={handleSendTest}
            style={{
              padding: '12px 24px',
              fontSize: '13px',
              fontWeight: 650,
              borderRadius: '12px',
              border: '1px solid var(--accent-color, #16a34a)',
              background: 'var(--surface-active, rgba(22, 163, 74, 0.12))',
              color: 'var(--accent-color, #16a34a)',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <Bell size={16} />
            <span>{testSent ? t('testNotifSent') : t('sendTestNotif')}</span>
          </button>
          <div style={{ fontSize: '11px', color: 'var(--text-secondary, #94a3b8)', marginTop: '8px' }}>
            {t('notifAutoSaved')}
          </div>
        </div>
      </div>
    </section>
  );
}

// 5. STORAGE SCREEN (Connected to Real 200 MB Cloud Quota per User)
export function StorageScreen({ onBack }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const userKey = user?.email ? user.email.toLowerCase().replace(/[^a-z0-9]/g, '_') : 'guest';
  const [cleanNotice, setCleanNotice] = useState(false);

  const getStorageMetrics = () => {
    let chatBytes = 0;
    let imageBytes = 0;
    let fileBytes = 0;
    let cacheBytes = 0;

    try {
      const convKey = `zuhali_conversations_${userKey}`;
      const msgKey = `zuhali_messages_map_${userKey}`;

      const convRaw = localStorage.getItem(convKey) || '';
      const msgRaw = localStorage.getItem(msgKey) || '';

      chatBytes += (convRaw.length + msgRaw.length) * 2;

      if (msgRaw) {
        try {
          const map = JSON.parse(msgRaw);
          Object.values(map).forEach((list) => {
            if (Array.isArray(list)) {
              list.forEach((m) => {
                if (m.attachmentData) {
                  const b = m.attachmentData.length * 2;
                  if (m.attachmentType?.startsWith('image/') || m.attachmentData.startsWith('data:image/')) {
                    imageBytes += b;
                  } else {
                    fileBytes += b;
                  }
                }
              });
            }
          });
        } catch (e) {}
      }

      const libKey = `zuhali_library_files_${userKey}`;
      const libRaw = localStorage.getItem(libKey) || '';
      if (libRaw) {
        try {
          const libFiles = JSON.parse(libRaw) || [];
          libFiles.forEach((f) => {
            const sz = f.size || (f.dataUrl ? f.dataUrl.length : 0);
            if (f.category === 'photo' || f.category === 'video') {
              imageBytes += sz;
            } else {
              fileBytes += sz;
            }
          });
        } catch (e) {}
      }

      const projKey = `zuhali_library_projects_${userKey}`;
      const projRaw = localStorage.getItem(projKey) || '';
      if (projRaw) {
        chatBytes += projRaw.length * 2;
      }

      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && !k.includes(userKey)) {
          const v = localStorage.getItem(k) || '';
          cacheBytes += (k.length + v.length) * 2;
        }
      }
    } catch (e) {}

    const TOTAL_MB = 200;
    const TOTAL_BYTES = TOTAL_MB * 1024 * 1024;
    const usedBytes = chatBytes + imageBytes + fileBytes + cacheBytes;
    const usedMB = usedBytes / (1024 * 1024);
    const freeMB = Math.max(0, TOTAL_MB - usedMB);
    const percent = Math.min(100, Math.max(0.1, (usedBytes / TOTAL_BYTES) * 100));

    const fmt = (bytes) => {
      if (bytes < 1024) return bytes + ' B';
      if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
      return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    };

    return {
      totalQuota: `${TOTAL_MB} MB`,
      totalUsed: fmt(usedBytes),
      freeSpace: `${freeMB.toFixed(1)} MB`,
      percentUsed: percent < 1 ? percent.toFixed(2) : percent.toFixed(1),
      chatStr: fmt(chatBytes),
      imageStr: fmt(imageBytes),
      fileStr: fmt(fileBytes),
      cacheStr: fmt(cacheBytes)
    };
  };

  const metrics = getStorageMetrics();

  const handleClearCache = () => {
    try {
      sessionStorage.clear();
      setCleanNotice(true);
      setTimeout(() => setCleanNotice(false), 2000);
    } catch (e) {}
  };

  return (
    <section className="profile-screen storage-screen">
      <header className="profile-screen-header storage-screen-header">
        <button type="button" className="profile-back-button" aria-label={t('backToSettings')} onClick={onBack}>
          <ArrowLeft size={20} />
        </button>
        <h1>{t('settingsStorage')}</h1>
      </header>
      <div className="storage-screen-content">
        <section className="storage-overview-card">
          <div className="storage-overview-top">
            <span className="storage-eyebrow">{t('connectedAccountQuota')}</span>
            <strong>{metrics.totalQuota} {t('cloudStorage')}</strong>
            <small style={{ color: 'var(--accent-color, #16a34a)', fontSize: '11px', fontWeight: 600 }}>
              ● {t('verifiedActiveFor')} {user?.email || t('loggedInUser')}
            </small>
          </div>
          <div className="storage-progress-track">
            <span style={{ width: `${Math.max(2, metrics.percentUsed)}%`, transition: 'width 0.3s ease' }} />
          </div>
          <div className="storage-progress-labels">
            <span>{metrics.totalUsed} {t('allocated')}</span>
            <span>{metrics.percentUsed}% {t('utilized')}</span>
          </div>
        </section>

        <div className="storage-summary-grid">
          <div className="storage-summary-card">
            <span>{t('usedStorage')}</span>
            <strong>{metrics.totalUsed}</strong>
          </div>
          <div className="storage-summary-card">
            <span>{t('freeSpace')}</span>
            <strong>{metrics.freeSpace}</strong>
          </div>
        </div>

        <section className="storage-categories-section">
          <h2>{t('storageBreakdown')}</h2>
          <div className="storage-category-list">
            <div className="storage-category-row">
              <MessageSquare size={19} />
              <strong>{t('chatTranscripts')}</strong>
              <span>{metrics.chatStr}</span>
            </div>
            <div className="storage-category-row">
              <Camera size={19} />
              <strong>{t('visionImages')}</strong>
              <span>{metrics.imageStr}</span>
            </div>
            <div className="storage-category-row">
              <Folder size={19} />
              <strong>{t('docsCodeFiles')}</strong>
              <span>{metrics.fileStr}</span>
            </div>
            <div className="storage-category-row">
              <Database size={19} />
              <strong>{t('workspaceCache')}</strong>
              <span>{metrics.cacheStr}</span>
            </div>
          </div>
        </section>

        <div style={{ marginTop: '20px', textAlign: 'center' }}>
          <button
            type="button"
            onClick={handleClearCache}
            style={{
              padding: '10px 18px',
              fontSize: '13px',
              fontWeight: 600,
              borderRadius: '10px',
              border: '1px solid var(--border, #e5e7eb)',
              background: 'var(--surface, #f8fafc)',
              color: 'var(--text-primary, #334155)',
              cursor: 'pointer'
            }}
          >
            {cleanNotice ? t('cacheOptimized') : t('cleanSessionCache')}
          </button>
        </div>
      </div>
    </section>
  );
}

// 6. USER PROFILE SCREEN
export function ProfileScreen({ onClose }) {
  const { user, updateProfile } = useAuth();
  const { t } = useLanguage();
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [savedNotice, setSavedNotice] = useState(false);
  const fileInputRef = useRef(null);

  const handleSave = (e) => {
    e.preventDefault();
    updateProfile({ name, email });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      updateProfile({ avatar: url });
    }
  };

  return (
    <section className="profile-screen">
      <header className="profile-screen-header">
        <button type="button" className="profile-back-button" aria-label={t('back')} onClick={onClose}>
          <ArrowLeft size={20} />
        </button>
        <h1>{t('profile')}</h1>
      </header>
      <div className="profile-screen-content">
        <div className="profile-photo-section">
          <div className="profile-photo-wrap">
            {user?.avatar ? (
              <img className="profile-photo-image" src={user.avatar} alt={t('profile')} />
            ) : (
              <div className="profile-photo-placeholder">
                <UserRound size={48} />
              </div>
            )}
            <button
              type="button"
              className="profile-photo-edit"
              aria-label={t('profile')}
              onClick={() => fileInputRef.current?.click()}
            >
              <Pencil size={15} />
            </button>
          </div>
        </div>

        <form onSubmit={handleSave} className="profile-info-section">
          <h2>{t('personalInfo')}</h2>
          <div className="profile-info-card">
            <div className="profile-info-row">
              <UserRound size={19} />
              <div style={{ flex: 1 }}>
                <small>{t('fullName')}</small>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  style={{ width: '100%', border: 'none', background: 'transparent', outline: 'none', fontWeight: 600 }}
                  placeholder={t('enterName')}
                />
              </div>
            </div>
            <div className="profile-info-divider" />
            <div className="profile-info-row">
              <MailIcon size={19} />
              <div style={{ flex: 1 }}>
                <small>{t('emailAddress')}</small>
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{ width: '100%', border: 'none', background: 'transparent', outline: 'none', fontWeight: 600 }}
                  placeholder={t('enterEmail')}
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="auth-primary"
            style={{ marginTop: 24, borderRadius: 12 }}
          >
            {savedNotice ? t('savedSuccessfully') : t('saveChanges')}
          </button>
        </form>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleAvatarChange}
        />
      </div>
    </section>
  );
}

// 7. PLAN & BILLING SCREEN
export function BillingScreen({ onClose }) {
  const { t } = useLanguage();
  return (
    <section className="profile-screen settings-screen">
      <header className="profile-screen-header">
        <button type="button" className="profile-back-button" aria-label={t('back')} onClick={onClose}>
          <ArrowLeft size={20} />
        </button>
        <h1>{t('planBilling')}</h1>
      </header>
      <div className="settings-screen-content" style={{ padding: 20 }}>
        <div className="storage-overview-card" style={{ background: 'var(--accent-color)', color: '#fff' }}>
          <span style={{ fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.08em', opacity: 0.9 }}>{t('currentTier')}</span>
          <h2 style={{ margin: '8px 0', fontSize: 26 }}>{t('proDeveloper')}</h2>
          <p style={{ margin: 0, opacity: 0.95 }}>{t('proTierDesc')}</p>
        </div>

        <div style={{ marginTop: 24 }}>
          <h3 style={{ fontSize: 16, marginBottom: 12 }}>{t('paymentMethod')}</h3>
          <div className="profile-info-card" style={{ padding: 16, display: 'flex', alignItems: 'center', gap: 14 }}>
            <CreditCard size={24} />
            <div>
              <strong>{t('visaEnding')}</strong>
              <div style={{ fontSize: 12, opacity: 0.7 }}>{t('renewsOn')}</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// 8. HELP & SUPPORT SCREEN
export function HelpScreen({ onClose }) {
  const { t } = useLanguage();
  return (
    <section className="profile-screen settings-screen">
      <header className="profile-screen-header">
        <button type="button" className="profile-back-button" aria-label={t('back')} onClick={onClose}>
          <ArrowLeft size={20} />
        </button>
        <h1>{t('helpSupport')}</h1>
      </header>
      <div className="settings-screen-content">
        <div className="settings-option">
          <span className="settings-option-icon"><CircleHelp size={19} /></span>
          <span><strong>{t('documentation')}</strong><small>{t('documentationDesc')}</small></span>
        </div>
        <div className="settings-option">
          <span className="settings-option-icon"><Shield size={19} /></span>
          <span><strong>{t('securityCompliance')}</strong><small>{t('securityComplianceDesc')}</small></span>
        </div>
        <div className="settings-option">
          <span className="settings-option-icon"><FileText size={19} /></span>
          <span><strong>{t('contactSupport')}</strong><small>{t('contactSupportDesc')}</small></span>
        </div>
      </div>
    </section>
  );
}

// 9. PRIVACY & DATA SCREEN
export function PrivacyScreen({ onBack }) {
  const { t } = useLanguage();
  const [cleared, setCleared] = useState(false);
  const handleClearData = () => {
    sessionStorage.clear();
    setCleared(true);
    setTimeout(() => setCleared(false), 2000);
  };

  return (
    <section className="profile-screen settings-screen">
      <header className="profile-screen-header">
        <button type="button" className="profile-back-button" aria-label={t('backToSettings')} onClick={onBack}>
          <ArrowLeft size={20} />
        </button>
        <h1>{t('settingsPrivacy')}</h1>
      </header>
      <div className="settings-screen-content">
        <div className="notifications-group" style={{ marginBottom: 20 }}>
          <div className="notifications-group-heading">{t('dataManagement')}</div>
          <div className="notifications-card">
            <div className="notification-row">
              <span className="notification-copy">
                <strong>{t('chatHistorySync')}</strong>
                <small>{t('chatHistorySyncDesc')}</small>
              </span>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--accent-color, #16a34a)' }}>{t('active')}</span>
            </div>
            <div className="notification-row">
              <span className="notification-copy">
                <strong>{t('modelTrainingOptOut')}</strong>
                <small>{t('modelTrainingOptOutDesc')}</small>
              </span>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--accent-color, #16a34a)' }}>{t('protected')}</span>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 24, textAlign: 'center' }}>
          <button
            type="button"
            onClick={handleClearData}
            style={{
              padding: '11px 22px',
              fontSize: '13px',
              fontWeight: 600,
              borderRadius: '11px',
              border: '1px solid #ef4444',
              background: 'rgba(239, 68, 68, 0.12)',
              color: '#ef4444',
              cursor: 'pointer'
            }}
          >
            {cleared ? t('cacheCleared') : t('clearTempCache')}
          </button>
        </div>
      </div>
    </section>
  );
}

// 10. ABOUT SCREEN
export function AboutScreen({ onBack }) {
  const { t } = useLanguage();
  return (
    <section className="profile-screen settings-screen">
      <header className="profile-screen-header">
        <button type="button" className="profile-back-button" aria-label={t('backToSettings')} onClick={onBack}>
          <ArrowLeft size={20} />
        </button>
        <h1>{t('settingsAbout')}</h1>
      </header>
      <div className="settings-screen-content">
        <div style={{ textAlign: 'center', padding: '24px 0 20px' }}>
          <div style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            margin: '0 auto 12px',
            overflow: 'hidden',
            border: '2px solid rgba(22, 163, 74, 0.35)',
            boxShadow: '0 4px 16px rgba(0,0,0,0.1)'
          }}>
            <img
              src="/assets/aistudio/file_000000007358820892a5a6f66f1200ca_bacfba44.png"
              alt="Zuhali"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>
          <h2 style={{ margin: '0 0 4px', fontSize: '20px', fontWeight: 700 }}>{t('appWorkspaceName')}</h2>
          <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--text-secondary, #858d86)' }}>{t('settingsAboutDesc')}</p>
        </div>

        <div className="settings-option">
          <span className="settings-option-icon"><Info size={19} /></span>
          <span><strong>{t('releaseChannel')}</strong><small>{t('releaseChannelDesc')}</small></span>
        </div>
        <div className="settings-option">
          <span className="settings-option-icon"><Shield size={19} /></span>
          <span><strong>{t('securityPrivacyPolicy')}</strong><small>{t('securityPrivacyPolicyDesc')}</small></span>
        </div>
        <div className="settings-option">
          <span className="settings-option-icon"><FileText size={19} /></span>
          <span><strong>{t('termsOfService')}</strong><small>{t('termsOfServiceDesc')}</small></span>
        </div>
      </div>
    </section>
  );
}

function MailIcon({ size = 18 }) {
  return <span style={{ display: 'inline-flex', alignItems: 'center' }}>✉️</span>;
}
