import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useI18n } from '../i18n/LanguageContext';
import { soundFx } from '../utils/soundFx';

type AuthModalTab = 'signin' | 'signup' | 'reset';

export interface AuthModalProps {
  onNotify?: (message: string, tone?: 'info' | 'success' | 'accent') => void;
}

function GoogleColorGIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.22 7.22 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.61H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.94 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1C6.23 6.88 8.88 4.77 12 4.77Z"
      />
    </svg>
  );
}

/**
 * Luxury Riad Royal Authentication Modal:
 * - Google Sign-In (popup primary + automatic redirect fallback)
 * - Email & Password Sign-In / Create Account + Forgot Password reset flow
 * - Instant Guest Mode ("Continuer en tant qu'invité →") with zero forced login wall
 * - Mobile 100dvh-safe, 16px inputs (anti-iOS zoom), full FR / EN / AR RTL support.
 */
export function AuthModal({ onNotify }: AuthModalProps) {
  const { t } = useI18n();
  const {
    authModalOpen,
    closeAuthModal,
    authBusy,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resetPassword,
    continueAsGuest,
  } = useAuth();

  const [tab, setTab] = useState<AuthModalTab>('signin');
  const [pseudo, setPseudo] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  useEffect(() => {
    if (!authModalOpen) return;
    setErrorMsg(null);
    setResetSent(false);
    setShowPassword(false);
  }, [authModalOpen]);

  useEffect(() => {
    if (!authModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !authBusy) {
        closeAuthModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModalOpen, authBusy, closeAuthModal]);

  if (!authModalOpen) return null;

  const handleGoogleClick = async () => {
    soundFx.click();
    setErrorMsg(null);
    const res = await signInWithGoogle();
    if (res.ok) {
      if (!res.redirecting) {
        soundFx.roundWin();
        onNotify?.(t.profileSignedInToast, 'success');
      }
    } else if (res.errorKey) {
      setErrorMsg(t[res.errorKey]);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    soundFx.click();
    setErrorMsg(null);
    setResetSent(false);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMsg(t.authErrInvalidEmail);
      return;
    }

    if (tab === 'reset') {
      const res = await resetPassword(trimmedEmail);
      if (res.ok) {
        setResetSent(true);
      } else if (res.errorKey) {
        setErrorMsg(t[res.errorKey]);
      }
      return;
    }

    if (password.length < 6) {
      setErrorMsg(t.authErrWeakPassword);
      return;
    }

    if (tab === 'signup') {
      if (pseudo.trim().length < 2) {
        setErrorMsg(t.authErrPseudoRequired);
        return;
      }
      const res = await signUpWithEmail(pseudo.trim(), trimmedEmail, password);
      if (res.ok) {
        soundFx.roundWin();
        onNotify?.(t.profileSignedInToast, 'success');
      } else if (res.errorKey) {
        setErrorMsg(t[res.errorKey]);
      }
      return;
    }

    const res = await signInWithEmail(trimmedEmail, password);
    if (res.ok) {
      soundFx.roundWin();
      onNotify?.(t.profileSignedInToast, 'success');
    } else if (res.errorKey) {
      setErrorMsg(t[res.errorKey]);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titrit-auth-modal-title"
      data-testid="auth-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !authBusy) {
          closeAuthModal();
        }
      }}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0F2726]/65 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
    >
      <div
        data-testid="auth-modal-card"
        className="relative w-full max-w-[420px] max-h-[92dvh] overflow-y-auto rounded-[28px] bg-[#FAF7F2] border border-[#E5B53B]/55 shadow-[0_24px_64px_rgba(12,35,34,0.42)] text-[#143D3B]"
      >
        {/* Top 24K Gold Hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-[2.5px] rounded-full bg-gradient-to-r from-transparent via-[#E5B53B] to-transparent"
        />

        {/* Emerald Royal Header */}
        <div className="relative bg-gradient-to-br from-[#143D3B] via-[#184B48] to-[#113331] px-5 pt-5 pb-4 text-[#FAF7F2] rounded-t-[27px]">
          <button
            type="button"
            data-testid="auth-modal-close-btn"
            disabled={authBusy}
            onClick={() => {
              soundFx.click();
              closeAuthModal();
            }}
            aria-label={t.closeBtn}
            className="absolute top-3.5 end-3.5 w-8 h-8 rounded-full bg-white/12 hover:bg-white/22 text-[#FAF7F2] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E5B53B]/20 border border-[#E5B53B]/45 text-[#FFE082] text-[10.5px] font-extrabold tracking-wide mb-2">
            <Sparkles className="w-3 h-3" />
            <span>TITRITGames</span>
          </div>

          <h2
            id="titrit-auth-modal-title"
            className="text-lg sm:text-xl font-black tracking-tight text-white"
          >
            {tab === 'reset' ? t.authResetTitle : t.authModalTitle}
          </h2>
          <p className="mt-1 text-xs text-[#D5E6E3] leading-relaxed">
            {tab === 'reset' ? t.authResetSubtitle : t.authModalSubtitle}
          </p>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {tab !== 'reset' && (
            <>
              {/* Primary Google Sign-In CTA */}
              <button
                type="button"
                data-testid="auth-google-btn"
                disabled={authBusy}
                onClick={() => void handleGoogleClick()}
                className="w-full min-h-[50px] px-4 py-2.5 rounded-2xl bg-white hover:bg-[#FFFDF9] border border-[#DFD5C5] hover:border-[#E5B53B] shadow-[0_4px_14px_rgba(20,61,59,0.08)] text-[#1F242D] text-sm sm:text-[15px] font-extrabold inline-flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-65"
              >
                {authBusy ? (
                  <Loader2 className="w-5 h-5 animate-spin text-[#143D3B]" />
                ) : (
                  <GoogleColorGIcon />
                )}
                <span>{t.authContinueGoogle}</span>
              </button>

              {/* Hairline Divider */}
              <div className="flex items-center gap-3" aria-hidden="true">
                <div className="h-px flex-1 bg-[#E5DDD0]" />
                <span className="text-[11px] font-extrabold tracking-[0.14em] text-[#6B7A77]">
                  {t.orDivider}
                </span>
                <div className="h-px flex-1 bg-[#E5DDD0]" />
              </div>

              {/* Tabs: Sign In | Create Account */}
              <div
                role="tablist"
                className="grid grid-cols-2 p-1 rounded-2xl bg-[#EFE9DD] border border-[#E4DAC9]"
              >
                <button
                  type="button"
                  role="tab"
                  data-testid="auth-tab-signin"
                  aria-selected={tab === 'signin'}
                  onClick={() => {
                    soundFx.click();
                    setTab('signin');
                    setErrorMsg(null);
                  }}
                  className={`min-h-[38px] rounded-xl text-xs sm:text-[13px] font-extrabold transition-all cursor-pointer ${
                    tab === 'signin'
                      ? 'bg-[#143D3B] text-white shadow-xs'
                      : 'text-[#526461] hover:text-[#143D3B]'
                  }`}
                >
                  {t.authTabSignIn}
                </button>
                <button
                  type="button"
                  role="tab"
                  data-testid="auth-tab-signup"
                  aria-selected={tab === 'signup'}
                  onClick={() => {
                    soundFx.click();
                    setTab('signup');
                    setErrorMsg(null);
                  }}
                  className={`min-h-[38px] rounded-xl text-xs sm:text-[13px] font-extrabold transition-all cursor-pointer ${
                    tab === 'signup'
                      ? 'bg-[#143D3B] text-white shadow-xs'
                      : 'text-[#526461] hover:text-[#143D3B]'
                  }`}
                >
                  {t.authTabSignUp}
                </button>
              </div>
            </>
          )}

          {/* Email / Password Form */}
          <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3">
            {tab === 'signup' && (
              <div className="space-y-1">
                <label
                  htmlFor="titrit-auth-pseudo"
                  className="block text-xs font-extrabold text-[#143D3B]"
                >
                  {t.authPseudoLabel}
                </label>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7A77]" />
                  <input
                    id="titrit-auth-pseudo"
                    data-testid="auth-pseudo-input"
                    type="text"
                    maxLength={24}
                    autoComplete="nickname"
                    disabled={authBusy}
                    value={pseudo}
                    onChange={(e) => {
                      setPseudo(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder={t.authPseudoPlaceholder}
                    className="w-full min-h-[46px] ps-10 pe-3.5 py-2.5 rounded-2xl bg-white border border-[#E2D8C8] text-[#143D3B] placeholder-[#8A9794] text-[16px] font-semibold focus:border-[#E5B53B] focus:ring-2 focus:ring-[#E5B53B]/25 focus:outline-none transition-all touch-manipulation"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label
                htmlFor="titrit-auth-email"
                className="block text-xs font-extrabold text-[#143D3B]"
              >
                {t.authEmailLabel}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7A77]" />
                <input
                  id="titrit-auth-email"
                  data-testid="auth-email-input"
                  type="email"
                  dir="ltr"
                  inputMode="email"
                  autoComplete="email"
                  disabled={authBusy}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder={t.authEmailPlaceholder}
                  className="w-full min-h-[46px] ps-10 pe-3.5 py-2.5 rounded-2xl bg-white border border-[#E2D8C8] text-[#143D3B] placeholder-[#8A9794] text-[16px] font-semibold focus:border-[#E5B53B] focus:ring-2 focus:ring-[#E5B53B]/25 focus:outline-none transition-all touch-manipulation"
                />
              </div>
            </div>

            {tab !== 'reset' && (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="titrit-auth-password"
                    className="block text-xs font-extrabold text-[#143D3B]"
                  >
                    {t.authPasswordLabel}
                  </label>
                  {tab === 'signin' && (
                    <button
                      type="button"
                      data-testid="auth-forgot-password-btn"
                      onClick={() => {
                        soundFx.click();
                        setTab('reset');
                        setErrorMsg(null);
                        setResetSent(false);
                      }}
                      className="text-[11px] font-bold text-[#C43424] hover:underline cursor-pointer"
                    >
                      {t.authForgotPasswordLink}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7A77]" />
                  <input
                    id="titrit-auth-password"
                    data-testid="auth-password-input"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    minLength={6}
                    autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
                    disabled={authBusy}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder={t.authPasswordPlaceholder}
                    className="w-full min-h-[46px] ps-10 pe-11 py-2.5 rounded-2xl bg-white border border-[#E2D8C8] text-[#143D3B] placeholder-[#8A9794] text-[16px] font-semibold focus:border-[#E5B53B] focus:ring-2 focus:ring-[#E5B53B]/25 focus:outline-none transition-all touch-manipulation"
                  />
                  <button
                    type="button"
                    data-testid="auth-toggle-password-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? t.authHidePasswordAria : t.authShowPasswordAria}
                    className="absolute end-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-xl text-[#5E6E6B] hover:text-[#143D3B] hover:bg-[#FAF7F2] flex items-center justify-center cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                data-testid="auth-error-banner"
                className="rounded-2xl bg-[#FFF1EE] border border-[#FF5E4D]/45 px-3.5 py-2.5 text-xs font-bold text-[#B42318] leading-relaxed"
              >
                {errorMsg}
              </div>
            )}

            {resetSent && (
              <div
                role="status"
                data-testid="auth-reset-success-banner"
                className="rounded-2xl bg-[#ECFDF3] border border-[#16A34A]/40 px-3.5 py-2.5 text-xs font-bold text-[#166534] flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#16A34A]" />
                <span>{t.authResetSentSuccess}</span>
              </div>
            )}

            <button
              type="submit"
              data-testid="auth-submit-btn"
              disabled={authBusy}
              className="btn-shine riad-btn-coral w-full min-h-[50px] px-4 py-3 rounded-2xl text-sm sm:text-[15px] font-extrabold inline-flex items-center justify-center gap-2 disabled:opacity-65 cursor-pointer"
            >
              {authBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>
                    {tab === 'reset'
                      ? t.authResetSendBtn
                      : tab === 'signup'
                        ? t.authSignUpSubmitBtn
                        : t.authSignInSubmitBtn}
                  </span>
                  <ArrowRight className="w-4 h-4 rtl:rotate-180" />
                </>
              )}
            </button>

            {tab === 'reset' && (
              <button
                type="button"
                data-testid="auth-back-to-signin-btn"
                onClick={() => {
                  soundFx.click();
                  setTab('signin');
                  setErrorMsg(null);
                  setResetSent(false);
                }}
                className="w-full min-h-[42px] rounded-2xl text-xs font-extrabold text-[#143D3B] hover:bg-[#EFE9DD] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                <span>{t.authBackToSignIn}</span>
              </button>
            )}
          </form>

          <p className="text-[11px] font-semibold text-center text-[#5E6E6B] leading-snug">
            {t.authSyncBenefitNote}
          </p>

          {/* Bottom Secondary CTA: Instant Guest Mode */}
          <div className="pt-1 border-t border-[#EAE1D3]">
            <button
              type="button"
              data-testid="auth-continue-guest-btn"
              disabled={authBusy}
              onClick={() => {
                soundFx.click();
                continueAsGuest();
              }}
              className="w-full min-h-[44px] rounded-2xl bg-[#F3EDE2] hover:bg-[#EAE1D1] border border-[#E2D6C2] text-xs sm:text-[13px] font-extrabold text-[#143D3B] transition-colors cursor-pointer disabled:opacity-60"
            >
              {t.authContinueGuestBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
