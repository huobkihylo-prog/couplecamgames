import { useState } from 'react';
import { Cloud, LogIn } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useI18n } from '../i18n/LanguageContext';
import { soundFx } from '../utils/soundFx';

export interface AccountHeaderPillProps {
  playerName: string;
  compactMobile?: boolean;
  hideLabelBelowSm?: boolean;
  testId?: string;
}

/**
 * Compact Luxury Riad Royal Account Pill displayed ONLY in HomeScreen and RoomLobby headers
 * (strictly hidden during active gameplay).
 * - Guest state: initials avatar + "Connexion / Sign In / دخول" -> opens AuthModal.
 * - Signed-in state: Google photo or monogram + display name + synced cloud badge -> opens ProfileModal.
 */
export function AccountHeaderPill({
  playerName,
  compactMobile = false,
  hideLabelBelowSm = false,
  testId = 'account-header-pill',
}: AccountHeaderPillProps) {
  const { t } = useI18n();
  const { isSignedIn, profile, user, syncingCloud, openAuthModal, openProfileModal } = useAuth();
  const [imgFailed, setImgFailed] = useState(false);

  const displayName =
    (isSignedIn ? profile?.displayName || user?.displayName : playerName)?.trim() || 'J1';
  const initials = displayName.slice(0, 2).toUpperCase();
  const photoURL = isSignedIn && !imgFailed ? profile?.photoURL || user?.photoURL || null : null;

  if (!isSignedIn) {
    return (
      <button
        type="button"
        data-testid={testId}
        data-auth-state="guest"
        onClick={() => {
          soundFx.click();
          openAuthModal();
        }}
        aria-label={t.authSignInPill}
        className={`h-8 sm:h-9 rounded-full bg-white/95 hover:bg-[#FFFDF9] border border-[#E5DAC8] hover:border-[#E5B53B] text-[#143D3B] shadow-2xs inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0 whitespace-nowrap ${
          hideLabelBelowSm
            ? 'w-8 sm:w-auto sm:px-3'
            : compactMobile
              ? 'px-2 sm:px-3'
              : 'px-2.5 sm:px-3'
        }`}
      >
        <span
          aria-hidden="true"
          className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-gradient-to-br from-[#1C5752] to-[#143D3B] border border-[#E5B53B]/70 text-[#FFE082] text-[9.5px] sm:text-[10px] font-black flex items-center justify-center shrink-0"
        >
          {initials}
        </span>
        <span
          className={`${
            hideLabelBelowSm ? 'hidden sm:inline' : 'inline'
          } text-[11px] sm:text-xs font-extrabold tracking-tight text-[#143D3B]`}
        >
          {t.authSignInPill}
        </span>
        <LogIn className="w-3 h-3 text-[#FF5E4D] shrink-0 hidden sm:block rtl:rotate-180" />
      </button>
    );
  }

  return (
    <button
      type="button"
      data-testid={testId}
      data-auth-state="signed-in"
      onClick={() => {
        soundFx.click();
        openProfileModal();
      }}
      aria-label={`${t.profileTitle} — ${displayName}`}
      className={`h-8 sm:h-9 rounded-full bg-gradient-to-b from-[#1A4D4A] to-[#143D3B] hover:brightness-110 border border-[#E5B53B]/70 text-[#FAF7F2] shadow-[0_4px_12px_rgba(20,61,59,0.20)] inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0 ${
        hideLabelBelowSm
          ? 'w-8 sm:w-auto sm:pl-1.5 sm:pr-3 sm:max-w-[180px]'
          : 'pl-1 pr-2 sm:pl-1.5 sm:pr-3 max-w-[138px] sm:max-w-[180px]'
      }`}
    >
      {photoURL ? (
        <img
          src={photoURL}
          alt={displayName}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-6 h-6 sm:w-6.5 sm:h-6.5 rounded-full object-cover border border-[#E5B53B]/80 shrink-0"
        />
      ) : (
        <span
          aria-hidden="true"
          className="w-6 h-6 sm:w-6.5 sm:h-6.5 rounded-full bg-gradient-to-br from-[#FFE082] to-[#E5B53B] text-[#143D3B] text-[10px] font-black flex items-center justify-center shrink-0"
        >
          {initials}
        </span>
      )}

      <span
        className={`${
          hideLabelBelowSm ? 'hidden sm:inline' : 'inline'
        } text-[11px] sm:text-xs font-extrabold truncate leading-none`}
      >
        {displayName}
      </span>

      <span
        aria-hidden="true"
        className={`${
          hideLabelBelowSm ? 'hidden sm:flex' : 'flex'
        } w-4 h-4 rounded-full items-center justify-center shrink-0 ${
          syncingCloud ? 'bg-[#E5B53B]/30 text-[#FFE082] animate-pulse' : 'bg-[#22C55E]/20 text-[#86EFAC]'
        }`}
      >
        <Cloud className="w-2.5 h-2.5" />
      </span>
    </button>
  );
}
