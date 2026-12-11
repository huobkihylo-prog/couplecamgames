import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Check,
  Clock,
  Copy,
  Crown,
  Dices,
  Loader2,
  Lock,
  LogOut,
  MicOff,
  Play,
  Share2,
  Target,
  Timer,
  Trophy,
  UserPlus,
  Users,
  WifiOff,
} from 'lucide-react';
import {
  ROOM_SEAT_COLOR_ORDER,
  ROOM_SEAT_HEX,
  type AiOpponentCount,
  type FloatingQuickReaction,
  type KitchenChefGender,
  type MicAccessStatus,
  type ParchisiDiceCount,
  type ParchisiMode,
  type RoomPlayerSlot,
  type RoomReactionKind,
  type RoomSeatIndex,
  type ThrowableItemId,
  type VoiceConnectionStatus,
} from '../types/duoplay';
import { MONOPOLY_TOKEN_ORDER, type MonopolyTokenId } from '../game/monopolyTypes';
import type { PoolLaunchOptions } from '../game/poolTypes';
import {
  INITIAL_WALLET_COINS,
  STAKE_TIERS,
  canAffordStake,
  canClaimFreeRefill,
  isCoopGame,
  type StakeTier,
} from '../game/coinsEngine';
import {
  buildLeaderboardRows,
  loadScoreboardStore,
  resetScoreboardStore,
  type ScoreboardGameKey,
  type ScoreboardRosterPlayer,
  type ScoreboardStore,
} from '../game/scoreboard';
import { loadGearPrefs } from '../utils/gearPrefs';
import { buildRoomShareUrl, copyTextToClipboard } from '../utils/clipboard';
import {
  computeLobbyReadiness,
  getCanonicalPlayerKey,
  isPlayerOnline,
  resolvePoolAimAgreement,
} from '../services/roomPlatformLogic';
import { soundFx } from '../utils/soundFx';
import { useI18n } from '../i18n/LanguageContext';
import { getDefaultAiName, getLocalizedTokenName } from '../i18n/i18n';
import { TitritLogo } from './TitritLogo';
import { LanguageSwitcher } from './LanguageSwitcher';
import { AudioSettingsPopover, MicControlButton } from './AudioSettingsPopover';
import { AccountHeaderPill } from './AccountHeaderPill';
import { VoiceStatusBadge } from './VoiceStatusBadge';
import { InstallAppBanner } from './InstallAppBanner';
import { AdsterraIframeBanner } from './AdBanner';
import { CasinoChipSvg, GoldCoinSvg, RewardSmartlinkButton, WalletBadge } from './CasinoBettingUI';
import { ThrowablePopover } from './ThrowableArtwork';
import { PreMatchSetupOverlay } from './PreMatchSetupOverlay';
import type { OneBodyMapChoice } from '../games/onebody/oneBodyMap';
import type { KitchenMapChoice } from '../games/kitchen/kitchenMap';
import { ScoreboardModal } from './ScoreboardModal';
import { GameBannerCard, type LobbyGameKey } from './GameBannerCard';
import { ParchisiRulesModal } from './ParchisiRulesModal';
import { MonopolyRulesModal } from './monopoly/MonopolyRulesModal';
import { MirageRulesModal } from './mirage/MirageRulesModal';
import { PoolRulesModal } from './pool/PoolArtwork';
import { Hez2RulesModal } from './hez2/Hez2RulesModal';
import { ImpostorRulesModal } from './impostor/ImpostorRulesModal';
import { MonopolyTokenSvg } from './monopoly/MonopolyBoardArtwork';

export interface RoomLobbyProps {
  roomCode: string;
  isHost: boolean;
  isAIMode: boolean;
  localSeat: RoomSeatIndex;
  localPlayerId?: string;
  originalHostId?: string;
  activeHostId?: string;
  roomPlayers: RoomPlayerSlot[];
  roomPresence?: Record<string, number>;
  readyMap?: Record<string, boolean>;
  selectedLobbyGame?: LobbyGameKey;
  poolAimVotes?: Record<string, boolean>;
  sessionScores?: Record<string, number>;
  aiOpponentCount: AiOpponentCount;
  guestConnected: boolean;
  diceCount: ParchisiDiceCount;
  gameMode?: ParchisiMode;
  micMuted: boolean;
  micStatus?: MicAccessStatus;
  micHint?: string | null;
  voiceStatus: VoiceConnectionStatus;
  localSpeaking: boolean;
  remoteSpeaking: boolean;
  remoteSpeakingBySeat: Record<number, boolean>;
  floatingReactions: FloatingQuickReaction[];
  onSetDiceCount: (count: ParchisiDiceCount) => void;
  onSetAiOpponentCount: (count: AiOpponentCount) => void;
  onStartParcheesi: () => void;
  onStartMonopoly: (hostToken: MonopolyTokenId, guestToken: MonopolyTokenId) => void;
  onStartMirage: () => void;
  onStartPool: (options: PoolLaunchOptions) => void;
  onStartHez2: () => void;
  onStartImpostor: () => void;
  onStartOneBody: (mapChoice?: OneBodyMapChoice) => void;
  onStartKitchen: (mapChoice?: KitchenMapChoice) => void;
  oneBodyMapChoice: OneBodyMapChoice;
  onSelectOneBodyMapChoice: (choice: OneBodyMapChoice) => void;
  kitchenMapChoice: KitchenMapChoice;
  onSelectKitchenMapChoice: (choice: KitchenMapChoice) => void;
  kitchenChefGender: KitchenChefGender;
  onSelectKitchenChefGender: (gender: KitchenChefGender) => void;
  onRetryVoiceCall: () => void;
  onRequestLeaveRoom: () => void;
  onSendRoomReaction: (
    kind: RoomReactionKind,
    item: string,
    targetSeat?: RoomSeatIndex,
  ) => Promise<boolean> | void;
  reactionCooldownActive: boolean;
  walletCoins: number;
  selectedStake: StakeTier;
  onSelectStake: (tier: StakeTier) => void;
  onClaimFreeRefill: () => void;
  onToggleLocalReady?: () => void;
  onSelectLobbyGame?: (game: LobbyGameKey) => void;
  onTogglePoolAimVote?: () => void;
  onResetSessionScores?: () => void;
  onNotify?: (message: string, tone?: 'success' | 'info' | 'accent') => void;
}

const SEAT_INTERACTIVE_BG: readonly string[] = [
  'bg-[#FFF8F6] border-[#F5D6CE] hover:border-[#FF5E4D]/55',
  'bg-[#F3FBF6] border-[#CBE9D7] hover:border-[#16A34A]/55',
  'bg-[#F4F8FF] border-[#CFE0FA] hover:border-[#2563EB]/55',
  'bg-[#FFFBF0] border-[#F4DFAA] hover:border-[#D97706]/55',
];

