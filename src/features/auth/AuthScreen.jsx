import React, { useState } from 'react';
import {
  Mail, LockKeyhole, Eye, EyeOff, UserRound, ArrowLeft, CheckCircle2, ArrowRight, MessageSquare
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

const isPreviewEnvironment = (() => {
  if (!import.meta.env.DEV) return false;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname || '';
  return host.startsWith('ais-dev-') || host === 'localhost' || host === '127.0.0.1';
})();

export default function AuthScreen() {
  const { t } = useLanguage();
  const {
    authView,
    setAuthView,
    pendingEmail,
    setPendingEmail,
    authNotice,
    setAuthNotice,
    authLoading,
    login,
    signup,
    sendOtp,
    verifyOtp,
    resetPassword,
    user,
    updateProfile,
    quickTestLogin
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setAuthNotice(t('authEmailPasswordReq'));
      return;
    }
    await login(email, password);
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setAuthNotice(t('authPasswordMismatch'));
      return;
    }
    if (password.length < 8) {
      setAuthNotice(t('authPasswordMin'));
      return;
    }
    await signup(name, email, password);
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    if (!verifyCode || verifyCode.length !== 6) {
      setAuthNotice(t('authEnterOtp'));
      return;
    }
    await verifyOtp(verifyCode);
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    if (!email) {
      setAuthNotice(t('authEnterEmail'));
      return;
    }
    await resetPassword(email);
  };

  const handleProfileSubmit = (e) => {
    e.preventDefault();
    updateProfile({ name: name || 'Explorer', email: email || 'user@zuhali.ai' });
    setAuthView('app');
  };

  return (
    <section className="auth-screen">
      <div className="auth-layout">
        {/* Top Circle Logo above Card */}
        <aside className="auth-brand-panel" style={{ minHeight: 'auto', padding: '10px 0 16px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <div style={{
            width: '38px',
            height: '38px',
            borderRadius: '50%',
            overflow: 'hidden',
            background: '#000000',
            border: '1px solid rgba(255, 255, 255, 0.25)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(0,0,0,0.3)'
          }}>
            <img
              src="/assets/aistudio/file_000000007358820892a5a6f66f1200ca_bacfba44.png"
              alt="Logo"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: 'block'
              }}
            />
          </div>
        </aside>

        {/* Right Form Panel */}
        <div className="auth-form-panel">
          {/* LOGIN VIEW */}
          {authView === 'login' && (
            <form className="auth-card" onSubmit={handleLoginSubmit}>
              <label className="auth-field-label" htmlFor="login-email" style={{ marginTop: 0 }}>{t('authEmailLabel')}</label>
              <div className="auth-input-wrap">
                <Mail size={18} />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>

              <div className="auth-label-row">
                <label className="auth-field-label" htmlFor="login-password">{t('authPasswordLabel')}</label>
                <button
                  type="button"
                  className="auth-text-button"
                  onClick={() => { setAuthNotice(''); setAuthView('forgot'); }}
                >
                  {t('authForgotPassword')}
                </button>
              </div>
              <div className="auth-input-wrap">
                <LockKeyhole size={18} />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('authEnterPassword')}
                />
                <button
                  type="button"
                  className="auth-eye"
                  aria-label="Toggle password visibility"
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>

              <label className="auth-check">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>{t('authKeepLoggedIn')}</span>
              </label>

              <button className="auth-primary" type="submit" disabled={authLoading}>
                {authLoading ? t('authSigningIn') : t('authLogIn')} <ArrowRight size={16} style={{ display: 'inline', verticalAlign: 'middle', marginLeft: 4 }} />
              </button>

              <div className="auth-or"><span />{t('authOrContinue')}<span /></div>
              <button
                className="auth-google"
                type="button"
                onClick={() => setAuthNotice(t('authGoogleNotice'))}
              >
                <b>G</b> {t('authContinueGoogle')}
              </button>

              {isPreviewEnvironment && (
                <button
                  className="auth-preview-direct-btn"
                  type="button"
                  onClick={quickTestLogin}
                >
                  <MessageSquare size={16} />
                  <span>Direct Chat</span>
                </button>
              )}

              <p className="auth-switch">
                {t('authNewToZuhali')}{' '}
                <button
                  type="button"
                  onClick={() => { setAuthNotice(''); setAuthView('signup'); }}
                >
                  {t('authCreateAccount')}
                </button>
              </p>

              {authNotice && <div className="auth-notice" role="status">{authNotice}</div>}
            </form>
          )}

          {/* SIGNUP VIEW */}
          {authView === 'signup' && (
            <form className="auth-card" onSubmit={handleSignupSubmit}>
              <label className="auth-field-label" htmlFor="signup-name" style={{ marginTop: 0 }}>{t('fullName')}</label>
              <div className="auth-input-wrap">
                <UserRound size={18} />
                <input
                  id="signup-name"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('authYourFullName')}
                />
              </div>

              <label className="auth-field-label" htmlFor="signup-email">{t('authEmailLabel')}</label>
              <div className="auth-input-wrap">
                <Mail size={18} />
                <input
                  id="signup-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>

              <label className="auth-field-label" htmlFor="signup-password">{t('authPasswordLabel')}</label>
              <div className="auth-input-wrap">
                <LockKeyhole size={18} />
                <input
                  id="signup-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('authAtLeast8Chars')}
                />
                <button
                  type="button"
                  className="auth-eye"
                  aria-label="Toggle password visibility"
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>

              <label className="auth-field-label" htmlFor="signup-confirm">{t('authConfirmPassword')}</label>
              <div className="auth-input-wrap">
                <LockKeyhole size={18} />
                <input
                  id="signup-confirm"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t('authEnterPasswordAgain')}
                />
                <button
                  type="button"
                  className="auth-eye"
                  aria-label="Toggle confirm password visibility"
                  onClick={() => setShowConfirm((v) => !v)}
                >
                  {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>

              <label className="auth-check auth-terms-check">
                <input type="checkbox" required />
                <span>{t('authAgreeTerms1')} <a href="#terms" onClick={(e) => e.preventDefault()}>{t('authTermsLink')}</a> {t('authAgreeAnd')} <a href="#privacy" onClick={(e) => e.preventDefault()}>{t('authPrivacyLink')}</a>.</span>
              </label>

              <button className="auth-primary" type="submit" disabled={authLoading}>
                {authLoading ? t('authSendingOtp') : t('authCreateGetOtp')} <ArrowRight size={16} style={{ display: 'inline', verticalAlign: 'middle', marginLeft: 4 }} />
              </button>

              {isPreviewEnvironment && (
                <button
                  className="auth-preview-direct-btn"
                  type="button"
                  onClick={quickTestLogin}
                >
                  <MessageSquare size={16} />
                  <span>Direct Chat</span>
                </button>
              )}

              <p className="auth-switch">
                {t('authAlreadyAccount')}{' '}
                <button
                  type="button"
                  onClick={() => { setAuthNotice(''); setAuthView('login'); }}
                >
                  {t('authLogInLower')}
                </button>
              </p>

              {authNotice && <div className="auth-notice" role="status">{authNotice}</div>}
            </form>
          )}

          {/* VERIFY VIEW */}
          {authView === 'verify' && (
            <form className="auth-card auth-compact-card" onSubmit={handleVerifySubmit}>
              <div className="auth-back-row">
                <button type="button" onClick={() => { setAuthNotice(''); setAuthView('signup'); }}>
                  <ArrowLeft size={17} /> {t('authBackToSignup')}
                </button>
              </div>
              <h1>{t('authCheckInbox')}</h1>
              <p className="auth-description">
                {t('authEnterCodeSentTo')} <strong>{pendingEmail || email || t('authYourEmailAddr')}</strong>.
              </p>

              <label className="auth-field-label" htmlFor="verify-code">{t('authVerificationCode')}</label>
              <div className="auth-input-wrap">
                <CheckCircle2 size={18} />
                <input
                  id="verify-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  pattern="[0-9]{6}"
                  required
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                />
              </div>

              <button className="auth-primary" type="submit" disabled={authLoading}>
                {authLoading ? t('authVerifyingOtp') : t('authVerifyEnter')} <ArrowRight size={16} style={{ display: 'inline', verticalAlign: 'middle', marginLeft: 4 }} />
              </button>

              <button
                type="button"
                className="auth-preview-link"
                disabled={authLoading}
                onClick={async () => {
                  const target = pendingEmail || email;
                  if (target) {
                    await sendOtp(target, 'email', 'resend verification');
                  } else {
                    setAuthNotice(t('authEnterEmailFirst'));
                  }
                }}
              >
                {authLoading ? t('authSendingNewCode') : t('authResendCode')}
              </button>

              {authNotice && <div className="auth-notice" role="status">{authNotice}</div>}
            </form>
          )}

          {/* FORGOT PASSWORD VIEW */}
          {authView === 'forgot' && (
            <form className="auth-card auth-compact-card" onSubmit={handleForgotSubmit}>
              <div className="auth-back-row">
                <button type="button" onClick={() => { setAuthNotice(''); setAuthView('login'); }}>
                  <ArrowLeft size={17} /> {t('authBackToLogin')}
                </button>
              </div>
              <h1>{t('authForgotPassword')}</h1>
              <p className="auth-description">{t('authForgotDesc')}</p>

              <label className="auth-field-label" htmlFor="reset-email">{t('authEmailLabel')}</label>
              <div className="auth-input-wrap">
                <Mail size={18} />
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>

              <button className="auth-primary" type="submit" disabled={authLoading}>
                {authLoading ? t('authSendingCode') : t('authSendResetCode')} <ArrowRight size={16} style={{ display: 'inline', verticalAlign: 'middle', marginLeft: 4 }} />
              </button>

              {authNotice && <div className="auth-notice" role="status">{authNotice}</div>}
            </form>
          )}

          {/* PROFILE SETUP VIEW */}
          {authView === 'profile' && (
            <form className="auth-card auth-compact-card" onSubmit={handleProfileSubmit}>
              <div className="auth-back-row">
                <button type="button" onClick={() => { setAuthNotice(''); setAuthView('signup'); }}>
                  <ArrowLeft size={17} /> {t('back')}
                </button>
              </div>
              <div className="auth-icon-tile"><UserRound size={23} /></div>
              <div className="auth-eyebrow">{t('authOneLastStep')}</div>
              <h1>{t('authSetupProfile')}</h1>
              <p className="auth-description">{t('authProfileDesc')}</p>

              <div className="auth-avatar-placeholder">
                <UserRound size={34} />
                <span>+</span>
              </div>

              <label className="auth-field-label" htmlFor="profile-name">{t('authDisplayName')}</label>
              <div className="auth-input-wrap">
                <UserRound size={18} />
                <input
                  id="profile-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('authHowCallYou')}
                />
              </div>

              <label className="auth-field-label" htmlFor="profile-email">{t('authEmailLabel')}</label>
              <div className="auth-input-wrap">
                <Mail size={18} />
                <input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>

              <button className="auth-primary" type="submit">
                {t('authSaveEnter')} <ArrowRight size={16} style={{ display: 'inline', verticalAlign: 'middle', marginLeft: 4 }} />
              </button>

              {authNotice && <div className="auth-notice" role="status">{authNotice}</div>}
            </form>
          )}

          <p className="auth-legal">{t('authLegalNote')}</p>
        </div>
      </div>
    </section>
  );
}
