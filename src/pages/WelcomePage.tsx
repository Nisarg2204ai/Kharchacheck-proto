import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserRound,
  Wallet,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { VALIDATION_LIMITS } from '../types/finance';
import { AuthMascotScene, MascotMood } from '../components/ui/AuthMascotScene';

type AuthTab = 'login' | 'signup';

function evaluatePasswordStrength(pw: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  barColor: string;
  textColor: string;
} {
  if (!pw) {
    return { score: 0, label: '', barColor: 'bg-[#e6ddd0]', textColor: 'text-[#665b60]' };
  }
  let pts = 0;
  if (pw.length >= 6) pts += 1;
  if (pw.length >= 10) pts += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) pts += 1;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) pts += 1;

  if (pts <= 1) {
    return { score: 1, label: 'Weak · add length & numbers', barColor: 'bg-[#dc2626]', textColor: 'text-[#b91c1c]' };
  }
  if (pts === 2) {
    return { score: 2, label: 'Fair · mix letters & symbols', barColor: 'bg-[#e38933]', textColor: 'text-[#9a4d09]' };
  }
  if (pts === 3) {
    return { score: 3, label: 'Good · almost uncrackable', barColor: 'bg-[#5e34ae]', textColor: 'text-[#47228c]' };
  }
  return { score: 4, label: 'Strong · locked down tight', barColor: 'bg-[#15803d]', textColor: 'text-[#15803d]' };
}

