import React, { useState, useEffect, Suspense, lazy } from 'react';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ChatProvider } from './context/ChatContext';
import AuthScreen from './features/auth/AuthScreen';
import Sidebar from './components/sidebar/Sidebar';
import ChatWorkspace from './components/chat/ChatWorkspace';
import FeedbackModal from './components/chat/FeedbackModal';
import RenameModal from './components/chat/RenameModal';
import ErrorBoundary from './components/common/ErrorBoundary';
import './styles.css';

const LibraryScreen = lazy(() => import('./features/library/LibraryScreen'));
const ChatSearchScreen = lazy(() => import('./features/search/ChatSearchScreen'));

const SettingsScreensModule = () => import('./features/settings/SettingsScreens');
const SettingsScreen = lazy(() => SettingsScreensModule().then(m => ({ default: m.SettingsScreen })));
const AppearanceScreen = lazy(() => SettingsScreensModule().then(m => ({ default: m.AppearanceScreen })));
const LanguageScreen = lazy(() => SettingsScreensModule().then(m => ({ default: m.LanguageScreen })));
const NotificationsScreen = lazy(() => SettingsScreensModule().then(m => ({ default: m.NotificationsScreen })));
const StorageScreen = lazy(() => SettingsScreensModule().then(m => ({ default: m.StorageScreen })));
const ProfileScreen = lazy(() => SettingsScreensModule().then(m => ({ default: m.ProfileScreen })));
const BillingScreen = lazy(() => SettingsScreensModule().then(m => ({ default: m.BillingScreen })));
const HelpScreen = lazy(() => SettingsScreensModule().then(m => ({ default: m.HelpScreen })));
const PrivacyScreen = lazy(() => SettingsScreensModule().then(m => ({ default: m.PrivacyScreen })));
const AboutScreen = lazy(() => SettingsScreensModule().then(m => ({ default: m.AboutScreen })));

function MainAppShell() {
  const { authView } = useAuth();
  const { currentAccent } = useTheme();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeScreen, setActiveScreen] = useState(null); // 'settings', 'appearance', 'language', 'notifications', 'privacy', 'storage', 'about', 'profile', 'billing', 'help', 'library'

  useEffect(() => {
    const syncViewport = () => {
      const vv = window.visualViewport;
      const height = vv ? Math.round(vv.height) : window.innerHeight;
      if (height > 0) {
        document.documentElement.style.setProperty('--app-height', `${height}px`);
      }
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        window.scrollTo(0, 0);
      }
    };

    syncViewport();
    window.addEventListener('resize', syncViewport);
    window.addEventListener('scroll', syncViewport, { passive: true });
    window.addEventListener('orientationchange', syncViewport);
    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener('resize', syncViewport);
      vv.addEventListener('scroll', syncViewport);
    }

    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('scroll', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      if (vv) {
        vv.removeEventListener('resize', syncViewport);
        vv.removeEventListener('scroll', syncViewport);
      }
    };
  }, []);

  return (
    <main
      className="app-shell"
      style={{ '--accent-color': currentAccent?.value || '#16A34A' }}
    >
      {authView !== 'app' ? (
        <AuthScreen />
      ) : (
        <ErrorBoundary>
          <Suspense fallback={
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100dvh',
              width: '100%',
              background: '#ffffff',
              color: '#0f172a',
              fontFamily: 'system-ui, -apple-system, sans-serif'
            }}>
              <div style={{
                width: '36px',
                height: '36px',
                border: '3px solid #e2e8f0',
                borderTopColor: currentAccent?.value || '#16A34A',
                borderRadius: '50%',
                animation: 'zuhaliSpin 0.8s linear infinite'
              }} />
              <p style={{ marginTop: '16px', fontSize: '14px', fontWeight: 500, color: '#64748b' }}>
                Loading Zuhali...
              </p>
              <style>{`@keyframes zuhaliSpin { to { transform: rotate(360deg); } }`}</style>
            </div>
          }>
          {activeScreen === 'settings' ? (
            <SettingsScreen
              onClose={() => setActiveScreen(null)}
              onOpenSubScreen={(sub) => setActiveScreen(sub)}
            />
          ) : activeScreen === 'appearance' ? (
            <AppearanceScreen onBack={() => setActiveScreen('settings')} />
          ) : activeScreen === 'language' ? (
            <LanguageScreen onBack={() => setActiveScreen('settings')} />
          ) : activeScreen === 'notifications' ? (
            <NotificationsScreen onBack={() => setActiveScreen('settings')} />
          ) : activeScreen === 'privacy' ? (
            <PrivacyScreen onBack={() => setActiveScreen('settings')} />
          ) : activeScreen === 'storage' ? (
            <StorageScreen onBack={() => setActiveScreen('settings')} />
          ) : activeScreen === 'about' ? (
            <AboutScreen onBack={() => setActiveScreen('settings')} />
          ) : activeScreen === 'profile' ? (
            <ProfileScreen onClose={() => setActiveScreen(null)} />
          ) : activeScreen === 'billing' ? (
            <BillingScreen onClose={() => setActiveScreen(null)} />
          ) : activeScreen === 'help' ? (
            <HelpScreen onClose={() => setActiveScreen(null)} />
          ) : activeScreen === 'library' ? (
            <LibraryScreen onClose={() => setActiveScreen(null)} />
          ) : activeScreen === 'projects' ? (
            <LibraryScreen initialView="projects" onClose={() => setActiveScreen(null)} />
          ) : activeScreen === 'search' ? (
            <ChatSearchScreen onClose={() => setActiveScreen(null)} />
          ) : (
            <>
              <Sidebar
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
                onOpenProfile={() => setActiveScreen('profile')}
                onOpenSettings={() => setActiveScreen('settings')}
                onOpenBilling={() => setActiveScreen('billing')}
                onOpenHelp={() => setActiveScreen('help')}
                onOpenLibrary={() => setActiveScreen('library')}
                onOpenProjects={() => setActiveScreen('projects')}
                onOpenSearch={() => setActiveScreen('search')}
              />
              <ChatWorkspace
                onToggleSidebar={() => setSidebarOpen((v) => !v)}
              />
            </>
          )}

          {/* Global Modals */}
          <FeedbackModal />
          <RenameModal />
        </Suspense>
        </ErrorBoundary>
      )}
    </main>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <ChatProvider>
            <MainAppShell />
          </ChatProvider>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