function useIsDesktopLg(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
    return window.matchMedia('(min-width: 1024px)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

export function RoomLobby({
  roomCode,
  isHost,
  isAIMode,
  localSeat,
  localPlayerId,
  activeHostId,
  roomPlayers,
  roomPresence,
  readyMap,
  selectedLobbyGame,
  poolAimVotes,
  sessionScores,
  aiOpponentCount,
  guestConnected,
  diceCount,
  micMuted,
  voiceStatus,
  localSpeaking,
  remoteSpeaking,
  remoteSpeakingBySeat,
  floatingReactions,
  onSetDiceCount,
  onSetAiOpponentCount,
  onStartParcheesi,
  onStartMonopoly,
  onStartMirage,
  onStartPool,
  onStartHez2,
  onStartImpostor,
  onStartOneBody,
  onStartKitchen,
  oneBodyMapChoice,
  onSelectOneBodyMapChoice,
  kitchenMapChoice,
  onSelectKitchenMapChoice,
  kitchenChefGender,
  onSelectKitchenChefGender,
  onRetryVoiceCall,
  onRequestLeaveRoom,
  onSendRoomReaction,
  reactionCooldownActive,
  walletCoins,
  selectedStake,
  onSelectStake,
  onClaimFreeRefill,
  onToggleLocalReady,
  onSelectLobbyGame,
  onTogglePoolAimVote,
  onResetSessionScores,
  onNotify,
}: RoomLobbyProps) {
  const { lang, t } = useI18n();
  const isDesktopLg = useIsDesktopLg();
  const initialGear = useMemo(() => loadGearPrefs(), []);

  const [selectedGame, setSelectedGame] = useState<LobbyGameKey>(selectedLobbyGame ?? 'hez2');
  const [oneBodyPreMatchOpen, setOneBodyPreMatchOpen] = useState(false);
  const [kitchenPreMatchOpen, setKitchenPreMatchOpen] = useState(false);
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const [scoreboardStore, setScoreboardStore] = useState<ScoreboardStore>(() => loadScoreboardStore());

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Essential Match Rules Only (NO Dice Skin or Pool Cue Skin pickers in Lobby)
  const [selectedToken, setSelectedToken] = useState<MonopolyTokenId>('hat');
  const [poolGuideEnabled, setPoolGuideEnabled] = useState(true);
  const [poolShotClockEnabled, setPoolShotClockEnabled] = useState(!isAIMode);
  const [poolCallPocketEnabled, setPoolCallPocketEnabled] = useState(true);

  const [openRulesGame, setOpenRulesGame] = useState<LobbyGameKey | null>(null);
  const [throwTarget, setThrowTarget] = useState<{
    seat: RoomSeatIndex;
    name: string;
    rect: DOMRect;
  } | null>(null);
  const [presenceNowMs, setPresenceNowMs] = useState<number>(() => Date.now());
  const [isStarting, setIsStarting] = useState<boolean>(false);
  const startLockTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (startLockTimerRef.current !== null) {
        window.clearTimeout(startLockTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setScoreboardStore(loadScoreboardStore());
  }, [scoreboardOpen, roomPlayers.length]);

  useEffect(() => {
    if (!isAIMode && selectedLobbyGame && selectedLobbyGame !== selectedGame) {
      setSelectedGame(selectedLobbyGame);
    }
  }, [isAIMode, selectedLobbyGame, selectedGame]);

  useEffect(() => {
    if (isAIMode) return;
    const id = window.setInterval(() => setPresenceNowMs(Date.now()), 4_000);
    return () => window.clearInterval(id);
  }, [isAIMode]);

  const canControlGame = isHost || isAIMode;
  const activePlayerCount = Math.max(1, roomPlayers.length);
  const canLaunchGame =
    canControlGame &&
    (isAIMode || activePlayerCount >= 2 || guestConnected || selectedGame === 'kitchen');
  const partnerDefaultToken: MonopolyTokenId = selectedToken === 'car' ? 'dog' : 'car';

  const slotBySeat = useMemo(() => {
    const map = new Map<RoomSeatIndex, RoomPlayerSlot>();
    for (const p of roomPlayers) {
      map.set(p.seat, p);
    }
    return map;
  }, [roomPlayers]);

  const effectiveLocalPlayerKey = useMemo(() => {
    if (localPlayerId && localPlayerId.trim()) return localPlayerId.trim();
    const localSlot = slotBySeat.get(localSeat);
    return localSlot ? getCanonicalPlayerKey(localSlot) : `seat_${localSeat}`;
  }, [localPlayerId, localSeat, slotBySeat]);

  const readiness = useMemo(
    () =>
      computeLobbyReadiness({
        players: roomPlayers,
        readyMap,
        presence: roomPresence,
        activeHostId: activeHostId || null,
        nowMs: presenceNowMs,
        isSoloOrAi: isAIMode,
      }),
    [roomPlayers, readyMap, roomPresence, activeHostId, presenceNowMs, isAIMode],
  );

  const poolAimAgreement = useMemo(
    () =>
      resolvePoolAimAgreement({
        players: roomPlayers,
        poolAimVotes,
        localPlayerId: effectiveLocalPlayerKey,
        localFallbackVote: poolGuideEnabled,
        isSoloOrAi: isAIMode,
      }),
    [roomPlayers, poolAimVotes, effectiveLocalPlayerKey, poolGuideEnabled, isAIMode],
  );

  const readyGateBlocked = readiness.requiresReadyGate && !readiness.allReady;
  const localIsReady = Boolean(
    readyMap?.[effectiveLocalPlayerKey] ?? readyMap?.[`seat_${localSeat}`],
  );

  const scoreboardRoster: ScoreboardRosterPlayer[] = useMemo(() => {
    const list: ScoreboardRosterPlayer[] = [];
    for (let s = 0; s < 4; s += 1) {
      const seat = s as RoomSeatIndex;
      const slot = slotBySeat.get(seat);
      if (slot) {
        list.push({
          id: `seat-${seat}`,
          seat,
          name: slot.name,
          coins: slot.coins ?? (seat === localSeat ? walletCoins : INITIAL_WALLET_COINS),
          isBot: slot.isAi,
        });
      } else if (isAIMode && s <= aiOpponentCount) {
        list.push({
          id: `seat-${seat}`,
          seat,
          name: getDefaultAiName(s - 1, lang),
          coins: INITIAL_WALLET_COINS,
          isBot: true,
        });
      }
    }
    return list;
  }, [slotBySeat, isAIMode, aiOpponentCount, lang, localSeat, walletCoins]);

  const overallRows = useMemo(
    () => buildLeaderboardRows(scoreboardStore, 'overall', scoreboardRoster),
    [scoreboardStore, scoreboardRoster],
  );

  const sessionScoresBySeat = useMemo(() => {
    const out: Record<number, number> = {};
    for (const slot of roomPlayers) {
      const key = getCanonicalPlayerKey(slot);
      const val = sessionScores?.[key] ?? sessionScores?.[`seat_${slot.seat}`] ?? slot.points ?? 0;
      out[slot.seat] = typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.trunc(val)) : 0;
    }
    return out;
  }, [roomPlayers, sessionScores]);

  const pointsBySeat = useMemo(() => {
    const map = new Map<number, number>();
    if (!isAIMode) {
      for (const slot of roomPlayers) {
        map.set(slot.seat, sessionScoresBySeat[slot.seat] ?? 0);
      }
      return map;
    }
    for (const row of overallRows) {
      map.set(row.seat, row.points);
    }
    return map;
  }, [isAIMode, roomPlayers, sessionScoresBySeat, overallRows]);

  const leaderSeat = useMemo<number | null>(() => {
    let bestSeat: number | null = null;
    let bestPoints = 0;
    for (const [seat, pts] of pointsBySeat.entries()) {
      if (pts > bestPoints) {
        bestPoints = pts;
        bestSeat = seat;
      }
    }
    return bestSeat;
  }, [pointsBySeat]);

  const handleCopyCode = async () => {
    if (!roomCode || isAIMode) return;
    const ok = await copyTextToClipboard(roomCode);
    if (ok) {
      soundFx.click();
      setCopiedCode(true);
      onNotify?.(t.toastCodeCopied, 'success');
      window.setTimeout(() => setCopiedCode(false), 1800);
    }
  };

  const handleShareInviteLink = async () => {
    if (!roomCode || isAIMode) return;
    const inviteUrl = buildRoomShareUrl(roomCode);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'TitritGames',
          text: `${t.shareInviteText} #${roomCode}`,
          url: inviteUrl,
        });
        onNotify?.(t.toastInviteShared, 'success');
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }
    const ok = await copyTextToClipboard(inviteUrl);
    if (ok) {
      soundFx.click();
      setCopiedLink(true);
      onNotify?.(t.toastLinkCopied, 'success');
      window.setTimeout(() => setCopiedLink(false), 1800);
    }
  };

  const ensureStakeAffordableBeforeLaunch = (): boolean => {
    if (selectedStake > 0 && !canAffordStake(walletCoins, selectedStake)) {
      onNotify?.(t.casinoInsufficientShort, 'accent');
      return false;
    }
    return true;
  };

  const handleStartSelectedGame = () => {
    if (!canLaunchGame || isStarting || readyGateBlocked) return;
    if (selectedGame === 'onebody') {
      soundFx.click();
      setOneBodyPreMatchOpen(true);
      return;
    }
    if (selectedGame === 'kitchen') {
      soundFx.click();
      setKitchenPreMatchOpen(true);
      return;
    }
    if (!ensureStakeAffordableBeforeLaunch()) return;
    setIsStarting(true);
    if (startLockTimerRef.current !== null) {
      window.clearTimeout(startLockTimerRef.current);
    }
    startLockTimerRef.current = window.setTimeout(() => {
      startLockTimerRef.current = null;
      setIsStarting(false);
    }, 2400);
    soundFx.click();
    if (selectedGame === 'hez2') {
      onStartHez2();
    } else if (selectedGame === 'pool') {
      onStartPool({
        guideEnabled: poolAimAgreement.agreed,
        enableAimGuide: poolAimAgreement.agreed,
        tableSkin: initialGear.poolCueSkin,
        shotClockEnabled: poolShotClockEnabled,
        callPocketEnabled: poolCallPocketEnabled,
      });
    } else if (selectedGame === 'parcheesi') {
      onStartParcheesi();
    } else if (selectedGame === 'monopoly') {
      onStartMonopoly(selectedToken, partnerDefaultToken);
    } else if (selectedGame === 'mirage') {
      onStartMirage();
    } else if (selectedGame === 'impostor') {
      onStartImpostor();
    }
  };

  const handleConfirmOneBodyLaunch = () => {
    if (!canLaunchGame || isStarting || readyGateBlocked) return;
    setOneBodyPreMatchOpen(false);
    setIsStarting(true);
    if (startLockTimerRef.current !== null) {
      window.clearTimeout(startLockTimerRef.current);
    }
    startLockTimerRef.current = window.setTimeout(() => {
      startLockTimerRef.current = null;
      setIsStarting(false);
    }, 2400);
    soundFx.click();
    onStartOneBody(oneBodyMapChoice);
  };

  const handleConfirmKitchenLaunch = () => {
    if (!canLaunchGame || isStarting || readyGateBlocked) return;
    setKitchenPreMatchOpen(false);
    setIsStarting(true);
    if (startLockTimerRef.current !== null) {
      window.clearTimeout(startLockTimerRef.current);
    }
    startLockTimerRef.current = window.setTimeout(() => {
      startLockTimerRef.current = null;
      setIsStarting(false);
    }, 2400);
    soundFx.click();
    onStartKitchen(kitchenMapChoice);
  };

  const gameBanners: readonly {
    key: LobbyGameKey;
    title: string;
    genreTag: string;
    playersBadge: string;
    layoutClass: string;
  }[] = [
    {
      key: 'hez2',
      title: t.lobbyGameShortHez2,
      genreTag: t.bannerTagHez2,
      playersBadge: t.lobbyPlayersRange2to4,
      layoutClass: 'aspect-[16/11]',
    },
    {
      key: 'pool',
      title: t.lobbyGameShortPool,
      genreTag: t.bannerTagPool,
      playersBadge: t.lobbyPlayersRange1v1,
      layoutClass: 'aspect-[16/11]',
    },
    {
      key: 'parcheesi',
      title: t.lobbyGameShortParcheesi,
      genreTag: t.bannerTagParcheesi,
      playersBadge: t.lobbyPlayersRange2to4,
      layoutClass: 'aspect-[16/11]',
    },
    {
      key: 'monopoly',
      title: t.lobbyGameShortMonopoly,
      genreTag: t.bannerTagMonopoly,
      playersBadge: t.lobbyPlayersRange2to4,
      layoutClass: 'aspect-[16/11]',
    },
    {
      key: 'mirage',
      title: t.lobbyGameShortMirage,
      genreTag: t.bannerTagMirage,
      playersBadge: t.lobbyPlayersRange2to4,
      layoutClass: 'aspect-[16/11]',
    },
    {
      key: 'impostor',
      title: t.lobbyGameShortImpostor,
      genreTag: t.bannerTagImpostor,
      playersBadge: t.lobbyPlayersRange3to4Voice,
      layoutClass: 'aspect-[16/11]',
    },
    {
      key: 'onebody',
      title: t.lobbyGameShortOneBody,
      genreTag: t.bannerTagOneBody,
      playersBadge: t.lobbyPlayersRange2to3Coop,
      layoutClass: 'aspect-[16/11]',
    },
    {
      key: 'kitchen',
      title: t.lobbyGameShortKitchen,
      genreTag: t.bannerTagKitchen,
      playersBadge: t.lobbyPlayersRange1to4,
      layoutClass: 'aspect-[16/11]',
    },
  ];

  const selectedIsCoop = isCoopGame(selectedGame);
  const effectivePotPlayers = isAIMode
    ? Math.max(2, Math.min(4, 1 + aiOpponentCount))
    : Math.max(2, Math.min(4, activePlayerCount));
  const projectedPot = selectedIsCoop ? 0 : selectedStake * effectivePotPlayers;
  const filledSeatCount = isAIMode ? 1 + aiOpponentCount : activePlayerCount;
  const showRefillHint = !selectedIsCoop && canClaimFreeRefill(walletCoins);

  const renderSeatCard = (seat: RoomSeatIndex, compactMobile: boolean) => {
    const slot = slotBySeat.get(seat);
    const isVirtualBot = !slot && isAIMode && seat <= aiOpponentCount;
    const activeDisplay = slot || isVirtualBot;
    const displayName = slot
      ? slot.name
      : isVirtualBot
        ? getDefaultAiName(seat - 1, lang)
        : t.waitingEllipsis;

    const isLocal = seat === localSeat;
    const isBot = Boolean(slot?.isAi || isVirtualBot);
    const isSpeakingNow = isLocal
      ? localSpeaking
      : !isBot && Boolean(remoteSpeakingBySeat[seat] ?? (seat === 1 ? remoteSpeaking : false));
    const slotKey = slot ? getCanonicalPlayerKey(slot) : `seat_${seat}`;
    const slotOnline =
      isAIMode || isBot || !slot || isPlayerOnline(slot, roomPresence, presenceNowMs);
    const slotIsActingHost =
      !isAIMode &&
      !isBot &&
      Boolean(slot && (activeHostId ? slotKey === activeHostId : slot.isHost));
    const slotIsReady =
      !isAIMode && !isBot && Boolean(slot && readiness.readyByPlayerId[slotKey]);
    const slotMicMuted =
      !isAIMode && !isBot && Boolean(isLocal ? micMuted : slot?.micMuted);

    const seatCoins = slot?.coins ?? (isLocal ? walletCoins : INITIAL_WALLET_COINS);
    const seatPoints = pointsBySeat.get(seat) ?? 0;
    const isCrownHolder =
      (leaderSeat !== null && leaderSeat === seat) ||
      (leaderSeat === null && (slotIsActingHost || (seat === 0 && Boolean(activeDisplay))));
    const canThrow = Boolean(slot && !isLocal && !isBot);

    if (!activeDisplay) {
      return (
        <div
          key={`${compactMobile ? 'm' : 'd'}-empty-${seat}`}
          data-testid={`room-seat-empty-${seat}`}
          className={`rounded-2xl border border-dashed border-[#DFD2BA] bg-[#FAF7F2]/80 flex items-center gap-2.5 ${
            compactMobile ? 'px-2.5 py-2 min-h-[54px]' : 'px-3 py-2.5 min-h-[58px]'
          }`}
        >
          <span
            className={`${
              compactMobile ? 'w-8 h-8' : 'w-9 h-9'
            } rounded-full bg-white/85 border border-[#E6DAC6] text-[#9CA3AF] flex items-center justify-center shrink-0`}
          >
            <UserPlus className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#6B7280] truncate">{t.waitingEllipsis}</p>
          </div>
        </div>
      );
    }

    const inner = (
      <div className={`flex items-center gap-2.5 min-w-0 w-full ${!slotOnline ? 'opacity-65' : ''}`}>
        <div className="relative shrink-0">
          <div
            style={{
              backgroundColor: ROOM_SEAT_HEX[ROOM_SEAT_COLOR_ORDER[seat]]?.dot ?? '#143D3B',
            }}
            className={`${
              compactMobile ? 'w-8 h-8 text-[11px]' : 'w-9 h-9 text-xs'
            } rounded-full text-white font-black flex items-center justify-center border-2 border-white shadow-2xs transition-all ${
              isSpeakingNow ? 'ring-2 ring-[#22C55E] ring-offset-1' : ''
            }`}
          >
            {isBot ? <Bot className="w-4 h-4" /> : <span>{displayName.slice(0, 2).toUpperCase()}</span>}
          </div>
          {isCrownHolder && (
            <span
              aria-hidden="true"
              className="absolute -top-1.5 -right-1 w-4 h-4 rounded-full bg-[#FEF3C6] border border-[#E5B53B] text-[#9A6A09] flex items-center justify-center shadow-2xs"
            >
              <Crown className="w-2.5 h-2.5" />
            </span>
          )}
          {!isAIMode && !isBot && slotOnline && readiness.requiresReadyGate && (
            <span
              data-testid={`room-seat-ready-dot-${seat}`}
              aria-label={slotIsReady ? t.readyActiveBtn : t.readyWaitingBtn}
              className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border border-white flex items-center justify-center shadow-2xs ${
                slotIsReady
                  ? 'bg-[#16A34A] text-white'
                  : 'bg-[#F59E0B] text-white'
              }`}
            >
              {slotIsReady ? (
                <Check className="w-2.5 h-2.5 stroke-[3]" />
              ) : (
                <Clock className="w-2.5 h-2.5 stroke-[2.6]" />
              )}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 min-w-0">
            <span className="text-xs sm:text-[13px] font-extrabold text-[#1F242D] truncate">
              {displayName}
            </span>
            {isLocal && (
              <span className="text-[10px] font-bold text-[#143D3B]/70 shrink-0">{t.youTag}</span>
            )}
            {slotMicMuted && (
              <span
                aria-hidden="true"
                className="inline-flex items-center justify-center text-[#9CA3AF] shrink-0"
              >
                <MicOff className="w-3 h-3" />
              </span>
            )}
          </div>

          <div className="mt-0.5 flex items-center gap-1 text-[10px] sm:text-[10.5px] font-bold tabular-nums whitespace-nowrap overflow-hidden">
            <span data-testid={`room-seat-points-${seat}`} className="text-[#143D3B] shrink-0">
              {seatPoints} {t.scoreboardPointsUnit}
            </span>
            <span className="text-[#C8B9A2] shrink-0">·</span>
            <span dir="ltr" className="inline-flex items-center gap-0.5 text-[#8A5C06] shrink-0">
              <GoldCoinSvg size={11} />
              {seatCoins.toLocaleString('en-US')}
            </span>
          </div>

          {!slotOnline && (
            <span
              data-testid={`room-seat-offline-${seat}`}
              className="mt-0.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#F3F4F6] border border-[#D1D5DB] text-[9.5px] font-extrabold text-[#4B5563]"
            >
              <WifiOff className="w-2.5 h-2.5 shrink-0" />
              <span>{t.offlineBadge}</span>
            </span>
          )}
        </div>
      </div>
    );

    if (canThrow) {
      return (
        <button
          key={`${compactMobile ? 'm' : 'd'}-seat-${seat}`}
          type="button"
          data-testid={`room-seat-card-${seat}`}
          data-reaction-target={`seat-${seat}`}
          aria-label={`${t.reactionTapToThrowAria} ${displayName}`}
          onClick={(e) =>
            setThrowTarget({
              seat,
              name: displayName,
              rect: e.currentTarget.getBoundingClientRect(),
            })
          }
          className={`w-full rounded-2xl border text-start transition-all cursor-pointer ${
            SEAT_INTERACTIVE_BG[seat]
          } ${compactMobile ? 'px-2.5 py-2 min-h-[54px]' : 'px-3 py-2.5 min-h-[58px]'} flex items-center`}
        >
          {inner}
        </button>
      );
    }

    return (
      <div
        key={`${compactMobile ? 'm' : 'd'}-seat-${seat}`}
        data-testid={`room-seat-card-${seat}`}
        data-reaction-target={`seat-${seat}`}
        className={`w-full rounded-2xl bg-[#FFFDF9] border border-[#EAE1D3] ${
          compactMobile ? 'px-2.5 py-2 min-h-[54px]' : 'px-3 py-2.5 min-h-[58px]'
        } flex items-center`}
      >
        {inner}
      </div>
    );
  };

  const renderReadyStatusPill = (mobileCompact: boolean) => {
    if (!readiness.requiresReadyGate) return null;
    const text = readiness.allReady
      ? t.readyAllReadyBadge
          .replace('{ready}', String(readiness.readyCount))
          .replace('{total}', String(readiness.totalOnlineHumans))
      : t.readyProgressBanner
          .replace('{ready}', String(readiness.readyCount))
          .replace('{total}', String(readiness.totalOnlineHumans));

    return (
      <div
        role="status"
        data-testid={mobileCompact ? 'lobby-ready-counter-mobile' : 'lobby-ready-counter'}
        className={`w-full rounded-xl px-2.5 py-1.5 text-center font-extrabold leading-tight border ${
          mobileCompact ? 'text-[10.5px]' : 'text-[11px]'
        } ${
          readiness.allReady
            ? 'bg-[#14532D]/45 border-[#4ADE80]/55 text-[#BBF7D0]'
            : 'bg-[#78350F]/45 border-[#FBBF24]/55 text-[#FDE68A]'
        }`}
      >
        {text}
      </div>
    );
  };

  const renderStartCta = (mobileCompact: boolean) => {
    if (canControlGame) {
      const startDisabled = !canLaunchGame || isStarting || readyGateBlocked;
      return (
        <div className="w-full space-y-1.5">
          {renderReadyStatusPill(mobileCompact)}
          <button
            type="button"
            data-testid={mobileCompact ? 'lobby-start-game-btn-mobile' : 'lobby-start-game-btn'}
            disabled={startDisabled}
            onClick={handleStartSelectedGame}
            className={`w-full ${
              mobileCompact ? 'h-[48px] rounded-[16px] text-sm' : 'h-[54px] rounded-[18px] text-[15px]'
            } px-4 font-black tracking-tight inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap ${
              !startDisabled
                ? 'btn-shine tactile-btn-coral cursor-pointer shadow-[0_10px_24px_rgba(255,94,77,0.36)]'
                : 'bg-white/15 text-[#DCEBE8]/75 border border-white/15 cursor-not-allowed'
            }`}
          >
            {isStarting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>{t.lobbyStartGameBtn}</span>
              </>
            ) : readyGateBlocked ? (
              <>
                <Clock className="w-4 h-4 shrink-0" />
                <span>{t.lobbyStartGameBtn}</span>
              </>
            ) : canLaunchGame ? (
              <>
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>{t.lobbyStartGameBtn}</span>
              </>
            ) : (
              <>
                <Clock className="w-4 h-4 shrink-0" />
                <span>{t.roomMenuPlayWaitingBtn}</span>
              </>
            )}
          </button>
        </div>
      );
    }

    return (
      <div className="w-full space-y-1.5">
        {renderReadyStatusPill(mobileCompact)}
        <button
          type="button"
          data-testid={mobileCompact ? 'lobby-ready-toggle-mobile' : 'lobby-ready-toggle'}
          aria-pressed={localIsReady}
          onClick={() => {
            soundFx.click();
            onToggleLocalReady?.();
          }}
          className={`w-full ${
            mobileCompact ? 'h-[48px] rounded-[16px] text-sm' : 'h-[54px] rounded-[18px] text-[15px]'
          } px-4 font-black tracking-tight inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap border-2 ${
            localIsReady
              ? 'bg-gradient-to-b from-[#22C55E] to-[#15803D] border-[#86EFAC] text-white shadow-[0_10px_22px_rgba(22,163,74,0.38)]'
              : 'bg-gradient-to-b from-[#F59E0B] to-[#D97706] border-[#FDE68A] text-[#1F1503] shadow-[0_10px_22px_rgba(245,158,11,0.34)] hover:brightness-105'
          }`}
        >
          {localIsReady ? (
            <>
              <Check className="w-4 h-4 stroke-[3] shrink-0" />
              <span>{t.readyActiveBtn}</span>
            </>
          ) : (
            <>
              <Clock className="w-4 h-4 shrink-0" />
              <span>{t.readyWaitingBtn}</span>
            </>
          )}
        </button>
      </div>
    );
  };

  return (
    <div
      data-testid="room-menu-view"
      className="relative flex-1 min-h-0 flex flex-col overflow-x-hidden bg-[#FAF7F2] text-[#143D3B]"
    >
      {/* Subtle Riad Royal Warm Porcelain Ambiance */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden -z-0"
        style={{
          backgroundImage:
            'radial-gradient(680px 360px at 8% 0%, rgba(229, 181, 59, 0.14), transparent 68%), radial-gradient(620px 380px at 92% 4%, rgba(20, 61, 59, 0.08), transparent 68%)',
        }}
      />

      {/* 1. NATIVE APP STICKY TOP BAR — 2 ULTRA-CLEAN ROWS ON MOBILE (<640px), 1 AIRY ROW ON TABLET/PC (>=640px) */}
      <header
        data-testid="room-lobby-header"
        className="sticky top-0 z-30 shrink-0 w-full bg-[#F7F1E5]/92 backdrop-blur-md border-b border-[#DFD2B8]/80 shadow-[0_2px_12px_rgba(18,52,40,0.06)] pt-[max(0.5rem,env(safe-area-inset-top))] sm:pt-[env(safe-area-inset-top,0px)]"
      >
        {/* === A. MOBILE (<640px): 2 CLEAN ROWS, ZERO HIDDEN BUTTONS, ZERO OVERFLOW ON 360px === */}
        <div className="sm:hidden w-full">
          {/* Row 1 — Primary App Bar (h-12, all controls uniformly 36px / h-9) */}
          <div className="h-12 px-3 flex items-center justify-between gap-2">
            {/* Left: Back/Leave + Compact Logo + Profile Avatar */}
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                data-testid="room-lobby-leave-btn"
                onClick={onRequestLeaveRoom}
                title={t.leaveRoom}
                aria-label={t.leaveRoom}
                className="w-9 h-9 rounded-full bg-white/95 hover:bg-[#FFF0EE] border border-[#DFD2B8] hover:border-[#FCA5A5] text-[#143D3B] hover:text-[#DC2626] shadow-[0_1px_4px_rgba(18,52,40,0.06)] inline-flex items-center justify-center active:scale-95 transition-all cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
              </button>

              <div className="w-8 h-8 shrink-0 flex items-center justify-center [&>div]:scale-[0.86]">
                <TitritLogo size="sm" animated={false} iconOnlyBelowSm />
              </div>

              <AccountHeaderPill
                playerName={roomPlayers.find((p) => p.seat === localSeat)?.name || 'J1'}
                variant="avatarOnly"
                testId="room-lobby-account-pill"
              />
            </div>

            {/* Right: Gold Coins Pill + Mic + Sound/SFX */}
            <div className="flex items-center gap-1.5 shrink-0">
              <WalletBadge
                coins={walletCoins}
                onClaimRefill={onClaimFreeRefill}
                compact
                hideRefill
                pillClassName="h-9 px-2.5 text-xs"
                testIdPrefix="room-menu-wallet"
              />
              <MicControlButton testId="room-menu-mic-toggle" size="nav" />
              <AudioSettingsPopover triggerTestId="room-lobby-audio-btn" size="nav" />
            </div>
          </div>

          {/* Row 2 — Integrated Room Utility Bar (h-10, all controls uniformly 32px / h-8) */}
          <div className="h-10 px-3 pb-1.5 flex items-center justify-between gap-2 border-t border-[#E6DAC2]/50">
            {/* Left: Interactive Room Code Badge (Copy + Instant Copié ✓) & Invite Share */}
            <div className="flex items-center gap-1.5 min-w-0">
              {!isAIMode ? (
                <>
                  <button
                    type="button"
                    data-testid="room-menu-copy-code"
                    onClick={() => void handleCopyCode()}
                    title={copiedCode ? t.codeCopiedBtn : t.copyCodeTitle}
                    aria-label={copiedCode ? t.codeCopiedBtn : t.copyCodeTitle}
                    className={`h-8 px-2.5 rounded-full border shadow-[0_1px_4px_rgba(18,52,40,0.06)] inline-flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      copiedCode
                        ? 'bg-[#ECFDF5] border-[#86EFAC] text-[#15803D]'
                        : 'bg-white/95 hover:bg-white border-[#DFD2B8] text-[#143D3B]'
                    }`}
                  >
                    <span
                      dir="ltr"
                      data-testid="room-menu-code"
                      className="text-xs font-black tracking-[0.1em] font-mono"
                    >
                      {roomCode}
                    </span>
                    {copiedCode ? (
                      <>
                        <span className="text-[11px] font-extrabold">{t.codeCopiedBtn}</span>
                        <Check className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                      </>
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-[#FF5E4D] shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="room-menu-share-invite"
                    onClick={() => void handleShareInviteLink()}
                    title={copiedLink ? t.linkCopiedBtn : t.shareInviteBtn}
                    aria-label={copiedLink ? t.linkCopiedBtn : t.shareInviteBtn}
                    className="w-8 h-8 rounded-full bg-[#143D3B] hover:bg-[#1C5451] text-[#FFE082] border border-[#143D3B] shadow-[0_1px_4px_rgba(18,52,40,0.12)] inline-flex items-center justify-center active:scale-95 transition-all cursor-pointer shrink-0"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                  </button>
                </>
              ) : (
                <div
                  data-testid="room-lobby-solo-badge"
                  className="h-8 px-2.5 rounded-full bg-white/95 border border-[#DFD2B8] shadow-[0_1px_4px_rgba(18,52,40,0.06)] inline-flex items-center gap-1.5 text-xs font-extrabold text-[#143D3B] whitespace-nowrap shrink-0"
                >
                  <Bot className="w-3.5 h-3.5 text-[#FF5E4D] shrink-0" />
                  <span>{t.lobbySoloBadge}</span>
                </div>
              )}
            </div>

            {/* Right: Trophy / Ranking + Language Selector (FR ▾) */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="room-lobby-ranking-btn"
                onClick={() => {
                  soundFx.click();
                  setScoreboardOpen(true);
                }}
                title={t.rankingBtnLabel}
                aria-label={t.rankingBtnLabel}
                className="h-8 px-2.5 rounded-full bg-gradient-to-b from-[#FFFDF4] to-[#FEF2CC] border border-[#DFB545] text-[#5B3B05] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-[0_1px_4px_rgba(18,52,40,0.06)] hover:brightness-[0.98] active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <Trophy className="w-3.5 h-3.5 text-[#B98512] shrink-0" />
              </button>

              <LanguageSwitcher dropdownOnly triggerClassName="h-8 px-2.5" />
            </div>
          </div>
        </div>

        {/* === B. TABLET / PC (>=640px): SINGLE AIRY HORIZONTAL BAR === */}
        <div className="hidden sm:flex max-w-5xl mx-auto px-4 h-14 items-center justify-between gap-3">
          {/* Left: Leave + Logo + Room Code (Copy + Share) */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              data-testid="room-lobby-leave-btn-desktop"
              onClick={onRequestLeaveRoom}
              title={t.leaveRoom}
              aria-label={t.leaveRoom}
              className="w-9 h-9 rounded-full bg-white/95 hover:bg-[#FFF0EE] border border-[#DFD2B8] hover:border-[#FCA5A5] text-[#143D3B] hover:text-[#DC2626] shadow-[0_1px_4px_rgba(18,52,40,0.06)] inline-flex items-center justify-center active:scale-95 transition-all cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4 rtl:rotate-180" />
            </button>

            <div className="shrink-0 flex items-center [&_[role=img]]:hidden md:[&_[role=img]]:inline-flex">
              <TitritLogo size="sm" animated={false} />
            </div>

            {!isAIMode ? (
              <div className="h-9 pl-3 pr-1.5 rounded-full bg-white/95 border border-[#DFD2B8] shadow-[0_1px_4px_rgba(18,52,40,0.06)] inline-flex items-center gap-1.5 shrink-0">
                <span
                  dir="ltr"
                  data-testid="room-menu-code-desktop"
                  className="text-xs font-black tracking-[0.1em] text-[#143D3B] font-mono select-all"
                >
                  {roomCode}
                </span>

                <button
                  type="button"
                  data-testid="room-menu-copy-code-desktop"
                  onClick={() => void handleCopyCode()}
                  title={copiedCode ? t.codeCopiedBtn : t.copyCodeTitle}
                  aria-label={copiedCode ? t.codeCopiedBtn : t.copyCodeTitle}
                  className={`h-7 px-2 rounded-full border inline-flex items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer whitespace-nowrap ${
                    copiedCode
                      ? 'bg-[#ECFDF5] border-[#86EFAC] text-[#15803D]'
                      : 'bg-[#FAF6EE] hover:bg-[#FFF0EC] border-[#DFD2B8] text-[#143D3B]'
                  }`}
                >
                  {copiedCode ? (
                    <Check className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#FF5E4D] shrink-0" />
                  )}
                  <span className="hidden lg:inline text-[11px] font-extrabold">
                    {copiedCode ? t.codeCopiedBtn : t.copyShort}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="room-menu-share-invite-desktop"
                  onClick={() => void handleShareInviteLink()}
                  title={copiedLink ? t.linkCopiedBtn : t.shareInviteBtn}
                  aria-label={copiedLink ? t.linkCopiedBtn : t.shareInviteBtn}
                  className="w-7 h-7 rounded-full bg-[#143D3B] hover:bg-[#1C5451] text-[#FFE082] inline-flex items-center justify-center active:scale-95 transition-all cursor-pointer shrink-0"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                </button>
              </div>
            ) : (
              <div
                data-testid="room-lobby-solo-badge-desktop"
                className="h-9 px-3 rounded-full bg-white/95 border border-[#DFD2B8] shadow-[0_1px_4px_rgba(18,52,40,0.06)] inline-flex items-center gap-1.5 text-xs font-extrabold text-[#143D3B] whitespace-nowrap shrink-0"
              >
                <Bot className="w-3.5 h-3.5 text-[#FF5E4D] shrink-0" />
                <span>{t.lobbySoloBadge}</span>
              </div>
            )}
          </div>

          {/* Right: Coins + Trophy + Profile + Language (FR ▾) + Mic + Sound */}
          <div className="flex items-center gap-1.5 lg:gap-2 shrink-0">
            <WalletBadge
              coins={walletCoins}
              onClaimRefill={onClaimFreeRefill}
              compact
              hideRefill
              pillClassName="h-9 px-3 text-xs"
              testIdPrefix="room-menu-wallet-desktop"
            />

            <button
              type="button"
              data-testid="room-lobby-ranking-btn-desktop"
              onClick={() => {
                soundFx.click();
                setScoreboardOpen(true);
              }}
              title={t.rankingBtnLabel}
              aria-label={t.rankingBtnLabel}
              className="h-9 px-2.5 lg:px-3 rounded-full bg-gradient-to-b from-[#FFFDF4] to-[#FEF2CC] border border-[#DFB545] text-[#5B3B05] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-[0_1px_4px_rgba(18,52,40,0.06)] hover:brightness-[0.98] active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trophy className="w-3.5 h-3.5 text-[#B98512] shrink-0" />
              <span className="hidden lg:inline">{t.rankingBtnLabel}</span>
            </button>

            <AccountHeaderPill
              playerName={roomPlayers.find((p) => p.seat === localSeat)?.name || 'J1'}
              variant="navPill"
              hideLabelBelowSm
              testId="room-lobby-account-pill-desktop"
            />

            <LanguageSwitcher dropdownOnly triggerClassName="h-9 px-2.5" />

            <MicControlButton testId="room-menu-mic-toggle-desktop" size="nav" />
            <AudioSettingsPopover triggerTestId="room-lobby-audio-btn-desktop" size="nav" />
          </div>
        </div>
      </header>

      {/* SCROLLABLE ADAPTIVE PORTAL BODY (CLEAN HIDDEN SCROLLBAR, SMOOTH TOUCH & WHEEL SCROLL) */}
      <main className="relative z-10 flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden no-scrollbar">
        {/* Floating Quick Reactions Layer */}
        {floatingReactions.length > 0 && (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-x-0 bottom-36 lg:bottom-24 z-40 flex justify-center overflow-hidden"
          >
            <div className="relative w-72 h-40">
              {floatingReactions.map((r) => (
                <div
                  key={r.id}
                  style={{ left: `calc(50% + ${r.offsetX}px)` }}
                  className="absolute bottom-0 -translate-x-1/2 flex flex-col items-center animate-bounce"
                >
                  <span className="text-3xl sm:text-4xl drop-shadow-sm">{r.emoji}</span>
                  <span className="mt-0.5 px-2 py-0.5 rounded-full bg-white/95 border border-[#EAE4DC] text-[10px] font-bold text-[#1F242D] shadow-xs whitespace-nowrap">
                    {r.senderName}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="max-w-[1220px] mx-auto px-3 sm:px-6 pt-3.5 lg:py-5 pb-[166px] lg:pb-10">
          <div className="mb-3">
            <InstallAppBanner />
          </div>

          {/* 12-COLUMN DESKTOP DASHBOARD / SINGLE-COLUMN MOBILE APP FLOW */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
            {/* LEFT / MAIN COLUMN (`lg:col-span-8`) */}
            <div className="lg:col-span-8 space-y-3.5 lg:space-y-4 min-w-0">
              {/* MOBILE & TABLET COMPACT 4-SEAT PLAYERS STRIP (`< 1024px`) */}
              <section
                aria-label={t.roomMenuPlayersCountLabel}
                className="lg:hidden space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap px-0.5">
                  <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#143D30] whitespace-nowrap shrink-0">
                    <Users className="w-4 h-4 text-[#C8921E] shrink-0" />
                    <span>{t.roomMenuPlayersCountLabel}</span>
                    <span className="tabular-nums text-[#143D30]/80">{filledSeatCount}/4</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isAIMode && (
                      <VoiceStatusBadge
                        status={voiceStatus}
                        onRetry={onRetryVoiceCall}
                        nativeCompact
                      />
                    )}
                    <RewardSmartlinkButton
                      onClaimRefill={onClaimFreeRefill}
                      compact
                      shortMobileLabel
                      testId="mobile-lobby-wallet-refill-btn"
                    />
                  </div>
                </div>

                <div
                  data-testid="room-lobby-players-strip-mobile"
                  className="grid grid-cols-2 gap-2"
                >
                  {([0, 1, 2, 3] as RoomSeatIndex[]).map((seat) => renderSeatCard(seat, true))}
                </div>
              </section>

              {/* ADAPTIVE PRO-GAMER 6-GAME BANNER GRID */}
              <section aria-label={t.lobbyStartGameBtn} className="space-y-3">
                <div
                  data-testid="room-lobby-game-deck"
                  className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 lg:gap-3.5"
                >
                  {gameBanners.map((banner) => (
                    <GameBannerCard
                      key={banner.key}
                      gameKey={banner.key}
                      title={banner.title}
                      genreTag={banner.genreTag}
                      playersBadge={banner.playersBadge}
                      selectedLabel={t.selectedBadge}
                      selected={selectedGame === banner.key}
                      isRtl={lang === 'ar'}
                      onSelect={() => {
                        soundFx.click();
                        setSelectedGame(banner.key);
                        if (!isAIMode && canControlGame) {
                          onSelectLobbyGame?.(banner.key);
                        }
                      }}
                      className={banner.layoutClass}
                    />
                  ))}
                </div>

                {/* ESSENTIAL MATCH OPTIONS STRIP (NO DICE SKIN OR POOL CUE SKIN PICKERS) */}
                <div
                  data-testid="room-lobby-rules-strip"
                  className="rounded-2xl bg-white/95 border border-[#EAE1D3] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-[0_4px_14px_rgba(20,61,59,0.04)]"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    {isAIMode && (
                      <div className="inline-flex items-center gap-0.5 p-0.5 rounded-full bg-[#FAF6EE] border border-[#E6DAC6]">
                        <span className="px-2 text-[11px] font-extrabold text-[#5A6270] whitespace-nowrap">
                          {t.roomMenuAiOpponentsLabel}
                        </span>
                        {([1, 2, 3] as AiOpponentCount[]).map((count) => {
                          const active = aiOpponentCount === count;
                          const label =
                            count === 1 ? t.roomMenuAi1 : count === 2 ? t.roomMenuAi2 : t.roomMenuAi3;
                          return (
                            <button
                              key={count}
                              type="button"
                              data-testid={`lobby-ai-count-${count}`}
                              aria-pressed={active}
                              onClick={() => {
                                soundFx.click();
                                onSetAiOpponentCount(count);
                              }}
                              className={`px-2 py-1 rounded-full text-[11px] font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                                active
                                  ? 'bg-[#143D3B] text-[#FFFDF9]'
                                  : 'text-[#5A6270] hover:text-[#143D3B]'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {selectedGame === 'parcheesi' && (
                      <div className="inline-flex items-center gap-0.5 p-0.5 rounded-full bg-[#FAF6EE] border border-[#E6DAC6]">
                        <span className="px-2 text-[11px] font-extrabold text-[#5A6270] inline-flex items-center gap-1 whitespace-nowrap">
                          <Dices className="w-3.5 h-3.5 text-[#FF5E4D]" />
                          {t.roomMenuDiceLabel}
                        </span>
                        {([1, 2] as ParchisiDiceCount[]).map((cnt) => {
                          const active = diceCount === cnt;
                          return (
                            <button
                              key={cnt}
                              type="button"
                              disabled={!canControlGame}
                              data-testid={`lobby-parcheesi-dice-${cnt}`}
                              aria-pressed={active}
                              onClick={() => {
                                soundFx.click();
                                onSetDiceCount(cnt);
                              }}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold transition-all whitespace-nowrap ${
                                active
                                  ? 'bg-[#143D3B] text-[#FFFDF9]'
                                  : 'text-[#5A6270] hover:text-[#143D3B]'
                              } ${canControlGame ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'}`}
                            >
                              {cnt === 1 ? t.roomMenuDice1 : t.roomMenuDice2}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {selectedGame === 'monopoly' && (
                      <div className="inline-flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-extrabold text-[#5A6270]">
                          {t.roomMenuMonopolyTokenLabel}:
                        </span>
                        <div className="inline-flex items-center gap-1">
                          {MONOPOLY_TOKEN_ORDER.map((tok) => {
                            const active = selectedToken === tok;
                            return (
                              <button
                                key={tok}
                                type="button"
                                data-testid={`lobby-monopoly-token-${tok}`}
                                aria-label={getLocalizedTokenName(tok, lang)}
                                aria-pressed={active}
                                onClick={() => {
                                  soundFx.click();
                                  setSelectedToken(tok);
                                }}
                                className={`w-8 h-8 rounded-xl border flex items-center justify-center p-1 transition-all cursor-pointer ${
                                  active
                                    ? 'bg-[#FFFDF4] border-[#143D3B] ring-2 ring-[#E5B53B]/50'
                                    : 'bg-[#FAF7F2] border-[#E6DAC6] hover:border-[#143D3B]/45'
                                }`}
                              >
                                <MonopolyTokenSvg token={tok} accentColor="#143D3B" />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {selectedGame === 'pool' && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          data-testid="lobby-pool-guide-toggle"
                          aria-pressed={Boolean(
                            poolAimAgreement.votesByKey[effectiveLocalPlayerKey] ??
                              poolAimAgreement.agreed,
                          )}
                          onClick={() => {
                            soundFx.click();
                            if (onTogglePoolAimVote) {
                              onTogglePoolAimVote();
                            } else {
                              setPoolGuideEnabled((v) => !v);
                            }
                          }}
                          className={`px-2.5 py-1 rounded-full border text-[11px] font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                            poolAimAgreement.agreed
                              ? 'bg-[#143D3B] text-[#FFFDF9] border-[#143D3B]'
                              : poolAimAgreement.votesByKey[effectiveLocalPlayerKey]
                                ? 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]'
                                : 'bg-[#FAF6EE] text-[#5A6270] border-[#E6DAC6]'
                          }`}
                        >
                          <Target className="w-3 h-3 shrink-0" />
                          <span>{t.poolAimMutualLabel}</span>
                          {poolAimAgreement.isTwoPlayerOnline && (
                            <span
                              data-testid="lobby-pool-guide-agreement-pill"
                              className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-black tabular-nums ${
                                poolAimAgreement.agreed
                                  ? 'bg-[#22C55E] text-white'
                                  : 'bg-white/85 text-[#92400E]'
                              }`}
                            >
                              {poolAimAgreement.yesVotes}/{poolAimAgreement.requiredVotes}
                              {poolAimAgreement.agreed
                                ? ` · ${t.poolAimMutualOnHint}`
                                : ` · ${t.poolAimMutualOffHint}`}
                            </span>
                          )}
                        </button>

                        <button
                          type="button"
                          data-testid="lobby-pool-clock-toggle"
                          aria-pressed={poolShotClockEnabled}
                          onClick={() => {
                            soundFx.click();
                            setPoolShotClockEnabled((v) => !v);
                          }}
                          className={`px-2.5 py-1 rounded-full border text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                            poolShotClockEnabled
                              ? 'bg-[#143D3B] text-[#FFFDF9] border-[#143D3B]'
                              : 'bg-[#FAF6EE] text-[#5A6270] border-[#E6DAC6]'
                          }`}
                        >
                          <Timer className="w-3 h-3" />
                          <span>{t.poolShotClockLabel}</span>
                        </button>

                        <button
                          type="button"
                          data-testid="lobby-pool-call8-toggle"
                          aria-pressed={poolCallPocketEnabled}
                          onClick={() => {
                            soundFx.click();
                            setPoolCallPocketEnabled((v) => !v);
                          }}
                          className={`px-2.5 py-1 rounded-full border text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                            poolCallPocketEnabled
                              ? 'bg-[#143D3B] text-[#FFFDF9] border-[#143D3B]'
                              : 'bg-[#FAF6EE] text-[#5A6270] border-[#E6DAC6]'
                          }`}
                        >
                          <span>8● {t.poolCallPocketLabel}</span>
                        </button>
                      </div>
                    )}

                    {!isAIMode &&
                      (selectedGame === 'hez2' ||
                        selectedGame === 'mirage' ||
                        selectedGame === 'impostor' ||
                        selectedGame === 'onebody' ||
                        selectedGame === 'kitchen') && (
                        <span className="text-xs font-extrabold text-[#143D3B]">
                          {selectedGame === 'hez2'
                            ? t.lobbyGameShortHez2
                            : selectedGame === 'mirage'
                              ? t.lobbyGameShortMirage
                              : selectedGame === 'impostor'
                                ? t.lobbyGameShortImpostor
                                : selectedGame === 'onebody'
                                  ? t.lobbyGameShortOneBody
                                  : t.lobbyGameShortKitchen}
                          <span className="mx-1.5 text-[#C8B9A2]">·</span>
                          <span className="text-[#6B7280] font-bold">
                            {selectedGame === 'hez2'
                              ? t.bannerTagHez2
                              : selectedGame === 'mirage'
                                ? t.bannerTagMirage
                                : selectedGame === 'impostor'
                                  ? t.bannerTagImpostor
                                  : selectedGame === 'onebody'
                                    ? t.bannerTagOneBody
                                    : t.bannerTagKitchen}
                          </span>
                        </span>
                      )}
                  </div>

                  <button
                    type="button"
                    data-testid="lobby-selected-game-rules-btn"
                    onClick={() => {
                      soundFx.click();
                      setOpenRulesGame(selectedGame);
                    }}
                    className="h-8 px-3 rounded-full bg-[#FAF6EE] hover:bg-[#FFF0EC] border border-[#E6DAC6] text-[11px] font-extrabold text-[#143D3B] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#FF5E4D]" />
                    <span>{t.roomMenuMonopolyRulesLink}</span>
                  </button>
                </div>
              </section>

              {/* CLEAN RESPONSIVE ADSTERRA BANNER (STRICTLY 1 MOUNTED PER VIEWPORT) */}
              <div
                data-testid="lobby-footer-ad-slot"
                className="pt-1 w-full flex flex-col items-center justify-center"
              >
                {isDesktopLg ? (
                  <AdsterraIframeBanner variant="728x90" testId="lobby-ad-desktop" />
                ) : (
                  <AdsterraIframeBanner variant="320x50" testId="lobby-ad-mobile" />
                )}
              </div>
            </div>

            {/* RIGHT CONTROL SIDEBAR (`lg:col-span-4 lg:sticky lg:top-[76px]`, DESKTOP ONLY) */}
            <aside className="hidden lg:flex lg:col-span-4 lg:sticky lg:top-[76px] flex-col gap-4 min-w-0">
              {/* 1. ROOM ROSTER CARD */}
              <section
                aria-label={t.roomMenuPlayersCountLabel}
                data-testid="room-lobby-players-strip"
                className="bg-white/95 rounded-[24px] border border-[#EAE1D3] p-4 shadow-[0_8px_24px_rgba(20,61,59,0.05)] space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap pb-2 border-b border-[#F2EAE0]">
                  <div className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 font-bold text-[#143D30]">
                    <span className="w-7 h-7 rounded-xl bg-[#FAF5EB] border border-[#EAE1D3] text-[#143D30] flex items-center justify-center shrink-0">
                      <Users className="w-3.5 h-3.5 text-[#C8921E]" />
                    </span>
                    <span className="text-sm font-bold tracking-tight">
                      {t.roomMenuPlayersCountLabel}
                    </span>
                    <span className="text-xs font-bold text-[#143D30]/75 tabular-nums">
                      {filledSeatCount}/4
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isAIMode && (
                      <VoiceStatusBadge
                        status={voiceStatus}
                        onRetry={onRetryVoiceCall}
                        nativeCompact
                      />
                    )}
                    <RewardSmartlinkButton
                      onClaimRefill={onClaimFreeRefill}
                      compact
                      testId="wallet-refill-btn"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  {([0, 1, 2, 3] as RoomSeatIndex[]).map((seat) => renderSeatCard(seat, false))}
                </div>
              </section>

              {/* 2. VIP CASINO STAKES (COMPETITIVE ONLY) & LAUNCH DOCK */}
              <section
                data-testid="room-lobby-launch-dock"
                data-coop-no-bet={selectedIsCoop ? 'true' : 'false'}
                aria-label={selectedIsCoop ? t.coopFreeModeLabel : t.tableStakesLabel}
                className="rounded-[24px] bg-gradient-to-b from-[#1A524F] to-[#113635] border border-[#E5B53B]/45 p-4 shadow-[0_18px_38px_rgba(20,61,59,0.28)] text-[#FFFDF9] space-y-3.5"
              >
                {selectedIsCoop ? (
                  <>
                    <div
                      data-testid="coop-free-banner"
                      className="flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-7 h-7 rounded-full bg-gradient-to-br from-[#34D399] to-[#0F766E] text-white flex items-center justify-center shadow-xs shrink-0 text-sm">
                          🤝
                        </span>
                        <span className="text-sm font-black tracking-tight text-[#FFF8E6] truncate">
                          {t.coopFreeModeLabel}
                        </span>
                      </div>
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-white/12 border border-[#34D399]/50 text-[11px] font-extrabold text-[#A7F3D0] shrink-0">
                        {t.casinoStakeFreeLabel}
                      </span>
                    </div>

                    {selectedGame === 'kitchen' && (
                      <div
                        data-testid="lobby-kitchen-chef-selector"
                        className="rounded-2xl bg-white/8 border border-[#E5B53B]/30 p-2.5 space-y-1.5"
                      >
                        <p className="text-[11px] font-extrabold text-[#FFE596]">
                          {t.kitchenChefGenderTitle}
                        </p>
                        <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label={t.kitchenChefGenderTitle}>
                          {(
                            [
                              { id: 'boy' as const, emoji: '👨‍🍳', label: t.kitchenChefBoyLabel },
                              { id: 'girl' as const, emoji: '👩‍🍳', label: t.kitchenChefGirlLabel },
                            ] as const
                          ).map((opt) => {
                            const active = kitchenChefGender === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                role="radio"
                                aria-checked={active}
                                data-testid={`lobby-kitchen-chef-${opt.id}`}
                                onClick={() => {
                                  soundFx.click();
                                  onSelectKitchenChefGender(opt.id);
                                }}
                                className={`min-h-[38px] rounded-xl border px-2 py-1.5 flex items-center justify-center gap-1.5 text-xs font-black transition-all cursor-pointer ${
                                  active
                                    ? 'bg-white/20 border-[#E5B53B] text-[#FFFDF9] ring-1 ring-[#E5B53B]/60'
                                    : 'bg-white/6 border-white/15 text-[#DCEBE8] hover:bg-white/12'
                                }`}
                              >
                                <span aria-hidden="true">{opt.emoji}</span>
                                <span className="truncate">{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    {/* Header: Table Stakes + Glowing Gold Pot */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-7 h-7 rounded-full bg-gradient-to-br from-[#FCE588] to-[#D4A024] text-[#452C03] flex items-center justify-center shadow-xs shrink-0">
                          <Crown className="w-3.5 h-3.5" />
                        </span>
                        <span className="text-sm font-black tracking-tight text-[#FFF8E6] truncate">
                          {t.tableStakesLabel}
                        </span>
                      </div>

                      {selectedStake > 0 ? (
                        <div
                          data-testid="stake-projected-pot"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gradient-to-r from-[#2D240E]/90 to-[#3E2F10]/90 border border-[#E5B53B]/75 text-xs font-extrabold text-[#FFE699] shadow-[0_0_14px_rgba(229,181,59,0.24)] shrink-0"
                        >
                          <GoldCoinSvg size={14} />
                          <span>{t.lobbyPotShort}:</span>
                          <span dir="ltr" className="font-black text-white tabular-nums">
                            {projectedPot.toLocaleString('en-US')}
                          </span>
                        </div>
                      ) : (
                        <span
                          data-testid="stake-projected-pot"
                          className="inline-flex items-center px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-[#DCEBE8] shrink-0"
                        >
                          {t.casinoStakeFreeLabel}
                        </span>
                      )}
                    </div>

                    {!canControlGame && (
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#FFE596]">
                        <Lock className="w-3 h-3 shrink-0" />
                        <span>{t.casinoStakeHostOnly}</span>
                      </div>
                    )}

                    {/* 5 High-Res 3D Casino Chip Tiers */}
                    <div
                      role="radiogroup"
                      aria-label={t.tableStakesLabel}
                      className="grid grid-cols-5 gap-1.5"
                    >
                      {STAKE_TIERS.map((tier) => {
                        const active = selectedStake === tier;
                        const affordable = canAffordStake(walletCoins, tier);
                        const disabled = !canControlGame || !affordable;

                        return (
                          <button
                            key={tier}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            data-testid={`stake-tier-${tier}`}
                            disabled={disabled}
                            onClick={() => {
                              soundFx.click();
                              onSelectStake(tier);
                            }}
                            className={`rounded-2xl border px-1 py-2 flex flex-col items-center justify-center gap-1 transition-all ${
                              active
                                ? 'bg-white/20 border-[#E5B53B] ring-2 ring-[#E5B53B]/45 -translate-y-0.5 shadow-[0_8px_16px_rgba(229,181,59,0.22)]'
                                : affordable
                                  ? 'bg-white/7 border-white/14 hover:bg-white/14 hover:border-[#E5B53B]/55'
                                  : 'bg-white/4 border-white/8 opacity-40'
                            } ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                          >
                            <CasinoChipSvg
                              tier={tier}
                              size={34}
                              labelOverride={tier === 0 ? '0' : String(tier)}
                            />
                            <span className="text-[10px] font-extrabold text-[#FFFDF9] tabular-nums leading-none">
                              {tier === 0 ? t.casinoStakeFreeLabel : String(tier)}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {showRefillHint && (
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-white/8 border border-[#E5B53B]/35 px-2.5 py-1.5">
                        <p className="text-[11px] font-bold text-[#FFE596]">
                          {t.casinoInsufficientShort}
                        </p>
                        <RewardSmartlinkButton
                          onClaimRefill={onClaimFreeRefill}
                          compact
                          testId="desktop-low-balance-refill-btn"
                        />
                      </div>
                    )}
                  </>
                )}

                {/* Full-Width 54px Coral-Vermilion Start Game CTA */}
                {renderStartCta(false)}
              </section>
            </aside>
          </div>
        </div>
      </main>

      {/* MOBILE FIXED THUMB-ZONE LAUNCH DOCK (`< 1024px`) — Coin Stakes hidden for Co-op Games */}
      <div
        data-testid="room-lobby-mobile-dock"
        data-coop-no-bet={selectedIsCoop ? 'true' : 'false'}
        className="lg:hidden fixed bottom-0 inset-x-0 z-25 bg-[#123837]/96 backdrop-blur-lg border-t border-[#E5B53B]/45 px-3 pt-2 pb-[calc(10px+env(safe-area-inset-bottom))] shadow-[0_-10px_28px_rgba(12,38,37,0.36)] text-[#FFFDF9] space-y-2"
      >
        {selectedIsCoop ? (
          selectedGame === 'kitchen' ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-[#FFE596] truncate">
                {t.kitchenChefGenderTitle}
              </span>
              <div className="inline-flex items-center gap-1 shrink-0" role="radiogroup" aria-label={t.kitchenChefGenderTitle}>
                {(
                  [
                    { id: 'boy' as const, emoji: '👨‍🍳', label: t.kitchenChefBoyLabel },
                    { id: 'girl' as const, emoji: '👩‍🍳', label: t.kitchenChefGirlLabel },
                  ] as const
                ).map((opt) => {
                  const active = kitchenChefGender === opt.id;
                  return (
                    <button
                      key={`mobile-${opt.id}`}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      data-testid={`mobile-lobby-kitchen-chef-${opt.id}`}
                      onClick={() => {
                        soundFx.click();
                        onSelectKitchenChefGender(opt.id);
                      }}
                      className={`px-2.5 py-1 rounded-xl border text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition-all ${
                        active
                          ? 'bg-white/22 border-[#E5B53B] text-white'
                          : 'bg-white/8 border-white/15 text-[#DCEBE8]'
                      }`}
                    >
                      <span aria-hidden="true">{opt.emoji}</span>
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null
        ) : (
          /* Row 1: Compact 5 3D Casino Chips + Live Gold Pot Pill (Competitive Games ONLY) */
          <div className="flex items-center justify-between gap-2">
            <div
              role="radiogroup"
              aria-label={t.tableStakesLabel}
              className="flex-1 grid grid-cols-5 gap-1 min-w-0"
            >
              {STAKE_TIERS.map((tier) => {
                const active = selectedStake === tier;
                const affordable = canAffordStake(walletCoins, tier);
                const disabled = !canControlGame || !affordable;

                return (
                  <button
                    key={`mobile-${tier}`}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    data-testid={`mobile-stake-tier-${tier}`}
                    disabled={disabled}
                    onClick={() => {
                      soundFx.click();
                      onSelectStake(tier);
                    }}
                    className={`rounded-xl border py-1 px-0.5 flex flex-col items-center justify-center gap-0.5 transition-all ${
                      active
                        ? 'bg-white/22 border-[#E5B53B] ring-1 ring-[#E5B53B]/60'
                        : affordable
                          ? 'bg-white/8 border-white/12'
                          : 'bg-white/4 border-white/8 opacity-40'
                    } ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    <CasinoChipSvg
                      tier={tier}
                      size={26}
                      labelOverride={tier === 0 ? '0' : String(tier)}
                    />
                    <span className="text-[9px] font-extrabold text-[#FFFDF9] tabular-nums leading-none truncate max-w-full">
                      {tier === 0 ? t.casinoStakeFreeLabel : String(tier)}
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              data-testid="mobile-stake-projected-pot"
              className="shrink-0 inline-flex flex-col items-end justify-center px-2.5 py-1 rounded-xl bg-gradient-to-b from-[#2D240E]/90 to-[#3E2F10]/90 border border-[#E5B53B]/65"
            >
              <span className="text-[9px] font-extrabold text-[#FFE699] uppercase tracking-wider leading-none">
                {t.lobbyPotShort}
              </span>
              <span dir="ltr" className="mt-0.5 inline-flex items-center gap-1 text-xs font-black text-white tabular-nums leading-none">
                <GoldCoinSvg size={12} />
                {selectedStake > 0 ? projectedPot.toLocaleString('en-US') : '0'}
              </span>
            </div>
          </div>
        )}

        {/* Row 2: Full-Width 48px Thumb-Friendly Start Game Button */}
        {renderStartCta(true)}
      </div>

      {/* Throwable Reaction Popover */}
      {throwTarget && (
        <ThrowablePopover
          open
          targetName={throwTarget.name}
          anchorRect={throwTarget.rect}
          cooldownActive={reactionCooldownActive}
          onSelect={(item: ThrowableItemId) => {
            void onSendRoomReaction('throw', item, throwTarget.seat);
            setThrowTarget(null);
          }}
          onClose={() => setThrowTarget(null)}
        />
      )}

      {/* Fluid 60fps Ranking & Scoreboard Modal */}
      <ScoreboardModal
        open={scoreboardOpen}
        onClose={() => setScoreboardOpen(false)}
        store={scoreboardStore}
        roster={scoreboardRoster}
        sessionScoresBySeat={!isAIMode ? sessionScoresBySeat : undefined}
        canReset={canControlGame}
        onResetScores={() => {
          const cleared = resetScoreboardStore();
          setScoreboardStore(cleared);
          if (!isAIMode) {
            onResetSessionScores?.();
          }
        }}
      />

      {/* Per-Game Rules Modals */}
      <ParchisiRulesModal open={openRulesGame === 'parcheesi'} onClose={() => setOpenRulesGame(null)} />
      <MonopolyRulesModal open={openRulesGame === 'monopoly'} onClose={() => setOpenRulesGame(null)} />
      <MirageRulesModal open={openRulesGame === 'mirage'} onClose={() => setOpenRulesGame(null)} />
      <PoolRulesModal open={openRulesGame === 'pool'} onClose={() => setOpenRulesGame(null)} />
      <Hez2RulesModal open={openRulesGame === 'hez2'} onClose={() => setOpenRulesGame(null)} />
      <ImpostorRulesModal open={openRulesGame === 'impostor'} onClose={() => setOpenRulesGame(null)} />
      {openRulesGame === 'onebody' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
          onClick={() => setOpenRulesGame(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[#07101f] border border-cyan-400/40 p-5 text-white shadow-[0_20px_50px_rgba(0,0,0,0.6)] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-lg font-black text-cyan-200">{t.oneBodyRulesTitle}</h3>
              <p className="text-xs font-bold text-slate-300">{t.oneBodyRulesSubtitle}</p>
            </div>
            <div className="space-y-2.5 text-xs sm:text-sm text-slate-200">
              <div className="rounded-2xl bg-white/5 border border-cyan-400/25 p-3">
                <p className="font-extrabold text-cyan-300">{t.oneBodyRoleEyes}</p>
                <p className="mt-1 leading-relaxed text-slate-300">{t.oneBodyRuleEyesDesc}</p>
              </div>
              <div className="rounded-2xl bg-white/5 border border-cyan-400/25 p-3">
                <p className="font-extrabold text-cyan-300">{t.oneBodyRoleLegs}</p>
                <p className="mt-1 leading-relaxed text-slate-300">{t.oneBodyRuleLegsDesc}</p>
              </div>
              <div className="rounded-2xl bg-white/5 border border-cyan-400/25 p-3">
                <p className="font-extrabold text-amber-300">{t.oneBodyRoleHands}</p>
                <p className="mt-1 leading-relaxed text-slate-300">{t.oneBodyRuleHandsDesc}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpenRulesGame(null)}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 text-slate-950 text-sm font-black cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}
      {openRulesGame === 'kitchen' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setOpenRulesGame(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[#24160E] border border-[#D4A23C]/50 p-5 text-[#FAF3E6] shadow-[0_20px_50px_rgba(0,0,0,0.6)] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-lg font-black text-[#FCE588]">{t.kitchenRulesTitle}</h3>
              <p className="text-xs font-bold text-[#E2CCB0]">{t.kitchenRulesSubtitle}</p>
            </div>
            <div className="space-y-2.5 text-xs sm:text-sm text-[#F5EFE6]">
              <div className="rounded-2xl bg-[#321E14] border border-[#D4A23C]/30 p-3">
                <p className="leading-relaxed">{t.kitchenRulesDesc1}</p>
              </div>
              <div className="rounded-2xl bg-[#321E14] border border-[#D4A23C]/30 p-3">
                <p className="leading-relaxed">{t.kitchenRulesDesc2}</p>
              </div>
              <div className="rounded-2xl bg-[#321E14] border border-[#D4A23C]/30 p-3">
                <p className="leading-relaxed">{t.kitchenRulesDesc3}</p>
              </div>
            </div>
              <button
                type="button"
                onClick={() => setOpenRulesGame(null)}
                className="w-full py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] border border-[#D4A23C]/50 text-[#FFFDF9] text-sm font-black cursor-pointer"
              >
                {t.kitchenRecipesClose}
              </button>
          </div>
        </div>
      )}
      <PreMatchSetupOverlay
        open={oneBodyPreMatchOpen}
        mode="onebody"
        selectedMapChoice={oneBodyMapChoice}
        onSelectMapChoice={onSelectOneBodyMapChoice}
        isHostOrAi={isHost || isAIMode}
        onStartMatch={handleConfirmOneBodyLaunch}
        onBackToLobby={() => setOneBodyPreMatchOpen(false)}
      />
      <PreMatchSetupOverlay
        open={kitchenPreMatchOpen}
        mode="kitchen"
        selectedMapChoice={kitchenMapChoice}
        onSelectMapChoice={onSelectKitchenMapChoice}
        selectedChefGender={kitchenChefGender}
        onSelectChefGender={onSelectKitchenChefGender}
        isHostOrAi={isHost || isAIMode}
        onStartMatch={handleConfirmKitchenLaunch}
        onBackToLobby={() => setKitchenPreMatchOpen(false)}
      />
    </div>
  );
}