export const WelcomePage: React.FC = () => {
  const {
    user,
    openDemo,
    openGuest,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resendVerificationEmail,
    refreshEmailVerification,
    sendResetPassword,
    clearSyncError,
    signOutAccount,
    syncStatus,
    syncError,
  } = useWorkspace();

  const [tab, setTab] = useState<AuthTab>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'none' | 'email' | 'password' | 'name'>('none');
  const [formError, setFormError] = useState<string | null>(null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState<'resend' | 'refresh' | null>(null);
  const [verifyFeedback, setVerifyFeedback] = useState<string | null>(null);
  const [guestOpen, setGuestOpen] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestError, setGuestError] = useState<string | null>(null);

  const needsVerification = Boolean(user && !user.emailVerified);
  const passwordStrength = useMemo(() => evaluatePasswordStrength(password), [password]);

  const mascotMood: MascotMood = needsVerification
    ? 'happy'
    : focusedField === 'password'
      ? showPassword
        ? 'password-peek'
        : 'password-hidden'
      : focusedField === 'email' || focusedField === 'name'
        ? 'email'
        : 'idle';

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setFormError(null);
    setResetMessage(null);
    clearSyncError();
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setResetMessage(null);
    const cleanEmail = email.trim();
    if (!cleanEmail || !new RegExp(VALIDATION_LIMITS.EMAIL_PATTERN).test(cleanEmail)) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    if (tab === 'login') {
      const res = await signInWithEmail(cleanEmail, password);
      if (!res.ok && res.error) {
        setFormError(res.error);
      }
    } else {
      const res = await signUpWithEmail(cleanEmail, password, name);
      if (!res.ok && res.error) {
        setFormError(res.error);
      }
    }
    setSubmitting(false);
  };

  const handleForgotPassword = async () => {
    setFormError(null);
    setResetMessage(null);
    const cleanEmail = email.trim();
    if (!cleanEmail || !new RegExp(VALIDATION_LIMITS.EMAIL_PATTERN).test(cleanEmail)) {
      setFormError('Enter your email address above first, then click Forgot password.');
      return;
    }
    setSubmitting(true);
    const res = await sendResetPassword(cleanEmail);
    setSubmitting(false);
    if (res.ok) {
      setResetMessage(`Reset link sent to ${cleanEmail}. Check your inbox!`);
    } else if (res.error) {
      setFormError(res.error);
    }
  };

  const handleResendVerification = async () => {
    setVerifyBusy('resend');
    setVerifyFeedback(null);
    const res = await resendVerificationEmail();
    setVerifyBusy(null);
    setVerifyFeedback(
      res.ok ? 'Fresh verification link sent! Check your inbox or spam folder.' : (res.error ?? null)
    );
  };

  const handleRefreshVerification = async () => {
    setVerifyBusy('refresh');
    setVerifyFeedback(null);
    const res = await refreshEmailVerification();
    setVerifyBusy(null);
    if (!res.verified && res.error) {
      setVerifyFeedback(res.error);
    }
  };

  const handleGuestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setGuestError(null);
    const cleanName = guestName.trim();
    const cleanEmail = guestEmail.trim();
    if (!cleanName) {
      setGuestError('Enter your name to continue locally.');
      return;
    }
    if (cleanEmail && !new RegExp(VALIDATION_LIMITS.EMAIL_PATTERN).test(cleanEmail)) {
      setGuestError('Please enter a valid email address or leave it blank.');
      return;
    }
    openGuest({ name: cleanName, email: cleanEmail });
  };

  const activeError = formError || syncError;

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#faf3e1] text-[#0c0809]">
      {/* Left Playful Showcase Side */}
      <aside
        className="lg:col-span-6 relative overflow-hidden flex flex-col justify-between px-6 sm:px-10 lg:px-12 py-7 lg:py-10 text-[#faf3e1]"
        style={{
          background:
            'radial-gradient(85% 65% at 88% 12%, rgba(227, 137, 51, 0.28) 0%, rgba(227, 137, 51, 0) 56%), radial-gradient(75% 65% at 10% 94%, rgba(238, 231, 250, 0.16) 0%, rgba(238, 231, 250, 0) 60%), linear-gradient(155deg, #24104b 0%, #3b1c78 48%, #47228c 100%)',
        }}
      >
        {/* Subtle Dot Texture */}
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.1] pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(circle, #faf3e1 1px, transparent 1px)',
            backgroundSize: '26px 26px',
          }}
        />

        {/* Wordmark */}
        <header className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center bg-[#eee7fa] text-[#47228c] shadow-md"
              aria-hidden="true"
            >
              <Wallet className="w-[18px] h-[18px]" />
            </span>
            <span className="font-display text-lg font-extrabold tracking-tight text-white">
              KharchaCheck
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-3 py-1 rounded-full bg-[#eee7fa]/16 border border-[#eee7fa]/25 text-[#faf3e1]">
            <Sparkles className="w-3 h-3 text-[#e38933]" aria-hidden="true" />
            INR Smart Tracker
          </span>
        </header>

        {/* Expressive Headline + Animated Mascot */}
        <div className="relative z-10 my-6 lg:my-auto py-2 lg:py-6 space-y-4 lg:space-y-5 text-center lg:text-left">
          <div className="space-y-2.5 max-w-lg mx-auto lg:mx-0">
            <h1 className="font-display text-3xl sm:text-4xl xl:text-[46px] font-extrabold leading-[1.08] tracking-tight text-white">
              Your money.
              <br />
              Your rules.{' '}
              <span className="text-[#e38933]">Your era.</span>
            </h1>
            <p className="text-sm sm:text-base text-[#eee7fa]/90 font-medium leading-relaxed">
              Track less. Stress less. Live more.
            </p>
          </div>

          {/* Reactive Animated SVG Mascot + Floating Coins */}
          <div className="py-1 hidden sm:block">
            <AuthMascotScene mood={mascotMood} />
          </div>

          {/* Tasteful Highlight Stickers */}
          <div className="hidden lg:flex flex-wrap items-center gap-2 pt-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-white/12 border border-white/18 text-[#faf3e1]">
              <span aria-hidden="true">⚡</span> Safe-to-Spend live
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-white/12 border border-white/18 text-[#faf3e1]">
              <span aria-hidden="true">🔁</span> Carry-over math
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-white/12 border border-white/18 text-[#faf3e1]">
              <span aria-hidden="true">🔔</span> Renewal alerts
            </span>
          </div>
        </div>

        {/* Footer Caption */}
        <p className="relative z-10 text-[11px] text-[#eee7fa]/70 text-center lg:text-left hidden sm:block">
          {focusedField === 'password' && !showPassword
            ? '🙈 Don’t worry, we aren’t looking at your password.'
            : focusedField === 'password' && showPassword
              ? '👀 Password peeking enabled — make sure nobody’s behind you!'
              : 'Know your Kharcha. Control your Future. · Integer paise precision'}
        </p>
      </aside>

      {/* Right Authentication Card Side */}
      <main className="lg:col-span-6 flex items-center justify-center px-5 sm:px-10 py-8 sm:py-12">
        <div className="w-full max-w-[436px] bg-white border border-[#e6ddd0] rounded-[26px] p-6 sm:p-8 shadow-[0_18px_48px_-24px_rgba(71,34,140,0.22)] space-y-5 kc-page-enter">
          {needsVerification && user ? (
            /* Friendly Email Verification Prompt */
            <div className="space-y-5 text-center py-2">
              <div className="w-14 h-14 rounded-2xl bg-[#eee7fa] border border-[#d6c7f2] text-[#47228c] flex items-center justify-center mx-auto">
                <Mail className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-display text-2xl font-extrabold text-[#0c0809]">
                  Check your inbox ✉️
                </h2>
                <p className="text-sm text-[#4a4044] leading-relaxed">
                  We sent a verification link to{' '}
                  <strong className="text-[#47228c] break-all">{user.email}</strong>. Click it to unlock private cloud syncing.
                </p>
              </div>

              {verifyFeedback && (
                <p
                  role="status"
                  className="text-xs font-medium bg-[#eee7fa] border border-[#d6c7f2] text-[#47228c] rounded-xl px-3.5 py-2.5"
                >
                  {verifyFeedback}
                </p>
              )}

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={verifyBusy !== null}
                  onClick={() => void handleRefreshVerification()}
                  className="w-full kc-btn kc-btn-primary"
                >
                  {verifyBusy === 'refresh' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  I&apos;ve verified — continue
                </button>
                <button
                  type="button"
                  disabled={verifyBusy !== null}
                  onClick={() => void handleResendVerification()}
                  className="w-full kc-btn kc-btn-secondary"
                >
                  {verifyBusy === 'resend' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4" />
                  )}
                  Resend verification email
                </button>
              </div>

              <button
                type="button"
                onClick={() => void signOutAccount()}
                className="text-xs font-semibold text-[#665b60] hover:text-[#47228c] cursor-pointer transition-colors"
              >
                Use a different account
              </button>
            </div>
          ) : (
            <>
              {/* Header & Animated Tab Switcher */}
              <div className="space-y-4">
                <div className="space-y-1">
                  <span className="kc-sticker">
                    {tab === 'login' ? '👋 Welcome back' : '🚀 Fresh start'}
                  </span>
                  <h2 className="font-display text-2xl font-extrabold text-[#0c0809] tracking-tight pt-1">
                    {tab === 'login' ? 'Log in to KharchaCheck' : 'Create your account'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#665b60]">
                    {tab === 'login'
                      ? 'Fresh sign-in keeps your finances private on every visit.'
                      : 'Sync budgets, subscriptions & carry-overs securely.'}
                  </p>
                </div>

                {/* Segmented Login / Sign Up Switch */}
                <div
                  role="tablist"
                  aria-label="Authentication mode"
                  className="relative grid grid-cols-2 p-1 rounded-2xl bg-[#eee7fa]"
                >
                  <span
                    aria-hidden="true"
                    className="absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-xl bg-white shadow-sm transition-transform duration-200 ease-out"
                    style={{
                      transform: tab === 'login' ? 'translate3d(4px, 0, 0)' : 'translate3d(calc(100% + 4px), 0, 0)',
                    }}
                  />
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'login'}
                    onClick={() => switchTab('login')}
                    className={`relative z-10 min-h-[40px] rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                      tab === 'login' ? 'text-[#47228c]' : 'text-[#4a4044] hover:text-[#47228c]'
                    }`}
                  >
                    Log In
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'signup'}
                    onClick={() => switchTab('signup')}
                    className={`relative z-10 min-h-[40px] rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                      tab === 'signup' ? 'text-[#47228c]' : 'text-[#4a4044] hover:text-[#47228c]'
                    }`}
                  >
                    Sign Up
                  </button>
                </div>
              </div>

              {/* Email / Password Form */}
              <form onSubmit={(e) => void handleAuthSubmit(e)} className="space-y-3.5" noValidate>
                {tab === 'signup' && (
                  <div className="kc-page-enter">
                    <label htmlFor="auth-name" className="block text-xs font-semibold text-[#0c0809] mb-1.5">
                      Your name <span className="font-normal text-[#665b60]">(optional)</span>
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      autoComplete="name"
                      maxLength={VALIDATION_LIMITS.MAX_NAME_LENGTH}
                      placeholder="e.g., Aarav Sharma"
                      value={name}
                      onFocus={() => setFocusedField('name')}
                      onBlur={() => setFocusedField('none')}
                      onChange={(e) => setName(e.target.value)}
                      className="kc-input"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className="block text-xs font-semibold text-[#0c0809] mb-1.5">
                    Email address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    maxLength={VALIDATION_LIMITS.MAX_EMAIL_LENGTH}
                    placeholder="you@example.com"
                    value={email}
                    onFocus={() => setFocusedField('email')}
                    onBlur={() => setFocusedField('none')}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    required
                    className="kc-input"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="auth-password" className="text-xs font-semibold text-[#0c0809]">
                      Password
                    </label>
                    {tab === 'login' && (
                      <button
                        type="button"
                        onClick={() => void handleForgotPassword()}
                        className="text-[11px] font-semibold text-[#47228c] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                      placeholder={tab === 'login' ? 'Enter your password' : 'At least 6 characters'}
                      value={password}
                      onFocus={() => setFocusedField('password')}
                      onBlur={() => setFocusedField('none')}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      required
                      className="kc-input pr-11"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-xl flex items-center justify-center text-[#665b60] hover:bg-[#eee7fa] hover:text-[#47228c] transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Animated Password Strength Indicator (Sign Up) */}
                  {tab === 'signup' && password.length > 0 && (
                    <div className="mt-2 space-y-1.5 kc-page-enter" aria-live="polite">
                      <div className="grid grid-cols-4 gap-1.5 h-1.5">
                        {[1, 2, 3, 4].map((step) => (
                          <div key={step} className="rounded-full bg-[#eee7fa] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                passwordStrength.score >= step ? passwordStrength.barColor : 'w-0'
                              }`}
                              style={{
                                width: passwordStrength.score >= step ? '100%' : '0%',
                              }}
                            />
                          </div>
                        ))}
                      </div>
                      <p className={`text-[11px] font-semibold ${passwordStrength.textColor}`}>
                        {passwordStrength.label}
                      </p>
                    </div>
                  )}
                </div>

                {activeError && (
                  <p
                    role="alert"
                    className="text-xs font-medium text-[#b91c1c] bg-[#fef2f2] border border-[#fecaca] rounded-xl px-3.5 py-2.5 leading-snug"
                  >
                    {activeError}
                  </p>
                )}

                {resetMessage && (
                  <p
                    role="status"
                    className="text-xs font-medium text-[#15803d] bg-[#ecfdf3] border border-[#bbf7d0] rounded-xl px-3.5 py-2.5 leading-snug"
                  >
                    {resetMessage}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting || syncStatus === 'loading'}
                  className="w-full kc-btn kc-btn-primary min-h-[46px] text-sm"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {tab === 'login' ? 'Signing you in...' : 'Creating account...'}
                    </>
                  ) : (
                    <>
                      {tab === 'login' ? 'Log In' : 'Create Account'}
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              {/* Divider */}
              <div className="relative flex items-center">
                <div className="flex-1 h-px bg-[#ece2ca]" />
                <span className="px-3 text-[11px] font-semibold text-[#665b60] whitespace-nowrap">
                  or continue with
                </span>
                <div className="flex-1 h-px bg-[#ece2ca]" />
              </div>

              {/* Google Sign-In */}
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={syncStatus === 'loading' || submitting}
                className="w-full min-h-[46px] px-4 rounded-xl bg-white border border-[#d6c7f2] text-[#0c0809] text-sm font-semibold flex items-center justify-center gap-2.5 hover:bg-[#eee7fa]/55 hover:border-[#47228c]/40 active:scale-[0.985] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <GoogleMark />
                <span>{syncStatus === 'loading' && !submitting ? 'Connecting...' : 'Continue with Google'}</span>
              </button>

              {/* Secondary Guest & Demo Options */}
              <div className="pt-3 border-t border-[#ece2ca] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setGuestOpen((v) => !v)}
                    className="kc-btn kc-btn-neutral min-h-[40px] px-3.5 text-xs flex-1"
                  >
                    <UserRound className="w-3.5 h-3.5 text-[#47228c]" />
                    {guestOpen ? 'Hide Guest Login' : 'Continue as Guest'}
                  </button>
                  <button
                    type="button"
                    onClick={openDemo}
                    className="kc-btn kc-btn-accent min-h-[40px] px-4 text-xs"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Try Demo
                  </button>
                </div>

                {guestOpen && (
                  <form
                    onSubmit={handleGuestSubmit}
                    className="rounded-2xl bg-[#eee7fa]/45 border border-[#d6c7f2] p-4 space-y-3 kc-page-enter"
                  >
                    <p className="text-[11px] font-semibold text-[#47228c]">
                      Offline Guest Workspace (saved locally on this device)
                    </p>
                    <input
                      type="text"
                      aria-label="Guest full name"
                      maxLength={VALIDATION_LIMITS.MAX_NAME_LENGTH}
                      placeholder="Your name *"
                      value={guestName}
                      onChange={(e) => {
                        setGuestName(e.target.value);
                        if (guestError) setGuestError(null);
                      }}
                      required
                      className="kc-input"
                    />
                    <input
                      type="email"
                      aria-label="Guest email (optional)"
                      maxLength={VALIDATION_LIMITS.MAX_EMAIL_LENGTH}
                      placeholder="Email (optional)"
                      value={guestEmail}
                      onChange={(e) => {
                        setGuestEmail(e.target.value);
                        if (guestError) setGuestError(null);
                      }}
                      className="kc-input"
                    />
                    {guestError && (
                      <p role="alert" className="text-xs font-medium text-[#b91c1c]">
                        {guestError}
                      </p>
                    )}
                    <button type="submit" className="w-full kc-btn kc-btn-primary min-h-[42px] text-xs">
                      Enter Guest Workspace <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </form>
                )}

                <p className="text-[11px] text-[#665b60] flex items-start gap-1.5 leading-snug">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#15803d] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Real Firebase authentication only. Never enter bank PINs, OTPs, card, Aadhaar, or PAN numbers anywhere in the app.
                  </span>
                </p>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
};

const GoogleMark: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 10.2v3.9h5.5c-.2 1.2-1.4 3.6-5.5 3.6-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 2.8 14.7 1.8 12 1.8 6.4 1.8 1.8 6.4 1.8 12S6.4 22.2 12 22.2c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z"
    />
  </svg>
);
