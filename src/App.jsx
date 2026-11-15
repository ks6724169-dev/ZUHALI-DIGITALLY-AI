import React, { useState, Suspense, lazy } from 'react';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ChatProvider } from './context/ChatContext';
import AuthScreen from './features/auth/AuthScreen';
import './styles.css';

const Sidebar = lazy(() => import('./components/sidebar/Sidebar'));
const ChatWorkspace = lazy(() => import('./components/chat/ChatWorkspace'));
const FeedbackModal = lazy(() => import('./components/chat/FeedbackModal'));
const RenameModal = lazy(() => import('./components/chat/RenameModal'));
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

function LazyFallback() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#10110f', color: '#f3f4f6' }}>
      <div style={{ width: '40px', height: '40px', border: '3px solid rgba(255, 255, 255, 0.08)', borderTopColor: '#3b82f6', borderRadius: '50%', animation: 'zuhaliSpin 0.8s linear infinite' }} />
    </div>
  );
}

function MainAppShell() {
  const { authView } = useAuth();
  const { currentAccent } = useTheme();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeScreen, setActiveScreen] = useState(null); // 'settings', 'appearance', 'language', 'notifications', 'privacy', 'storage', 'about', 'profile', 'billing', 'help', 'library'

  return (
    <main
      className="app-shell"
      style={{ '--accent-color': currentAccent?.value || '#16A34A' }}
    >
      <Suspense fallback={<LazyFallback />}>
        {authView !== 'app' ? (
          <AuthScreen />
        ) : activeScreen === 'settings' ? (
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
