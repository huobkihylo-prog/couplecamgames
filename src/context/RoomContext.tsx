import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ROOM_SEAT_COLOR_ORDER,
  type ActiveGame,
  type AiOpponentCount,
  type ConnectionMode,
  type ConnectionStatus,
  type DiceSkin,
  type FloatingQuickReaction,
  type KitchenChefGender,
  type MicAccessStatus,
  type ParchisiDiceCount,
  type ParchisiMode,
  type ParchisiState,
  type PeerMessage,
  type QuickReactionEmoji,
  type RoomChatMessage,
  type RoomPlayerSlot,
  type RoomReactionEvent,
  type RoomReactionKind,
  type RoomRole,
  type RoomSeatIndex,
  type VoiceConnectionStatus,
} from '../types/duoplay';
import { FirestoreRoomService } from '../services/firestoreRoomService';
import { useVoiceCall, type VoiceRemotePeer } from '../hooks/useVoiceCall';
import { getParchisiModeForPlayerCount, startParchisiMatch } from '../game/parchisiLogic';
import { createInitialMonopolyStateForPlayers } from '../game/monopolyLogic';
import {
  MONOPOLY_SEAT_IDS,
  MONOPOLY_TOKEN_ORDER,
  type MonopolyState,
  type MonopolyTokenId,
} from '../game/monopolyTypes';
import { createInitialMirageState } from '../game/mirageEngine';
import type { MirageState } from '../game/mirageTypes';
import { createInitialPoolState } from '../game/poolRules';
import type { PoolLaunchOptions, PoolState } from '../game/poolTypes';
import { createInitialHez2State } from '../game/hez2Rules';
import type { Hez2State } from '../game/hez2Types';
import { createInitialImpostorState } from '../game/impostorEngine';
import type { ImpostorState } from '../game/impostorTypes';
import {
  createInitialAgentLiveDoc,
  createInitialOneBodyState,
  getOneBodySeatKey,
  type OneBodyMultiplayerState,
} from '../games/onebody/oneBodySync';
import {
  isValidOneBodyMapId,
  type OneBodyMapChoice,
  type OneBodyMapId,
} from '../games/onebody/oneBodyMap';
import {
  getCompletedOneBodyMaps,
  resolveUnlockedOneBodyMapId,
} from '../games/onebody/oneBodyProgression';
import {
  getKitchenMap,
  type KitchenMapChoice,
  type KitchenMapId,
} from '../games/kitchen/kitchenMap';
import {
  getKitchenProgression,
  resolveUnlockedKitchenMapId,
} from '../games/kitchen/kitchenProgression';
import { KITCHEN_READY_COUNTDOWN_SEC } from '../games/kitchen/kitchenEngine';
import {
  createInitialKitchenChefDoc,
  createInitialKitchenWorldSyncDoc,
  createKitchenMatchId,
  getKitchenSeatKey,
} from '../games/kitchen/kitchenSyncLogic';
import { generateRoomCode, normalizeRoomCode, sanitizePlayerName } from '../utils/roomCode';
import {
  clearPersistedRoomSession,
  loadPersistedDiceSkin,
  loadPersistedPlayerName,
  loadPersistedRoomSession,
  resolvePlayerNameForSeat,
  savePersistedDiceSkin,
  savePersistedPlayerName,
  savePersistedRoomSession,
} from '../utils/roomSessionStorage';
import { useI18n } from '../i18n/LanguageContext';
import { getDefaultAiName, getSoloAiReplies } from '../i18n/i18n';
import {
  canSendReactionNow,
  createReactionEvent,
  isFreshReaction,
  REACTION_COOLDOWN_MS,
} from '../utils/reactionsLogic';
import { loadReactionSfxMuted, saveReactionSfxMuted } from '../utils/sfxEngine';
import {
  clampStakeToAffordable,
  computeKitchenCoopPayout,
  createActiveMatchStake,
  creditMatchPayoutForPlayer,
  creditSmartlinkReward,
  debitMatchEntryForPlayer,
  extractMatchOutcome,
  INITIAL_WALLET_COINS,
  isCoopGame,
  loadPersistedWallet,
  normalizeStakeTier,
  resolveRoomAffordableStake,
  savePersistedWallet,
  seatToPlayerId,
  settleActiveMatchStake,
  type ActiveMatchStake,
  type CasinoGameKey,
  type PersistedWalletState,
  type StakeTier,
} from '../game/coinsEngine';
import { REWARD_COIN_AMOUNT } from '../utils/adConfig';
import { casinoAudio } from '../utils/casinoAudio';
import { soundFx } from '../utils/soundFx';
import { hez2Audio } from '../utils/hez2Audio';
import { impostorAudio } from '../utils/impostorAudio';
import {
  audioManager,
  type AudioPreferences,
} from '../utils/audioManager';
import {
  getOrCreateStablePlayerId,
  PRESENCE_HEARTBEAT_INTERVAL_MS,
  saveTitritSessionPatch,
} from '../utils/sessionPersistence';
import { getMicAudioConstraints } from '../services/voiceCallLogic';
import type { CasinoAnimationEvent } from '../components/CasinoBettingUI';
import {
  loadGearPrefs,
  loadKitchenChefGender,
  saveGearPrefs,
  saveKitchenChefGender,
} from '../utils/gearPrefs';
import {
  CLOUD_PROFILE_SYNC_EVENT,
  type UserCloudProfile,
} from '../utils/userProfileSync';
import {
  loadScoreboardStore,
  recordMatchScoreboardResult,
  saveScoreboardStore,
} from '../game/scoreboard';
import {
  evaluateHostFailover,
  getCanonicalPlayerKey,
} from '../services/roomPlatformLogic';

export interface HostFailoverToastEvent {
  id: number;
  kind: 'promoted' | 'restored';
  hostName: string;
}

export interface MicDeviceOption {
  deviceId: string;
  label: string;
}

export interface RoomContextValue {
  // Core room state
  roomCode: string;
  role: RoomRole;
  localSeat: RoomSeatIndex;
  localPlayerId: string;
  originalHostId: string;
  activeHostId: string;
  activeHostSeat: RoomSeatIndex;
  roomPlayers: RoomPlayerSlot[];
  roomPresence: Record<string, number>;
  readyMap: Record<string, boolean>;
  selectedLobbyGame: Exclude<ActiveGame, null>;
  poolAimVotes: Record<string, boolean>;
  sessionScores: Record<string, number>;
  hostFailoverToast: HostFailoverToastEvent | null;
  aiOpponentCount: AiOpponentCount;
  setAiOpponentCount: (count: AiOpponentCount) => void;
  diceSkin: DiceSkin;
  setDiceSkin: (skin: DiceSkin) => void;
  kitchenChefGender: KitchenChefGender;
  setKitchenChefGender: (gender: KitchenChefGender) => void;
  connectionMode: ConnectionMode;
  connectionStatus: ConnectionStatus;
  statusMessage: string;
  inRoom: boolean;
  isConnected: boolean;
  isHost: boolean;
  isGuest: boolean;
  isAIMode: boolean;
  isRestoringSession: boolean;
  isOfflineReconnecting: boolean;

  // Players & Host-controlled game state
  playerName: string;
  setPlayerName: (name: string) => void;
  hostName: string;
  guestName: string;
  guestConnected: boolean;
  partnerName: string;
  activeGame: ActiveGame;
  diceCount: ParchisiDiceCount;
  gameMode: ParchisiMode;
  roomGameState: ParchisiState | null;
  roomMonopolyState: MonopolyState | null;
  roomMirageState: MirageState | null;
  roomPoolState: PoolState | null;
  roomHez2State: Hez2State | null;
  roomImpostorState: ImpostorState | null;
  roomOneBodyState: OneBodyMultiplayerState | null;
  roomMatchId: string | null;
  roomStartedAt: number | null;
  soloOneBodyMapId: OneBodyMapId;
  activeKitchenMapId: KitchenMapId;
  parcheesiWins: number;
  monopolyWins: number;
  mirageWins: number;
  poolWins: number;
  hez2Wins: number;
  impostorWins: number;
  recordParchisiVictory: () => void;
  recordMonopolyVictory: () => void;
  recordMirageVictory: () => void;
  recordPoolVictory: () => void;
  recordHez2Victory: () => void;
  recordImpostorVictory: () => void;

  // Audio-only voice state (ZERO video) & unified Riad Royal Audio Mixer
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  micMuted: boolean;
  micStatus: MicAccessStatus;
  micHint: string | null;
  voiceStatus: VoiceConnectionStatus;
  connectedPeerCount: number;
  totalPeerCount: number;
  retryVoiceCall: () => void;
  reconnectVoice: () => Promise<void>;
  refreshAudio: () => Promise<void>;
  audioAutoplayBlocked: boolean;
  unlockRemoteAudio: () => Promise<void>;
  hostHasAudio: boolean;
  guestHasAudio: boolean;
  hostMicMuted: boolean;
  guestMicMuted: boolean;
  localSpeaking: boolean;
  localAudioLevel: number;
  remoteSpeaking: boolean;
  remoteSpeakingBySeat: Record<number, boolean>;
  sfxVolume: number;
  sfxMuted: boolean;
  setSfxVolume: (volume: number) => void;
  setSfxMuted: (muted: boolean) => void;
  toggleSfxMuted: () => void;
  voiceVolume: number;
  voiceMuted: boolean;
  setVoiceVolume: (volume: number) => void;
  setVoiceMuted: (muted: boolean) => void;
  toggleVoiceMuted: () => void;
  selectedMicId: string;
  availableMics: MicDeviceOption[];
  selectMicDevice: (deviceId: string) => Promise<void>;
  refreshMicDevices: () => Promise<void>;

  // Live Chat & Quick Reactions (persistent across Room Menu <-> Games)
  chatMessages: RoomChatMessage[];
  unreadChatCount: number;
  chatOpen: boolean;
  setChatOpen: (open: boolean) => void;
  floatingReactions: FloatingQuickReaction[];
  sendChatMessage: (text: string) => Promise<void>;
  sendQuickReaction: (emoji: QuickReactionEmoji) => Promise<void>;
  latestReaction: RoomReactionEvent | null;
  reactionCooldownActive: boolean;
  reactionSfxMuted: boolean;
  toggleReactionSfxMuted: () => void;
  sendRoomReaction: (
    kind: RoomReactionKind,
    item: string,
    targetSeat?: RoomSeatIndex,
  ) => Promise<boolean>;

  // Room & Game actions
  createRoom: (name?: string) => Promise<string | null>;
  joinRoom: (code: string, name?: string) => Promise<boolean>;
  cancelRoom: () => void;
  leaveRoom: () => void;
  startSoloMode: (name?: string) => void;
  startParcheesi: () => Promise<void>;
  startMonopoly: (hostToken?: MonopolyTokenId, guestToken?: MonopolyTokenId) => Promise<void>;
  startMirage: () => Promise<void>;
  startPool: (options?: Partial<PoolLaunchOptions>) => Promise<void>;
  startHez2: (soloBotsOverride?: AiOpponentCount, stakeOverride?: StakeTier) => Promise<void>;
  startImpostor: () => Promise<void>;
  startOneBody: (
    mapChoice?: OneBodyMapChoice,
    options?: { bypassLockForTest?: boolean },
  ) => Promise<void>;
  startKitchen: (
    mapChoice?: KitchenMapChoice,
    options?: { bypassLockForTest?: boolean },
  ) => Promise<void>;
  returnToRoomMenu: () => Promise<void>;
  toggleLocalReady: () => Promise<void>;
  setSelectedLobbyGame: (game: Exclude<ActiveGame, null>) => Promise<void>;
  togglePoolAimVote: () => Promise<void>;
  resetRoomSessionScores: () => Promise<void>;
  setDiceCount: (count: ParchisiDiceCount) => void;
  setGameMode: (mode: ParchisiMode) => void;
  commitRoomGameState: (state: ParchisiState, scores?: Record<string, number>) => Promise<void>;
  commitMonopolyState: (state: MonopolyState, scores?: Record<string, number>) => Promise<void>;
  commitMirageState: (state: MirageState, scores?: Record<string, number>) => Promise<void>;
  transactMirageState: (
    expectedMatchId: string,
    expectedTurnVersion: number,
    computeNext: (current: MirageState) => MirageState | null,
    scores?: Record<string, number>,
  ) => Promise<MirageState | null>;
  commitPoolState: (state: PoolState, scores?: Record<string, number>) => Promise<void>;
  commitHez2State: (state: Hez2State, scores?: Record<string, number>) => Promise<void>;
  commitImpostorState: (state: ImpostorState, scores?: Record<string, number>) => Promise<void>;
  transactImpostorState: (
    expectedMatchId: string,
    expectedTurnVersion: number,
    computeNext: (current: ImpostorState) => ImpostorState | null,
    scores?: Record<string, number>,
  ) => Promise<ImpostorState | null>;
  patchOneBodyState: (fields: Record<string, unknown>, matchEnded?: boolean) => Promise<void>;
  rematchOneBody: (mapChoice?: OneBodyMapChoice) => Promise<void>;
  rematchKitchen: (mapChoice?: KitchenMapChoice) => Promise<void>;
  reportSoloOneBodyOutcome: (params: {
    matchId: string;
    outcome: 'victory' | 'defeat';
    grade: 'S' | 'A' | 'B' | 'C' | null;
    timeLeftSec: number;
  }) => void;
  reportKitchenShiftOutcome: (params: {
    matchId: string;
    starsEarned: 0 | 1 | 2 | 3;
    score: number;
    dishesServed: number;
    participantIds?: readonly string[];
  }) => number;
  appendSoloBotChatMessage: (seat: RoomSeatIndex, senderName: string, text: string) => void;
  requestLocalAudio: () => Promise<MediaStream | null>;
  toggleMic: () => void;

  // Event channel
  sendData: (msg: PeerMessage) => void;
  onData: (handler: (msg: PeerMessage) => void) => () => void;

  // Luxury VIP Casino Virtual Coin Betting (completely isolated from WebRTC Voice)
  walletCoins: number;
  selectedStake: StakeTier;
  activeStake: ActiveMatchStake | null;
  setSelectedStake: (tier: StakeTier) => void;
  claimFreeRefill: () => boolean;
  casinoAnimEvent: CasinoAnimationEvent | null;
  dismissCasinoAnimEvent: (id: number) => void;
}

const RoomContext = createContext<RoomContextValue | null>(null);

const AI_DICE_SKINS: readonly DiceSkin[] = ['girly', 'golden', 'simple'];

/**
 * Analyzes ONLY `localStream` for the visual mic speaking bar.
 * CRITICAL: NEVER attach AudioContext to `remoteStream` or remote `<audio>` elements.
 */
function useLocalAudioMeter(
  stream: MediaStream | null,
  muted: boolean,
): { speaking: boolean; level: number } {
  const [meter, setMeter] = useState<{ speaking: boolean; level: number }>({
    speaking: false,
    level: 0,
  });

  useEffect(() => {
    if (!stream || muted || stream.getAudioTracks().length === 0) {
      setMeter({ speaking: false, level: 0 });
      return;
    }
    const AudioCtx =
      typeof window !== 'undefined'
        ? window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;
    if (!AudioCtx) return;

    let ctx: AudioContext | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    let analyser: AnalyserNode | null = null;
    let timerId: number | null = null;

    try {
      ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      source = ctx.createMediaStreamSource(stream);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      timerId = window.setInterval(() => {
        if (!analyser) return;
        if (ctx && (ctx.state as string) === 'suspended') {
          void ctx.resume().catch(() => {});
        }
        analyser.getByteTimeDomainData(data);
        let sumSq = 0;
        for (let i = 0; i < data.length; i += 1) {
          const norm = (data[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / data.length);
        const level = Math.min(1, rms * 5.2);
        const speaking = rms > 0.04;
        setMeter((prev) =>
          prev.speaking === speaking && Math.abs(prev.level - level) < 0.06
            ? prev
            : { speaking, level },
        );
      }, 120);
    } catch {
      setMeter({ speaking: false, level: 0 });
    }

    return () => {
      if (timerId !== null) window.clearInterval(timerId);
      try {
        source?.disconnect();
        analyser?.disconnect();
        void ctx?.close();
      } catch {
        // Ignore AudioContext cleanup errors
      }
      setMeter({ speaking: false, level: 0 });
    };
  }, [stream, muted]);

  return meter;
}

export function RoomProvider({ children }: { children: ReactNode }) {
  const { lang, t } = useI18n();
  const langRef = useRef(lang);
  langRef.current = lang;
  const tRef = useRef(t);
  tRef.current = t;

  const [connectionMode, setConnectionMode] = useState<ConnectionMode>('idle');
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('disconnected');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [roomCode, setRoomCode] = useState<string>('');
  const [role, setRole] = useState<RoomRole>('host');
  const [localSeat, setLocalSeat] = useState<RoomSeatIndex>(0);
  const [isRestoringSession, setIsRestoringSession] = useState<boolean>(false);
  const [isOfflineReconnecting, setIsOfflineReconnecting] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  );
  const isStartingMatchRef = useRef<boolean>(false);

  const [playerName, setPlayerNameState] = useState<string>(() => loadPersistedPlayerName());
  const [diceSkin, setDiceSkinState] = useState<DiceSkin>(() => {
    const gear = loadGearPrefs();
    return gear.diceSkin !== 'simple' ? gear.diceSkin : loadPersistedDiceSkin();
  });
  const [kitchenChefGender, setKitchenChefGenderState] = useState<KitchenChefGender>(() =>
    loadKitchenChefGender(),
  );
  const [aiOpponentCount, setAiOpponentCountState] = useState<AiOpponentCount>(1);

  const [hostName, setHostName] = useState<string>(() =>
    resolvePlayerNameForSeat(loadPersistedPlayerName(), 0, lang),
  );
  const [guestName, setGuestName] = useState<string>('');
  const [firestorePlayers, setFirestorePlayers] = useState<RoomPlayerSlot[]>([]);
  const [activeGame, setActiveGame] = useState<ActiveGame>(null);
  const [diceCount, setDiceCountState] = useState<ParchisiDiceCount>(2);
  const [gameMode, setGameModeState] = useState<ParchisiMode>('1v1');
  const [roomGameState, setRoomGameState] = useState<ParchisiState | null>(null);
  const [roomMonopolyState, setRoomMonopolyState] = useState<MonopolyState | null>(null);
  const [roomMirageState, setRoomMirageState] = useState<MirageState | null>(null);
  const [roomPoolState, setRoomPoolState] = useState<PoolState | null>(null);
  const [roomHez2State, setRoomHez2State] = useState<Hez2State | null>(null);
  const [roomImpostorState, setRoomImpostorState] = useState<ImpostorState | null>(null);
  const [roomOneBodyState, setRoomOneBodyState] = useState<OneBodyMultiplayerState | null>(null);
  const [roomMatchId, setRoomMatchId] = useState<string | null>(null);
  const [roomStartedAt, setRoomStartedAt] = useState<number | null>(null);
  const [soloOneBodyMapId, setSoloOneBodyMapId] = useState<OneBodyMapId>('museum');
  const roomOneBodyStateRef = useRef<OneBodyMultiplayerState | null>(roomOneBodyState);
  roomOneBodyStateRef.current = roomOneBodyState;
  const soloOneBodyMapIdRef = useRef<OneBodyMapId>(soloOneBodyMapId);
  soloOneBodyMapIdRef.current = soloOneBodyMapId;
  const [activeKitchenMapId, setActiveKitchenMapId] = useState<KitchenMapId>('riad_kitchen');
  const activeKitchenMapIdRef = useRef<KitchenMapId>(activeKitchenMapId);
  activeKitchenMapIdRef.current = activeKitchenMapId;
  const [parcheesiWins, setParcheesiWins] = useState<number>(0);
  const [monopolyWins, setMonopolyWins] = useState<number>(0);
  const [mirageWins, setMirageWins] = useState<number>(0);
  const [poolWins, setPoolWins] = useState<number>(0);
  const [hez2Wins, setHez2Wins] = useState<number>(0);
  const [impostorWins, setImpostorWins] = useState<number>(0);

  // Luxury VIP Casino Virtual Coin Betting state (strictly decoupled from WebRTC voice)
  const [walletState, setWalletState] = useState<PersistedWalletState>(() => loadPersistedWallet());
  const [selectedStake, setSelectedStakeState] = useState<StakeTier>(0);
  const [activeStake, setActiveStakeState] = useState<ActiveMatchStake | null>(null);
  const [casinoAnimEvent, setCasinoAnimEvent] = useState<CasinoAnimationEvent | null>(null);
  const walletStateRef = useRef<PersistedWalletState>(walletState);
  walletStateRef.current = walletState;
  const selectedStakeRef = useRef<StakeTier>(selectedStake);
  selectedStakeRef.current = selectedStake;
  const activeStakeRef = useRef<ActiveMatchStake | null>(activeStake);
  activeStakeRef.current = activeStake;
  const casinoAnimSeqRef = useRef<number>(1);

  // Stable zero-logout playerId UUID persisted once in localStorage (`titrit_session_v1`)
  const stablePlayerIdRef = useRef<string>(getOrCreateStablePlayerId());

  // Unified Audio Preferences (`titrit_audio_prefs_v1`)
  const [audioPrefs, setAudioPrefs] = useState<AudioPreferences>(() => audioManager.getPrefs());
  const audioPrefsRef = useRef<AudioPreferences>(audioPrefs);
  audioPrefsRef.current = audioPrefs;

  // Audio-only voice state
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [micMuted, setMicMuted] = useState<boolean>(() => audioManager.getPrefs().micMuted);
  const [micStatus, setMicStatus] = useState<MicAccessStatus>('idle');
  const [micHint, setMicHint] = useState<string | null>(null);
  const [availableMics, setAvailableMics] = useState<MicDeviceOption[]>([]);
  const [hostHasAudio, setHostHasAudio] = useState<boolean>(false);
  const [guestHasAudio, setGuestHasAudio] = useState<boolean>(false);
  const [hostMicMuted, setHostMicMuted] = useState<boolean>(false);
  const [guestMicMuted, setGuestMicMuted] = useState<boolean>(false);

  // Persistent Live Chat & Quick Reactions
  const [chatMessages, setChatMessages] = useState<RoomChatMessage[]>([]);
  const [unreadChatCount, setUnreadChatCount] = useState<number>(0);
  const [chatOpen, setChatOpenState] = useState<boolean>(false);
  const [floatingReactions, setFloatingReactions] = useState<FloatingQuickReaction[]>([]);
  const [latestReaction, setLatestReaction] = useState<RoomReactionEvent | null>(null);
  const [reactionCooldownActive, setReactionCooldownActive] = useState<boolean>(false);
  const [reactionSfxMuted, setReactionSfxMuted] = useState<boolean>(() => loadReactionSfxMuted());
  const lastReactionSentAtRef = useRef<number>(0);
  const reactionCooldownTimerRef = useRef<number | null>(null);
  const seenReactionIdsRef = useRef<Set<string>>(new Set());

  const serviceRef = useRef<FirestoreRoomService | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const audioRequestPromiseRef = useRef<Promise<MediaStream | null> | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const remoteAudioRefs = useRef<Record<number, HTMLAudioElement | null>>({
    0: null,
    1: null,
    2: null,
    3: null,
  });
  const hostRenegotiateRef = useRef<(pairKey?: string) => void>(() => {});
  const notifyMicGrantedRef = useRef<() => void>(() => {});
  const replaceLocalAudioTrackRef = useRef<
    (newTrack: MediaStreamTrack, stream: MediaStream) => Promise<void>
  >(async () => {});
  const isRecoveringEndedTrackRef = useRef<boolean>(false);

  const connectionModeRef = useRef<ConnectionMode>(connectionMode);
  connectionModeRef.current = connectionMode;
  const playerNameRef = useRef<string>(playerName);
  playerNameRef.current = playerName;
  const diceSkinRef = useRef<DiceSkin>(diceSkin);
  diceSkinRef.current = diceSkin;
  const aiOpponentCountRef = useRef<AiOpponentCount>(aiOpponentCount);
  aiOpponentCountRef.current = aiOpponentCount;
  const localSeatRef = useRef<RoomSeatIndex>(localSeat);
  localSeatRef.current = localSeat;
  const micMutedRef = useRef<boolean>(micMuted);
  micMutedRef.current = micMuted;
  const diceCountRef = useRef<ParchisiDiceCount>(diceCount);
  diceCountRef.current = diceCount;
  const gameModeRef = useRef<ParchisiMode>(gameMode);
  gameModeRef.current = gameMode;
  const chatOpenRef = useRef<boolean>(chatOpen);
  chatOpenRef.current = chatOpen;
  const activeGameRef = useRef<ActiveGame>(activeGame);
  activeGameRef.current = activeGame;
  const hostNameRef = useRef<string>(hostName);
  hostNameRef.current = hostName;
  const guestNameRef = useRef<string>(guestName);
  guestNameRef.current = guestName;
  const inDuoRoomRef = useRef<boolean>(false);

  const dataSubscribersRef = useRef<Set<(msg: PeerMessage) => void>>(new Set());
  const reactionSeqRef = useRef<number>(1);

  const { speaking: localSpeaking, level: localAudioLevel } = useLocalAudioMeter(
    localStream,
    micMuted,
  );

  const setPlayerName = useCallback((name: string) => {
    setPlayerNameState(name);
    savePersistedPlayerName(name);
  }, []);

  const setDiceSkin = useCallback((skin: DiceSkin) => {
    setDiceSkinState(skin);
    diceSkinRef.current = skin;
    savePersistedDiceSkin(skin);
    saveGearPrefs({ diceSkin: skin });
    saveTitritSessionPatch({ avatar: skin });
    if (connectionModeRef.current === 'p2p-host' || connectionModeRef.current === 'p2p-guest') {
      serviceRef.current?.syncDiceSkin(skin);
    }
  }, []);

  const setKitchenChefGender = useCallback((gender: KitchenChefGender) => {
    const safe = saveKitchenChefGender(gender);
    setKitchenChefGenderState(safe);
    saveTitritSessionPatch({ chefGender: safe });
    if (connectionModeRef.current === 'p2p-host' || connectionModeRef.current === 'p2p-guest') {
      serviceRef.current?.syncChefGender(safe);
    }
  }, []);

  // Live-hydrate merged cloud profile (coins, displayName, avatar, chefGender) without disturbing active rooms
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onCloudSynced = (evt: Event) => {
      const detail = (evt as CustomEvent<Partial<UserCloudProfile>>).detail;
      if (!detail || typeof detail !== 'object') return;
      if (typeof detail.coins === 'number' && Number.isFinite(detail.coins)) {
        const mergedCoins = Math.max(walletStateRef.current.coins, Math.round(detail.coins));
        if (mergedCoins !== walletStateRef.current.coins) {
          const nextWallet = { ...walletStateRef.current, coins: mergedCoins };
          walletStateRef.current = nextWallet;
          setWalletState(nextWallet);
        }
      }
      if (typeof detail.displayName === 'string' && detail.displayName.trim()) {
        const clean = detail.displayName.trim();
        if (clean !== playerNameRef.current) {
          playerNameRef.current = clean;
          setPlayerNameState(clean);
        }
      }
      if (detail.avatar && detail.avatar !== diceSkinRef.current) {
        diceSkinRef.current = detail.avatar;
        setDiceSkinState(detail.avatar);
      }
      if (detail.chefGender) {
        setKitchenChefGenderState(detail.chefGender);
      }
    };
    window.addEventListener(CLOUD_PROFILE_SYNC_EVENT, onCloudSynced);
    return () => window.removeEventListener(CLOUD_PROFILE_SYNC_EVENT, onCloudSynced);
  }, []);

  // Subscribe to unified audioManager prefs so all sound engines stay synchronized
  useEffect(() => {
    const syncMuteFlags = (prefs: AudioPreferences) => {
      soundFx.muted = prefs.sfxMuted;
      casinoAudio.muted = prefs.sfxMuted;
      hez2Audio.muted = prefs.sfxMuted;
      impostorAudio.setMuted(prefs.sfxMuted);
    };
    syncMuteFlags(audioManager.getPrefs());
    return audioManager.subscribe((next) => {
      audioPrefsRef.current = next;
      setAudioPrefs(next);
      syncMuteFlags(next);
    });
  }, []);

  const setSfxVolume = useCallback((volume: number) => {
    audioManager.unlock();
    const next = audioManager.updatePrefs({
      sfxVolume: volume,
      ...(volume > 0 && audioPrefsRef.current.sfxMuted ? { sfxMuted: false } : {}),
    });
    audioPrefsRef.current = next;
    setAudioPrefs(next);
  }, []);

  const setSfxMuted = useCallback((muted: boolean) => {
    const next = audioManager.updatePrefs({ sfxMuted: muted });
    audioPrefsRef.current = next;
    setAudioPrefs(next);
  }, []);

  const toggleSfxMuted = useCallback(() => {
    const next = audioManager.updatePrefs({ sfxMuted: !audioPrefsRef.current.sfxMuted });
    audioPrefsRef.current = next;
    setAudioPrefs(next);
  }, []);

  const setVoiceVolume = useCallback((volume: number) => {
    const next = audioManager.updatePrefs({
      voiceVolume: volume,
      ...(volume > 0 && audioPrefsRef.current.voiceMuted ? { voiceMuted: false } : {}),
    });
    audioPrefsRef.current = next;
    setAudioPrefs(next);
  }, []);

  const setVoiceMuted = useCallback((muted: boolean) => {
    const next = audioManager.updatePrefs({ voiceMuted: muted });
    audioPrefsRef.current = next;
    setAudioPrefs(next);
  }, []);

  const toggleVoiceMuted = useCallback(() => {
    const next = audioManager.updatePrefs({ voiceMuted: !audioPrefsRef.current.voiceMuted });
    audioPrefsRef.current = next;
    setAudioPrefs(next);
  }, []);

  const refreshMicDevices = useCallback(async (): Promise<void> => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      return;
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const inputs: MicDeviceOption[] = [];
      let unnamedCount = 1;
      for (const dev of devices) {
        if (dev.kind !== 'audioinput') continue;
        if (!dev.deviceId) continue;
        const cleanLabel = dev.label?.trim() || `Microphone ${unnamedCount++}`;
        inputs.push({ deviceId: dev.deviceId, label: cleanLabel });
      }
      setAvailableMics(inputs);
    } catch {
      // Ignore enumeration errors on locked browsers
    }
  }, []);

  useEffect(() => {
    void refreshMicDevices();
    if (typeof navigator === 'undefined' || !navigator.mediaDevices) return;
    const handleDeviceChange = () => {
      void refreshMicDevices();
    };
    navigator.mediaDevices.addEventListener?.('devicechange', handleDeviceChange);
    return () => {
      navigator.mediaDevices.removeEventListener?.('devicechange', handleDeviceChange);
    };
  }, [refreshMicDevices]);

  const setAiOpponentCount = useCallback((count: AiOpponentCount) => {
    const safe: AiOpponentCount = count === 3 ? 3 : count === 2 ? 2 : 1;
    setAiOpponentCountState(safe);
    aiOpponentCountRef.current = safe;
  }, []);

  const setChatOpen = useCallback((open: boolean) => {
    setChatOpenState(open);
    if (open) {
      setUnreadChatCount(0);
    }
  }, []);

  const toggleReactionSfxMuted = useCallback(() => {
    setReactionSfxMuted((prev) => {
      const next = !prev;
      saveReactionSfxMuted(next);
      return next;
    });
  }, []);

  const dismissCasinoAnimEvent = useCallback((id: number) => {
    setCasinoAnimEvent((prev) => (prev && prev.id === id ? null : prev));
  }, []);

  const triggerCasinoAnim = useCallback(
    (payload: Omit<CasinoAnimationEvent, 'id'>) => {
      const id = casinoAnimSeqRef.current++;
      setCasinoAnimEvent({ id, ...payload });
    },
    [],
  );

  const setSelectedStake = useCallback((tier: StakeTier) => {
    if (activeGameRef.current !== null) return;
    if (connectionModeRef.current !== 'solo' && !isActingHostRef.current) return;
    const normalized = normalizeStakeTier(tier, 0);
    const safeTier = clampStakeToAffordable(normalized, walletStateRef.current.coins);
    setSelectedStakeState(safeTier);
    selectedStakeRef.current = safeTier;
    casinoAudio.playChipSelect(safeTier);
    if (isActingHostRef.current) {
      serviceRef.current?.syncSelectedStake(safeTier);
    }
  }, []);

  const claimFreeRefill = useCallback((): boolean => {
    const res = creditSmartlinkReward(walletStateRef.current, REWARD_COIN_AMOUNT);
    if (!res.credited) return false;
    walletStateRef.current = res.wallet;
    setWalletState(res.wallet);
    savePersistedWallet(res.wallet);
    casinoAudio.playFreeRefillChime();
    if (connectionModeRef.current === 'p2p-host' || connectionModeRef.current === 'p2p-guest') {
      serviceRef.current?.syncLocalCoins(res.wallet.coins);
    }
    return true;
  }, []);

  const buildInitialStakeForMatch = useCallback(
    (
      gameKey: CasinoGameKey,
      matchId: string,
      participantIds: readonly string[],
      requestedOverride?: StakeTier,
    ): ActiveMatchStake => {
      try {
        // Co-op games ('kitchen', 'onebody') strictly never use coin betting or stakes
        if (isCoopGame(gameKey)) {
          return createActiveMatchStake({
            matchId,
            gameKey,
            entryBet: 0,
            participantIds,
            prevDebitedMatchIds: activeStakeRef.current?.debitedMatchIds,
            prevSettledMatchIds: activeStakeRef.current?.settledMatchIds,
          });
        }
        const requested = requestedOverride ?? selectedStakeRef.current;
        const isSolo = connectionModeRef.current === 'solo';
        let effectiveBet: StakeTier = 0;

        if (requested > 0) {
          const localBal = Number.isFinite(walletStateRef.current.coins)
            ? walletStateRef.current.coins
            : INITIAL_WALLET_COINS;
          if (isSolo) {
            effectiveBet = clampStakeToAffordable(requested, localBal);
          } else {
            const roster = roomPlayersRef.current;
            const balances: number[] = [];
            for (const pid of participantIds) {
              const seatNum = Number(pid.replace('seat-', ''));
              if (seatNum === localSeatRef.current) {
                balances.push(localBal);
              } else {
                const slot = roster.find((p) => p.seat === seatNum);
                const slotCoins =
                  typeof slot?.coins === 'number' && Number.isFinite(slot.coins)
                    ? slot.coins
                    : INITIAL_WALLET_COINS;
                balances.push(slotCoins);
              }
            }
            effectiveBet = resolveRoomAffordableStake(requested, balances);
          }
        }

        return createActiveMatchStake({
          matchId,
          gameKey,
          entryBet: effectiveBet,
          participantIds,
          prevDebitedMatchIds: activeStakeRef.current?.debitedMatchIds,
          prevSettledMatchIds: activeStakeRef.current?.settledMatchIds,
        });
      } catch (err) {
        console.warn('[TitritGames RoomContext] Stake calculation fallback to Free:', err);
        return createActiveMatchStake({
          matchId,
          gameKey,
          entryBet: 0,
          participantIds,
          prevDebitedMatchIds: activeStakeRef.current?.debitedMatchIds,
          prevSettledMatchIds: activeStakeRef.current?.settledMatchIds,
        });
      }
    },
    [],
  );

  const spawnFloatingReaction = useCallback(
    (emoji: QuickReactionEmoji, senderName: string) => {
      const id = reactionSeqRef.current++;
      const offsetX = Math.round((Math.random() - 0.5) * 160);
      setFloatingReactions((prev) => [...prev.slice(-8), { id, emoji, senderName, offsetX }]);
      window.setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((item) => item.id !== id));
      }, 1400);
    },
    [],
  );

  const [originalHostId, setOriginalHostId] = useState<string>('');
  const [activeHostId, setActiveHostId] = useState<string>('');
  const [roomPresence, setRoomPresence] = useState<Record<string, number>>({});
  const [readyMap, setReadyMap] = useState<Record<string, boolean>>({});
  const [selectedLobbyGame, setSelectedLobbyGameState] = useState<Exclude<ActiveGame, null>>('hez2');
  const [poolAimVotes, setPoolAimVotes] = useState<Record<string, boolean>>({});
  const [sessionScores, setSessionScores] = useState<Record<string, number>>({});
  const [hostFailoverToast, setHostFailoverToast] = useState<HostFailoverToastEvent | null>(null);
  const prevActiveHostIdRef = useRef<string>('');
  const failoverToastSeqRef = useRef<number>(1);
  const failoverInFlightRef = useRef<boolean>(false);

  const localPlayerId = stablePlayerIdRef.current;
  const isAIMode = connectionMode === 'solo';
  const isMultiplayerMode = connectionMode === 'p2p-host' || connectionMode === 'p2p-guest';
  const isHost =
    isMultiplayerMode &&
    (activeHostId ? activeHostId === localPlayerId : connectionMode === 'p2p-host');
  const isGuest = isMultiplayerMode && !isHost;
  const isActingHostRef = useRef<boolean>(isHost);
  isActingHostRef.current = isHost;

  const inRoom =
    isAIMode ||
    (isMultiplayerMode &&
      (connectionStatus === 'waiting' || connectionStatus === 'connected'));
  const inDuoRoom = !isAIMode && inRoom;

  // Compute canonical 2–4 player roster for both Solo AI and Multiplayer rooms
  const roomPlayers = useMemo<RoomPlayerSlot[]>(() => {
    if (isAIMode) {
      const humanName = resolvePlayerNameForSeat(hostName || playerName, 0, lang);
      const list: RoomPlayerSlot[] = [
        {
          seat: 0,
          name: humanName,
          color: ROOM_SEAT_COLOR_ORDER[0],
          hasAudio: false,
          micMuted: false,
          diceSkin,
          isHost: true,
        },
      ];
      for (let i = 1; i <= aiOpponentCount; i += 1) {
        const seat = i as RoomSeatIndex;
        list.push({
          seat,
          name: getDefaultAiName(i - 1, lang),
          color: ROOM_SEAT_COLOR_ORDER[seat],
          hasAudio: false,
          micMuted: false,
          diceSkin: AI_DICE_SKINS[(i - 1) % AI_DICE_SKINS.length],
          isHost: false,
          isAi: true,
        });
      }
      return list;
    }

    if (firestorePlayers.length > 0) {
      return firestorePlayers.map((slot) =>
        slot.seat === localSeat ? { ...slot, diceSkin } : slot,
      );
    }

    const fallback: RoomPlayerSlot[] = [];
    if (hostName.trim()) {
      fallback.push({
        seat: 0,
        name: hostName,
        color: ROOM_SEAT_COLOR_ORDER[0],
        hasAudio: hostHasAudio,
        micMuted: hostMicMuted,
        diceSkin: localSeat === 0 ? diceSkin : 'simple',
        isHost: true,
      });
    }
    if (guestName.trim()) {
      fallback.push({
        seat: 1,
        name: guestName,
        color: ROOM_SEAT_COLOR_ORDER[1],
        hasAudio: guestHasAudio,
        micMuted: guestMicMuted,
        diceSkin: localSeat === 1 ? diceSkin : 'simple',
        isHost: false,
      });
    }
    return fallback;
  }, [
    isAIMode,
    hostName,
    playerName,
    lang,
    diceSkin,
    aiOpponentCount,
    firestorePlayers,
    localSeat,
    guestName,
    hostHasAudio,
    hostMicMuted,
    guestHasAudio,
    guestMicMuted,
  ]);

  const roomPlayersRef = useRef<RoomPlayerSlot[]>(roomPlayers);
  roomPlayersRef.current = roomPlayers;

  const activeHostSeat = useMemo<RoomSeatIndex>(() => {
    if (isAIMode) return 0;
    const found = roomPlayers.find(
      (p) => (activeHostId && getCanonicalPlayerKey(p) === activeHostId) || p.isHost,
    );
    return found?.seat ?? 0;
  }, [isAIMode, roomPlayers, activeHostId]);

  const remoteSeats = useMemo<RoomSeatIndex[]>(() => {
    if (!inDuoRoom) return [];
    return roomPlayers
      .map((p) => p.seat)
      .filter((seat): seat is RoomSeatIndex => seat !== localSeat)
      .sort((a, b) => a - b);
  }, [inDuoRoom, roomPlayers, localSeat]);

  const remotePeers = useMemo<VoiceRemotePeer[]>(() => {
    if (!inDuoRoom) return [];
    return roomPlayers
      .filter((p) => p.seat !== localSeat)
      .map((p) => ({
        id: p.playerId && p.playerId.trim().length > 0 ? p.playerId.trim() : `seat_${p.seat}`,
        seat: p.seat,
      }))
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : a.seat - b.seat));
  }, [inDuoRoom, roomPlayers, localSeat]);

  const guestConnected = isAIMode || roomPlayers.length >= 2 || Boolean(guestName.trim());
  const bothDuoPlayersPresent = inDuoRoom && Boolean(roomCode) && remoteSeats.length > 0;
  const isConnected = connectionStatus === 'connected';
  const partnerName = isAIMode
    ? getDefaultAiName(1, lang)
    : isHost
      ? roomPlayers.find((p) => p.seat !== 0)?.name || guestName || ''
      : hostName || resolvePlayerNameForSeat('', 0, lang);

  const ensureService = useCallback((): FirestoreRoomService => {
    if (!serviceRef.current) {
      serviceRef.current = new FirestoreRoomService({
        onStatusChange: (status, message) => {
          if (status === 'error' && inDuoRoomRef.current) {
            console.warn('[TitritGames RoomContext] Ignored transient error while inside room:', message);
            return;
          }

          if (status === 'waiting' || status === 'connected') {
            inDuoRoomRef.current = true;
          } else if (status === 'disconnected' || status === 'error') {
            inDuoRoomRef.current = false;
          }

          setConnectionStatus(status);
          if (message === 'ROOM_FULL') {
            setStatusMessage(tRef.current.toastRoomFull);
          } else if (message !== undefined) {
            setStatusMessage(message);
          } else if (status === 'connected' || status === 'waiting') {
            setStatusMessage('');
          }

          if (
            (status === 'disconnected' || status === 'error') &&
            connectionModeRef.current !== 'solo'
          ) {
            if (status === 'disconnected') {
              clearPersistedRoomSession();
            }
            setConnectionMode('idle');
            setActiveGame(null);
            setRoomGameState(null);
            setRoomMonopolyState(null);
            setRoomMirageState(null);
            setRoomPoolState(null);
            setRoomHez2State(null);
            setRoomMatchId(null);
            setRoomStartedAt(null);
            setActiveStakeState(null);
            activeStakeRef.current = null;
            setGuestName('');
            setFirestorePlayers([]);
            setOriginalHostId('');
            setActiveHostId('');
            prevActiveHostIdRef.current = '';
            setRoomPresence({});
            setReadyMap({});
            setPoolAimVotes({});
            setSessionScores({});
            setChatMessages([]);
            setUnreadChatCount(0);
          }
        },
        onRoomCodeChange: (newCode) => {
          const clean = normalizeRoomCode(newCode);
          setRoomCode(clean);
        },
        onRoomState: (summary) => {
          setHostName(summary.hostName);
          setGuestName(summary.guestName);
          setOriginalHostId(summary.originalHostId);
          setActiveHostId(summary.hostId);
          setRoomPresence(summary.presence);
          setReadyMap(summary.readyMap);
          setSelectedLobbyGameState(summary.selectedLobbyGame);
          setPoolAimVotes(summary.poolAimVotes);
          setSessionScores(summary.sessionScores);
          setFirestorePlayers(summary.players);

          if (
            prevActiveHostIdRef.current &&
            summary.hostId &&
            prevActiveHostIdRef.current !== summary.hostId
          ) {
            const newHostSlot = summary.players.find(
              (p) => getCanonicalPlayerKey(p) === summary.hostId,
            );
            const newHostLabel =
              newHostSlot?.name ||
              (summary.hostId === summary.originalHostId ? summary.hostName : 'Admin');
            const kind: 'promoted' | 'restored' =
              summary.hostId === summary.originalHostId ? 'restored' : 'promoted';
            setHostFailoverToast({
              id: failoverToastSeqRef.current++,
              kind,
              hostName: newHostLabel,
            });
          }
          if (summary.hostId) {
            prevActiveHostIdRef.current = summary.hostId;
          }

          setActiveGame(summary.activeGame);
          setRoomMatchId(summary.matchId);
          setRoomStartedAt(summary.startedAt);
          setDiceCountState(summary.diceCount);
          setGameModeState(summary.gameMode);
          setRoomGameState(summary.gameState);
          setRoomMonopolyState(summary.monopolyState);
          setRoomMirageState(summary.mirageState);
          setRoomPoolState((prev) => {
            const next = summary.poolState;
            if (!next || !prev) return next;
            if (next.matchId !== prev.matchId) return next;
            if (next.stateVersion < prev.stateVersion) return prev;
            if (next.stateVersion === prev.stateVersion && next.shotCount < prev.shotCount) {
              return prev;
            }
            return next;
          });
          setRoomHez2State(summary.hez2State);
          setRoomImpostorState(summary.impostorState);
          setRoomOneBodyState(summary.onebodyState);
          if (summary.kitchenState?.mapId) {
            const safeKitchenMapId = getKitchenMap(summary.kitchenState.mapId).id;
            setActiveKitchenMapId(safeKitchenMapId);
            activeKitchenMapIdRef.current = safeKitchenMapId;
          }
          setSelectedStakeState(summary.selectedStake);
          selectedStakeRef.current = summary.selectedStake;
          setActiveStakeState(summary.activeStake);
          activeStakeRef.current = summary.activeStake;
          setHostHasAudio(summary.hostHasAudio);
          setGuestHasAudio(summary.guestHasAudio);
          setHostMicMuted(summary.hostMicMuted);
          setGuestMicMuted(summary.guestMicMuted);

          const rx = summary.latestReaction;
          if (rx && !seenReactionIdsRef.current.has(rx.id)) {
            seenReactionIdsRef.current.add(rx.id);
            if (seenReactionIdsRef.current.size > 60) {
              const first = seenReactionIdsRef.current.values().next().value;
              if (first) seenReactionIdsRef.current.delete(first);
            }
            if (isFreshReaction(rx.timestamp)) {
              setLatestReaction(rx);
            }
          }
        },
        onRemoteStream: () => {
          // Owned exclusively by useVoiceCall
        },
        onVoiceRenegotiateRequested: (pairKey) => {
          hostRenegotiateRef.current(pairKey);
        },
        onMessage: (msg) => {
          for (const listener of dataSubscribersRef.current) {
            try {
              listener(msg);
            } catch (err) {
              console.warn('[TitritGames RoomContext] Subscriber error:', err);
            }
          }
        },
        onChatMessage: (msg, isFromRemote, isInitialHistory) => {
          setChatMessages((prev) => {
            if (prev.some((item) => item.id === msg.id)) return prev;
            return [...prev.slice(-119), msg];
          });

          if (!isInitialHistory && msg.kind === 'reaction') {
            const em = msg.text as QuickReactionEmoji;
            if (em === '❤️' || em === '😂' || em === '🔥') {
              spawnFloatingReaction(em, msg.senderName);
            }
          }

          if (isFromRemote && !isInitialHistory && !chatOpenRef.current) {
            setUnreadChatCount((c) => c + 1);
          }
        },
      });
    }
    return serviceRef.current;
  }, [spawnFloatingReaction]);

  /**
   * Attaches `track.onended` auto-recovery onto live captured audio tracks so Bluetooth switches
   * or mobile OS interruptions automatically re-acquire the mic and hot-swap via `replaceTrack`.
   */
  const attachMicTrackEndedRecovery = useCallback(
    (stream: MediaStream): void => {
      const tracks = stream.getAudioTracks();
      for (const track of tracks) {
        track.onended = () => {
          if (localStreamRef.current !== stream) return;
          if (!inDuoRoomRef.current || isRecoveringEndedTrackRef.current) return;
          if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
          isRecoveringEndedTrackRef.current = true;
          void (async () => {
            try {
              let freshStream: MediaStream;
              try {
                freshStream = await navigator.mediaDevices.getUserMedia({
                  audio: getMicAudioConstraints(audioPrefsRef.current.selectedMicId),
                  video: false,
                });
              } catch {
                freshStream = await navigator.mediaDevices.getUserMedia({
                  audio: getMicAudioConstraints(),
                  video: false,
                });
              }
              const newTrack = freshStream.getAudioTracks().find((t) => t.readyState === 'live');
              if (!newTrack) return;
              newTrack.enabled = !micMutedRef.current;
              localStreamRef.current = freshStream;
              setLocalStream(freshStream);
              setMicStatus('granted');
              setMicHint(null);
              attachMicTrackEndedRecovery(freshStream);
              await replaceLocalAudioTrackRef.current(newTrack, freshStream);
              serviceRef.current?.setLocalAudioStream(freshStream, micMutedRef.current);
              void refreshMicDevices();
            } catch {
              // Keep graceful state if OS/user revoked mic permission
            } finally {
              isRecoveringEndedTrackRef.current = false;
            }
          })();
        };
      }
    },
    [refreshMicDevices],
  );

  /**
   * Audio-ONLY microphone capture (`video: false`) honoring persisted `selectedMicId`
   * and high-quality echoCancellation / noiseSuppression / autoGainControl constraints.
   */
  const requestLocalAudio = useCallback(async (): Promise<MediaStream | null> => {
    const existingLiveTracks =
      localStreamRef.current?.getAudioTracks().filter((track) => track.readyState === 'live') ?? [];
    if (localStreamRef.current && existingLiveTracks.length > 0) {
      existingLiveTracks.forEach((track) => {
        track.enabled = !micMutedRef.current;
      });
      attachMicTrackEndedRecovery(localStreamRef.current);
      setMicStatus('granted');
      setMicHint(null);
      serviceRef.current?.setLocalAudioStream(localStreamRef.current, micMutedRef.current);
      void refreshMicDevices();
      return localStreamRef.current;
    }

    if (audioRequestPromiseRef.current) return audioRequestPromiseRef.current;

    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      setMicStatus('unavailable');
      setMicHint(tRef.current.micHttpsRequiredHint);
      return null;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicStatus('unavailable');
      setMicHint(tRef.current.micUnavailableHint);
      return null;
    }

    const req = (async (): Promise<MediaStream | null> => {
      try {
        const audioConstraints = getMicAudioConstraints(audioPrefsRef.current.selectedMicId);
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: audioConstraints,
            video: false,
          });
        } catch {
          // Graceful fallback to OS default microphone if saved deviceId was unplugged
          stream = await navigator.mediaDevices.getUserMedia({
            audio: getMicAudioConstraints(),
            video: false,
          });
        }
        stream.getAudioTracks().forEach((track) => {
          track.enabled = !micMutedRef.current;
        });
        localStreamRef.current = stream;
        attachMicTrackEndedRecovery(stream);
        setLocalStream(stream);
        setMicStatus('granted');
        setMicHint(null);
        serviceRef.current?.setLocalAudioStream(stream, micMutedRef.current);
        notifyMicGrantedRef.current();
        void refreshMicDevices();
        return stream;
      } catch (err) {
        const errName =
          err && typeof err === 'object' && 'name' in err ? String((err as { name?: unknown }).name) : '';
        if (
          errName === 'NotFoundError' ||
          errName === 'DevicesNotFoundError' ||
          errName === 'NotReadableError' ||
          errName === 'OverconstrainedError'
        ) {
          setMicStatus('unavailable');
          setMicHint(tRef.current.micUnavailableHint);
        } else {
          setMicStatus('denied');
          setMicHint(tRef.current.micPermissionDenied);
        }
        return null;
      } finally {
        audioRequestPromiseRef.current = null;
      }
    })();

    audioRequestPromiseRef.current = req;
    return req;
  }, [attachMicTrackEndedRecovery, refreshMicDevices]);

  // Keep audioManager aware of active WebRTC voice calls so iOS Safari never lets speechSynthesis hijack mic routing
  useEffect(() => {
    const active = inDuoRoom && Boolean(localStream);
    audioManager.setVoiceSessionActive(active);
    if (active && typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore restricted speechSynthesis errors
      }
    }
    return () => {
      audioManager.setVoiceSessionActive(false);
    };
  }, [inDuoRoom, localStream]);

  // Single root isolated 2–4 player WebRTC audio mesh hook — NEVER unmounts between views!
  const {
    voiceStatus,
    connectedPeerCount,
    totalPeerCount,
    remoteStream,
    remoteSpeaking,
    remoteSpeakingBySeat,
    audioAutoplayBlocked,
    unlockRemoteAudio,
    retryVoiceCall,
    reconnectVoice,
    refreshVoiceAudio,
    replaceLocalAudioTrack,
    handleHostRenegotiationRequest,
    notifyLocalMicGranted,
  } = useVoiceCall({
    roomCode,
    role,
    localPlayerId: stablePlayerIdRef.current,
    localSeat,
    remotePeers,
    remoteSeats,
    inDuoRoom,
    voiceEnabled: inDuoRoom,
    bothPlayersPresent: bothDuoPlayersPresent,
    remoteAudioRef,
    remoteAudioRefs,
    localStreamRef,
    micMutedRef,
    voiceVolume: audioPrefs.voiceVolume,
    voiceMuted: audioPrefs.voiceMuted,
    ensureLocalAudio: requestLocalAudio,
    onRequestHostRenegotiate: (pairKey) => {
      serviceRef.current?.sendEvent({ type: 'ICE_RESTART_REQ', pairKey });
    },
  });
  hostRenegotiateRef.current = handleHostRenegotiationRequest;
  notifyMicGrantedRef.current = notifyLocalMicGranted;
  replaceLocalAudioTrackRef.current = replaceLocalAudioTrack;

  /**
   * Hot-swaps the active microphone device via `RTCRtpSender.replaceTrack(newTrack)` without
   * dropping any active WebRTC voice connections or tearing down PeerConnections.
   */
  const selectMicDevice = useCallback(
    async (deviceId: string): Promise<void> => {
      const cleanId = deviceId.trim();
      const next = audioManager.updatePrefs({ selectedMicId: cleanId });
      audioPrefsRef.current = next;
      setAudioPrefs(next);

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        return;
      }

      try {
        const freshStream = await navigator.mediaDevices.getUserMedia({
          audio: getMicAudioConstraints(cleanId),
          video: false,
        });
        const newTrack = freshStream.getAudioTracks().find((t) => t.readyState === 'live');
        if (!newTrack) return;
        newTrack.enabled = !micMutedRef.current;

        const prevStream = localStreamRef.current;
        localStreamRef.current = freshStream;
        attachMicTrackEndedRecovery(freshStream);
        setLocalStream(freshStream);
        setMicStatus('granted');
        setMicHint(null);

        await replaceLocalAudioTrack(newTrack, freshStream);
        serviceRef.current?.setLocalAudioStream(freshStream, micMutedRef.current);

        // Stop old tracks AFTER replaceTrack succeeds so zero audio frames drop
        if (prevStream && prevStream !== freshStream) {
          prevStream.getTracks().forEach((track) => {
            if (track !== newTrack) {
              try {
                track.onended = null;
                track.stop();
              } catch {
                // Ignore
              }
            }
          });
        }
        void refreshMicDevices();
      } catch {
        setMicStatus('denied');
        setMicHint(tRef.current.micPermissionDenied);
      }
    },
    [attachMicTrackEndedRecovery, replaceLocalAudioTrack, refreshMicDevices],
  );

  /**
   * "Refresh Audio" button action:
   * Resumes shared Web Audio SFX graph, unlocks/resumes remote `<audio>` voice tags,
   * revives any ended local mic track, and softly restarts ICE ONLY for stalled peers.
   */
  const refreshAudio = useCallback(async (): Promise<void> => {
    await audioManager.refreshAudioContext();
    const curStream = localStreamRef.current;
    const ended =
      curStream !== null &&
      curStream.getAudioTracks().length > 0 &&
      !curStream.getAudioTracks().some((t) => t.readyState === 'live');
    if (ended) {
      const revived = await requestLocalAudio();
      const revivedTrack = revived?.getAudioTracks().find((t) => t.readyState === 'live');
      if (revived && revivedTrack) {
        await replaceLocalAudioTrackRef.current(revivedTrack, revived);
      }
    }
    await refreshVoiceAudio();
    void refreshMicDevices();
  }, [refreshVoiceAudio, requestLocalAudio, refreshMicDevices]);

  const createRoom = useCallback(
    async (nameOverride?: string): Promise<string | null> => {
      const cleanName = resolvePlayerNameForSeat(
        nameOverride ?? playerNameRef.current,
        0,
        langRef.current,
      );
      const initialCode = normalizeRoomCode(generateRoomCode());

      audioManager.unlock();
      void unlockRemoteAudio();

      savePersistedPlayerName(cleanName);
      setPlayerNameState(cleanName);
      setRole('host');
      setLocalSeat(0);
      localSeatRef.current = 0;
      setHostName(cleanName);
      setGuestName('');
      setActiveGame(null);
      setChatMessages([]);
      setUnreadChatCount(0);
      setRoomCode(initialCode);
      setConnectionMode('p2p-host');
      setStatusMessage('');

      const svc = ensureService();
      void requestLocalAudio();
      const safeInitialStake = clampStakeToAffordable(
        selectedStakeRef.current,
        walletStateRef.current.coins,
      );
      setSelectedStakeState(safeInitialStake);
      selectedStakeRef.current = safeInitialStake;
      setActiveStakeState(null);
      activeStakeRef.current = null;
      const createdCode = await svc.createHostRoom(
        initialCode,
        cleanName,
        localStreamRef.current,
        micMutedRef.current,
        diceCountRef.current,
        0,
        diceSkinRef.current,
        walletStateRef.current.coins,
        safeInitialStake,
        stablePlayerIdRef.current,
      );
      if (createdCode) {
        savePersistedRoomSession({
          roomCode: createdCode,
          role: 'host',
          seatIndex: 0,
          playerName: cleanName,
          avatar: diceSkinRef.current,
          lastJoinedAt: Date.now(),
        });
      }
      return createdCode;
    },
    [ensureService, requestLocalAudio, unlockRemoteAudio],
  );

  const joinRoom = useCallback(
    async (code: string, nameOverride?: string): Promise<boolean> => {
      const cleanCode = normalizeRoomCode(code);
      const rawInput = (nameOverride ?? playerNameRef.current).trim();

      audioManager.unlock();
      void unlockRemoteAudio();

      setRole('guest');
      setActiveGame(null);
      setChatMessages([]);
      setUnreadChatCount(0);
      setRoomCode(cleanCode);
      setConnectionMode('p2p-guest');
      setStatusMessage('');

      const svc = ensureService();
      void requestLocalAudio();
      const joined = await svc.joinGuestRoom(
        cleanCode,
        rawInput,
        localStreamRef.current,
        micMutedRef.current,
        diceSkinRef.current,
        (seat) => resolvePlayerNameForSeat('', seat, langRef.current),
        walletStateRef.current.coins,
        stablePlayerIdRef.current,
      );
      if (joined) {
        const assignedSeat = svc.getSeatIndex();
        const finalName = resolvePlayerNameForSeat(rawInput, assignedSeat, langRef.current);
        setLocalSeat(assignedSeat);
        localSeatRef.current = assignedSeat;
        setPlayerNameState(finalName);
        savePersistedPlayerName(finalName);
        if (assignedSeat === 1) {
          setGuestName(finalName);
        }
        savePersistedRoomSession({
          roomCode: cleanCode,
          role: 'guest',
          seatIndex: assignedSeat,
          playerName: finalName,
          avatar: diceSkinRef.current,
          lastJoinedAt: Date.now(),
        });
      }
      return joined;
    },
    [ensureService, requestLocalAudio, unlockRemoteAudio],
  );

  const cancelRoom = useCallback((): void => {
    const shouldClose = connectionModeRef.current === 'p2p-host';
    inDuoRoomRef.current = false;
    clearPersistedRoomSession();
    serviceRef.current?.destroy({ closeRemoteDoc: shouldClose });
    setConnectionMode('idle');
    setConnectionStatus('disconnected');
    setStatusMessage('');
    setRoomCode('');
    setGuestName('');
    setFirestorePlayers([]);
    setActiveGame(null);
    setActiveStakeState(null);
    activeStakeRef.current = null;
    setChatMessages([]);
    setUnreadChatCount(0);
  }, []);

  const leaveRoom = useCallback((): void => {
    const otherHumans = roomPlayersRef.current.filter(
      (p) => !p.isAi && p.seat !== localSeatRef.current,
    ).length;
    // Never close the shared Firestore room when a guest leaves or when 2+ other players remain
    // (allows Dynamic Admin Failover to keep multi-player rooms alive seamlessly).
    const shouldClose = isActingHostRef.current && otherHumans <= 1;
    inDuoRoomRef.current = false;
    clearPersistedRoomSession();
    serviceRef.current?.destroy({ closeRemoteDoc: shouldClose });
    setConnectionMode('idle');
    setConnectionStatus('disconnected');
    setStatusMessage('');
    setRoomCode('');
    setGuestName('');
    setFirestorePlayers([]);
    setActiveGame(null);
    setRoomGameState(null);
    setRoomMonopolyState(null);
    setRoomMirageState(null);
    setRoomPoolState(null);
    setRoomHez2State(null);
    setActiveStakeState(null);
    activeStakeRef.current = null;
    setChatMessages([]);
    setUnreadChatCount(0);
    setChatOpenState(false);
  }, []);

  const startSoloMode = useCallback((nameOverride?: string): void => {
    const shouldClose =
      connectionModeRef.current === 'p2p-host' || connectionModeRef.current === 'p2p-guest';
    inDuoRoomRef.current = false;
    clearPersistedRoomSession();
    serviceRef.current?.destroy({ closeRemoteDoc: shouldClose });

    const cleanName = resolvePlayerNameForSeat(
      nameOverride ?? playerNameRef.current,
      0,
      langRef.current,
    );
    const firstAiName = getDefaultAiName(0, langRef.current);

    savePersistedPlayerName(cleanName);
    playerNameRef.current = cleanName;
    hostNameRef.current = cleanName;
    guestNameRef.current = firstAiName;
    connectionModeRef.current = 'solo';

    setPlayerNameState(cleanName);
    setRole('host');
    setLocalSeat(0);
    localSeatRef.current = 0;
    setHostName(cleanName);
    setGuestName(firstAiName);
    setFirestorePlayers([]);
    setConnectionMode('solo');
    setConnectionStatus('connected');
    setStatusMessage('');
    setRoomCode('SOLO');
    setActiveGame(null);
    setRoomGameState(null);
    setRoomMonopolyState(null);
    setRoomMirageState(null);
    setRoomPoolState(null);
    setRoomHez2State(null);
    setActiveStakeState(null);
    activeStakeRef.current = null;
    const clampedSoloStake = clampStakeToAffordable(
      selectedStakeRef.current,
      walletStateRef.current.coins,
    );
    setSelectedStakeState(clampedSoloStake);
    selectedStakeRef.current = clampedSoloStake;
    setChatMessages([
      {
        id: 'solo-welcome',
        sender: 'guest',
        senderSeat: 1,
        senderName: firstAiName,
        text: tRef.current.soloWelcomeChat,
        kind: 'text',
        createdAtMs: Date.now(),
      },
    ]);
    setUnreadChatCount(0);
  }, []);

  /**
   * Executes a single atomic multiplayer launch transaction with one automatic retry on
   * transient Firestore contention. Keeps the pending-launch guard armed across retries and
   * NEVER silently kicks the host on a transient snapshot race.
   */
  const commitMultiplayerLaunch = useCallback(
    async (
      gameLabel: string,
      launchFn: () => Promise<boolean | undefined>,
      rollbackFn: () => void,
    ): Promise<void> => {
      if (isStartingMatchRef.current) return;
      isStartingMatchRef.current = true;
      try {
        for (let attempt = 0; attempt < 2; attempt += 1) {
          try {
            const ok = await launchFn();
            if (ok !== false) return;
            console.error(
              `[TitritGames RoomContext] ${gameLabel} launch attempt ${attempt + 1} returned false`,
            );
          } catch (err) {
            console.error(
              `[TitritGames RoomContext] ${gameLabel} launch attempt ${attempt + 1} failed:`,
              err,
            );
          }
          if (attempt === 0) {
            await new Promise<void>((resolve) => {
              window.setTimeout(resolve, 350);
            });
          }
        }
        serviceRef.current?.clearPendingLaunchGuard();
        rollbackFn();
      } finally {
        isStartingMatchRef.current = false;
      }
    },
    [],
  );

  /**
   * Host-only launch of Parcheesi (2, 3, or 4 players automatically based on room roster / AI count).
   */
  const startParcheesi = useCallback(async (): Promise<void> => {
    const lockedDice = diceCountRef.current;
    const rosterCount = roomPlayersRef.current.length;
    const lockedMode: ParchisiMode =
      rosterCount >= 4
        ? '4p'
        : rosterCount === 3
          ? '3p'
          : getParchisiModeForPlayerCount(rosterCount);
    const initialState = startParchisiMatch(lockedMode, Date.now(), lockedDice);
    const outcome = extractMatchOutcome('parcheesi', initialState);
    const initialStake = outcome
      ? buildInitialStakeForMatch('parcheesi', outcome.matchId, outcome.participantIds)
      : null;

    if (connectionModeRef.current === 'solo') {
      setGameModeState(lockedMode);
      setRoomGameState(initialState);
      setActiveStakeState(initialStake);
      activeStakeRef.current = initialStake;
      setActiveGame('parcheesi');
      return;
    }
    if (!isActingHostRef.current || isStartingMatchRef.current) return;
    serviceRef.current?.armPendingLaunch('parcheesi', initialState.matchId, 8000);
    setGameModeState(lockedMode);
    setRoomGameState(initialState);
    setActiveStakeState(initialStake);
    activeStakeRef.current = initialStake;
    setActiveGame('parcheesi');
    await commitMultiplayerLaunch(
      'startParcheesi',
      () => serviceRef.current?.startParcheesi(lockedDice, lockedMode, initialState, initialStake) ?? Promise.resolve(false),
      () => {
        setRoomGameState(null);
        setActiveStakeState(null);
        activeStakeRef.current = null;
        setActiveGame(null);
      },
    );
  }, [buildInitialStakeForMatch, commitMultiplayerLaunch]);

  /**
   * Host-only launch of Monopoly (2, 3, or 4 players with distinct tokens).
   */
  const startMonopoly = useCallback(
    async (
      hostToken: MonopolyTokenId = 'hat',
      guestToken: MonopolyTokenId = 'car',
    ): Promise<void> => {
      const roster = roomPlayersRef.current;
      const usedTokens = new Set<MonopolyTokenId>([hostToken]);
      const pickToken = (idx: number): MonopolyTokenId => {
        if (idx === 0) return hostToken;
        if (idx === 1 && !usedTokens.has(guestToken)) {
          usedTokens.add(guestToken);
          return guestToken;
        }
        const next = MONOPOLY_TOKEN_ORDER.find((tk) => !usedTokens.has(tk)) ?? 'ship';
        usedTokens.add(next);
        return next;
      };

      const participants =
        roster.length >= 2
          ? roster.slice(0, 4).map((slot, idx) => ({
              id: MONOPOLY_SEAT_IDS[idx],
              name: slot.name,
              token: pickToken(idx),
            }))
          : [
              {
                id: 'host' as const,
                name: resolvePlayerNameForSeat(
                  hostNameRef.current || playerNameRef.current,
                  0,
                  langRef.current,
                ),
                token: hostToken,
              },
              {
                id: 'guest' as const,
                name:
                  connectionModeRef.current === 'solo'
                    ? getDefaultAiName(0, langRef.current)
                    : resolvePlayerNameForSeat(guestNameRef.current, 1, langRef.current),
                token: guestToken,
              },
            ];

      const initialState = createInitialMonopolyStateForPlayers(participants, Date.now());
      const outcome = extractMatchOutcome('monopoly', initialState);
      const initialStake = outcome
        ? buildInitialStakeForMatch('monopoly', outcome.matchId, outcome.participantIds)
        : null;

      if (connectionModeRef.current === 'solo') {
        setRoomMonopolyState(initialState);
        setActiveStakeState(initialStake);
        activeStakeRef.current = initialStake;
        setActiveGame('monopoly');
        return;
      }
      if (!isActingHostRef.current || isStartingMatchRef.current) return;
      serviceRef.current?.armPendingLaunch('monopoly', initialState.matchId, 8000);
      setRoomMonopolyState(initialState);
      setActiveStakeState(initialStake);
      activeStakeRef.current = initialStake;
      setActiveGame('monopoly');
      await commitMultiplayerLaunch(
        'startMonopoly',
        () => serviceRef.current?.startMonopoly(initialState, initialStake) ?? Promise.resolve(false),
        () => {
          setRoomMonopolyState(null);
          setActiveStakeState(null);
          activeStakeRef.current = null;
          setActiveGame(null);
        },
      );
    },
    [buildInitialStakeForMatch, commitMultiplayerLaunch],
  );

  /**
   * Host-only (or Solo AI) launch of MIRAGE (2, 3, or 4 players).
   */
  const startMirage = useCallback(async (): Promise<void> => {
    const roster = roomPlayersRef.current;
    const isSolo = connectionModeRef.current === 'solo';
    const savedMask = loadGearPrefs().mirageMask;
    const participants =
      roster.length >= 2
        ? roster.slice(0, 4).map((slot, idx) => ({
            seat: slot.seat,
            name: slot.name,
            color: slot.color ?? ROOM_SEAT_COLOR_ORDER[idx],
            isAi: Boolean(slot.isAi || (isSolo && idx > 0)),
            mask: slot.seat === localSeatRef.current ? savedMask : undefined,
          }))
        : [
            {
              seat: 0 as RoomSeatIndex,
              name: resolvePlayerNameForSeat(
                hostNameRef.current || playerNameRef.current,
                0,
                langRef.current,
              ),
              color: ROOM_SEAT_COLOR_ORDER[0],
              isAi: false,
              mask: savedMask,
            },
            {
              seat: 1 as RoomSeatIndex,
              name: isSolo
                ? getDefaultAiName(0, langRef.current)
                : resolvePlayerNameForSeat(guestNameRef.current, 1, langRef.current),
              color: ROOM_SEAT_COLOR_ORDER[1],
              isAi: isSolo,
            },
          ];

    const initialState = createInitialMirageState(participants, Date.now());
    const outcome = extractMatchOutcome('mirage', initialState);
    const initialStake = outcome
      ? buildInitialStakeForMatch('mirage', outcome.matchId, outcome.participantIds)
      : null;

    if (isSolo) {
      setRoomMirageState(initialState);
      setActiveStakeState(initialStake);
      activeStakeRef.current = initialStake;
      setActiveGame('mirage');
      return;
    }
    if (!isActingHostRef.current || isStartingMatchRef.current) return;
    serviceRef.current?.armPendingLaunch('mirage', initialState.matchId, 8000);
    setRoomMirageState(initialState);
    setActiveStakeState(initialStake);
    activeStakeRef.current = initialStake;
    setActiveGame('mirage');
    await commitMultiplayerLaunch(
      'startMirage',
      () => serviceRef.current?.startMirage(initialState, initialStake) ?? Promise.resolve(false),
      () => {
        setRoomMirageState(null);
        setActiveStakeState(null);
        activeStakeRef.current = null;
        setActiveGame(null);
      },
    );
  }, [buildInitialStakeForMatch, commitMultiplayerLaunch]);

  /**
   * Host-only (or Solo AI) launch of CHKOUN ? : L'Intrus (3–4 seats; auto-fills Comedy AI Bots up to 4 seats).
   */
  const startImpostor = useCallback(async (): Promise<void> => {
    const roster = roomPlayersRef.current;
    const isSolo = connectionModeRef.current === 'solo';
    const savedChar = loadGearPrefs().impostorChar;
    const participants =
      roster.length >= 1
        ? roster.slice(0, 4).map((slot, idx) => ({
            seat: slot.seat,
            name: slot.name,
            color: slot.color ?? ROOM_SEAT_COLOR_ORDER[idx],
            isAi: Boolean(slot.isAi || (isSolo && idx > 0)),
            character: slot.seat === localSeatRef.current ? savedChar : undefined,
          }))
        : [
            {
              seat: 0 as RoomSeatIndex,
              name: resolvePlayerNameForSeat(
                hostNameRef.current || playerNameRef.current,
                0,
                langRef.current,
              ),
              color: ROOM_SEAT_COLOR_ORDER[0],
              isAi: false,
              character: savedChar,
            },
          ];

    const initialState = createInitialImpostorState(participants, Date.now(), {
      lang: langRef.current,
    });
    const outcome = extractMatchOutcome('impostor', initialState);
    const initialStake = outcome
      ? buildInitialStakeForMatch('impostor', outcome.matchId, outcome.participantIds)
      : null;

    if (isSolo) {
      setRoomImpostorState(initialState);
      setActiveStakeState(initialStake);
      activeStakeRef.current = initialStake;
      setActiveGame('impostor');
      return;
    }
    if (!isActingHostRef.current || isStartingMatchRef.current) return;
    serviceRef.current?.armPendingLaunch('impostor', initialState.matchId, 8000);
    setRoomImpostorState(initialState);
    setActiveStakeState(initialStake);
    activeStakeRef.current = initialStake;
    setActiveGame('impostor');
    await commitMultiplayerLaunch(
      'startImpostor',
      () => serviceRef.current?.startImpostor(initialState, initialStake) ?? Promise.resolve(false),
      () => {
        setRoomImpostorState(null);
        setActiveStakeState(null);
        activeStakeRef.current = null;
        setActiveGame(null);
      },
    );
  }, [buildInitialStakeForMatch, commitMultiplayerLaunch]);

  /**
   * Host-only (or Solo) launch of La Galère / Agent 404 (Step 5 real-time Duo & Trio multiplayer sync).
   */
  const startOneBody = useCallback(
    async (
      mapChoice: OneBodyMapChoice = 'museum',
      options?: { bypassLockForTest?: boolean },
    ): Promise<void> => {
      const isSolo = connectionModeRef.current === 'solo';
      const completedMaps = getCompletedOneBodyMaps();
      const resolvedMapId =
        options?.bypassLockForTest && isValidOneBodyMapId(mapChoice)
          ? mapChoice
          : resolveUnlockedOneBodyMapId(mapChoice, completedMaps, null);
      if (isSolo) {
        const soloMatchId = `onebody-solo-${Date.now()}`;
        const initialStake = buildInitialStakeForMatch('onebody', soloMatchId, [
          getOneBodySeatKey(0),
        ]);
        soloOneBodyMapIdRef.current = resolvedMapId;
        setSoloOneBodyMapId(resolvedMapId);
        setRoomOneBodyState(null);
        setActiveStakeState(initialStake);
        activeStakeRef.current = initialStake;
        setActiveGame('onebody');
        return;
      }
      if (!isActingHostRef.current || isStartingMatchRef.current) return;
      const seatedIds = [...roomPlayersRef.current]
        .sort((a, b) => a.seat - b.seat)
        .map((slot) => getOneBodySeatKey(slot.seat));
      const playerIds = seatedIds.length > 0 ? seatedIds : [getOneBodySeatKey(0)];
      const nowMs = Date.now();
      const initialState = createInitialOneBodyState(playerIds, nowMs, Math.random, resolvedMapId);
      const initialAgent = createInitialAgentLiveDoc(
        initialState.matchId,
        getOneBodySeatKey(0),
        nowMs,
        resolvedMapId,
      );
      const initialStake = buildInitialStakeForMatch('onebody', initialState.matchId, playerIds);

      serviceRef.current?.armPendingLaunch('onebody', initialState.matchId, 8000);
      setRoomOneBodyState(initialState);
      setActiveStakeState(initialStake);
      activeStakeRef.current = initialStake;
      setActiveGame('onebody');
      await commitMultiplayerLaunch(
        'startOneBody',
        () =>
          serviceRef.current?.startOneBody(initialState, initialAgent, initialStake) ??
          Promise.resolve(false),
        () => {
          setRoomOneBodyState(null);
          setActiveStakeState(null);
          activeStakeRef.current = null;
          setActiveGame(null);
        },
      );
    },
    [buildInitialStakeForMatch, commitMultiplayerLaunch],
  );

  const startKitchen = useCallback(
    async (
      mapChoice: KitchenMapChoice = 'riad_kitchen',
      options?: { bypassLockForTest?: boolean },
    ): Promise<void> => {
      const isSolo = connectionModeRef.current === 'solo';
      const nowMs = Date.now();
      const matchId = createKitchenMatchId(nowMs);
      const startedAt = nowMs + Math.round(KITCHEN_READY_COUNTDOWN_SEC * 1000);
      const progression = getKitchenProgression();
      const resolvedMapId = resolveUnlockedKitchenMapId(mapChoice, progression, {
        bypassLockForTest: options?.bypassLockForTest,
      });
      const resolvedMap = getKitchenMap(resolvedMapId);

      if (isSolo) {
        const soloStake = buildInitialStakeForMatch('kitchen', matchId, [getKitchenSeatKey(0)]);
        setActiveKitchenMapId(resolvedMap.id);
        activeKitchenMapIdRef.current = resolvedMap.id;
        setRoomMatchId(matchId);
        setRoomStartedAt(startedAt);
        setActiveStakeState(soloStake);
        activeStakeRef.current = soloStake;
        setActiveGame('kitchen');
        return;
      }
      if (!isActingHostRef.current || isStartingMatchRef.current) return;

      const sortedSeats = [...roomPlayersRef.current].sort((a, b) => a.seat - b.seat);
      const seatedIds =
        sortedSeats.length > 0
          ? sortedSeats.map((slot) => getKitchenSeatKey(slot.seat))
          : [getKitchenSeatKey(0)];
      const isMultiplayerCoop = seatedIds.length >= 2;
      const initialStake = buildInitialStakeForMatch('kitchen', matchId, seatedIds);

      const initialWorldDoc = isMultiplayerCoop
        ? createInitialKitchenWorldSyncDoc({
            matchId,
            actingHostId: getKitchenSeatKey(0),
            playerIds: seatedIds,
            map: resolvedMap,
            nowMs,
          })
        : null;

      const initialChefDocs = isMultiplayerCoop
        ? sortedSeats.map((slot) =>
            createInitialKitchenChefDoc(
              matchId,
              getKitchenSeatKey(slot.seat),
              slot.seat,
              resolvedMap,
              sortedSeats.length,
              nowMs,
            ),
          )
        : null;

      const syncedStartEpoch = initialWorldDoc?.startedAt ?? startedAt;
      serviceRef.current?.armPendingLaunch('kitchen', matchId, 8000);
      setActiveKitchenMapId(resolvedMap.id);
      activeKitchenMapIdRef.current = resolvedMap.id;
      setRoomMatchId(matchId);
      setRoomStartedAt(syncedStartEpoch);
      setActiveStakeState(initialStake);
      activeStakeRef.current = initialStake;
      setActiveGame('kitchen');

      await commitMultiplayerLaunch(
        'startKitchen',
        () =>
          serviceRef.current?.startKitchen(
            matchId,
            initialWorldDoc,
            initialChefDocs,
            initialStake,
            resolvedMap.id,
            syncedStartEpoch,
          ) ?? Promise.resolve(false),
        () => {
          setRoomMatchId(null);
          setRoomStartedAt(null);
          setActiveStakeState(null);
          activeStakeRef.current = null;
          setActiveGame(null);
        },
      );
    },
    [buildInitialStakeForMatch, commitMultiplayerLaunch],
  );

  const rematchKitchen = useCallback(
    async (mapChoice?: KitchenMapChoice): Promise<void> => {
      const nowMs = Date.now();
      const matchId = createKitchenMatchId(nowMs);
      const startedAt = nowMs + Math.round(KITCHEN_READY_COUNTDOWN_SEC * 1000);
      const progression = getKitchenProgression();
      const chosen: KitchenMapChoice = mapChoice ?? activeKitchenMapIdRef.current;
      const resolvedMapId = resolveUnlockedKitchenMapId(chosen, progression, {
        avoidRepeatOf: chosen === 'random' ? activeKitchenMapIdRef.current : null,
      });
      const resolvedMap = getKitchenMap(resolvedMapId);

      if (connectionModeRef.current === 'solo') {
        const soloStake = buildInitialStakeForMatch('kitchen', matchId, [getKitchenSeatKey(0)]);
        setActiveKitchenMapId(resolvedMap.id);
        activeKitchenMapIdRef.current = resolvedMap.id;
        setRoomMatchId(matchId);
        setRoomStartedAt(startedAt);
        setActiveStakeState(soloStake);
        activeStakeRef.current = soloStake;
        return;
      }

      if (!isActingHostRef.current) return;
      const sortedSeats = [...roomPlayersRef.current].sort((a, b) => a.seat - b.seat);
      const seatedIds =
        sortedSeats.length > 0
          ? sortedSeats.map((slot) => getKitchenSeatKey(slot.seat))
          : [getKitchenSeatKey(0)];
      const isMultiplayerCoop = seatedIds.length >= 2;
      const nextStake = buildInitialStakeForMatch('kitchen', matchId, seatedIds);

      const nextWorldDoc = isMultiplayerCoop
        ? createInitialKitchenWorldSyncDoc({
            matchId,
            actingHostId: getKitchenSeatKey(0),
            playerIds: seatedIds,
            map: resolvedMap,
            nowMs,
          })
        : null;

      const nextChefDocs = isMultiplayerCoop
        ? sortedSeats.map((slot) =>
            createInitialKitchenChefDoc(
              matchId,
              getKitchenSeatKey(slot.seat),
              slot.seat,
              resolvedMap,
              sortedSeats.length,
              nowMs,
            ),
          )
        : null;

      setActiveKitchenMapId(resolvedMap.id);
      activeKitchenMapIdRef.current = resolvedMap.id;
      setRoomMatchId(matchId);
      setRoomStartedAt(startedAt);
      setActiveStakeState(nextStake);
      activeStakeRef.current = nextStake;
      try {
        await serviceRef.current?.rematchKitchen(
          matchId,
          startedAt,
          nextWorldDoc,
          nextChefDocs,
          nextStake,
          resolvedMap.id,
        );
      } catch (err) {
        console.warn('[TitritGames RoomContext] rematchKitchen failed:', err);
      }
    },
    [buildInitialStakeForMatch],
  );

  const patchOneBodyState = useCallback(
    async (fields: Record<string, unknown>, matchEnded?: boolean): Promise<void> => {
      if (connectionModeRef.current === 'solo') return;
      try {
        await serviceRef.current?.patchOneBodyState(fields, matchEnded);
      } catch (err) {
        console.warn('[TitritGames RoomContext] patchOneBodyState failed:', err);
      }
    },
    [],
  );

  const rematchOneBody = useCallback(
    async (mapChoice: OneBodyMapChoice = 'museum'): Promise<void> => {
      const completedMaps = getCompletedOneBodyMaps();
      if (connectionModeRef.current === 'solo') {
        const nextMapId = resolveUnlockedOneBodyMapId(
          mapChoice,
          completedMaps,
          soloOneBodyMapIdRef.current,
        );
        const soloMatchId = `onebody-solo-${Date.now()}`;
        const nextStake = buildInitialStakeForMatch('onebody', soloMatchId, [getOneBodySeatKey(0)]);
        soloOneBodyMapIdRef.current = nextMapId;
        setSoloOneBodyMapId(nextMapId);
        setActiveStakeState(nextStake);
        activeStakeRef.current = nextStake;
        return;
      }
      if (!isActingHostRef.current) return;
      const seatedIds = [...roomPlayersRef.current]
        .sort((a, b) => a.seat - b.seat)
        .map((slot) => getOneBodySeatKey(slot.seat));
      const playerIds = seatedIds.length > 0 ? seatedIds : [getOneBodySeatKey(0)];
      const nowMs = Date.now();
      const prevMapId = roomOneBodyStateRef.current?.mapId ?? null;
      const nextMapId = resolveUnlockedOneBodyMapId(mapChoice, completedMaps, prevMapId);
      const nextState = createInitialOneBodyState(playerIds, nowMs, Math.random, nextMapId);
      const nextAgent = createInitialAgentLiveDoc(
        nextState.matchId,
        getOneBodySeatKey(0),
        nowMs,
        nextMapId,
      );
      const nextStake = buildInitialStakeForMatch('onebody', nextState.matchId, playerIds);
      setRoomOneBodyState(nextState);
      setActiveStakeState(nextStake);
      activeStakeRef.current = nextStake;
      try {
        await serviceRef.current?.rematchOneBody(nextState, nextAgent, nextStake);
      } catch (err) {
        console.warn('[TitritGames RoomContext] rematchOneBody failed:', err);
      }
    },
    [buildInitialStakeForMatch],
  );

  const reportSoloOneBodyOutcome = useCallback(
    (params: {
      matchId: string;
      outcome: 'victory' | 'defeat';
      grade: 'S' | 'A' | 'B' | 'C' | null;
      timeLeftSec: number;
    }): void => {
      if (connectionModeRef.current !== 'solo') return;
      const localPlayerId = getOneBodySeatKey(0);
      const isVictory = params.outcome === 'victory';

      // 1. Settle local stake/reward idempotently once per matchId
      const currentStake = activeStakeRef.current;
      if (currentStake && currentStake.gameKey === 'onebody') {
        const stakeToSettle =
          currentStake.matchId === params.matchId
            ? currentStake
            : { ...currentStake, matchId: params.matchId };
        const settled = settleActiveMatchStake(
          stakeToSettle,
          isVictory ? [localPlayerId] : [],
          { heistGrade: params.grade },
        );
        if (settled.settledNow) {
          activeStakeRef.current = settled.stake;
          setActiveStakeState(settled.stake);
        }
        const res = creditMatchPayoutForPlayer(
          walletStateRef.current,
          settled.stake,
          localPlayerId,
        );
        if (res.wallet !== walletStateRef.current) {
          walletStateRef.current = res.wallet;
          setWalletState(res.wallet);
          savePersistedWallet(res.wallet);
        }
        if (res.credited && res.amount > 0) {
          casinoAudio.playPotWinCascade(res.amount);
        }
      }

      // 2. Record Solo heist into local Scoreboard idempotently once per matchId
      const hostSlot = roomPlayersRef.current.find((p) => p.seat === 0);
      const currentStore = loadScoreboardStore();
      const recorded = recordMatchScoreboardResult(currentStore, {
        matchId: params.matchId,
        gameKey: 'onebody',
        participants: [
          {
            id: localPlayerId,
            seat: 0,
            name: hostSlot?.name ?? 'Player 1',
          },
        ],
        winnerIds: isVictory ? [localPlayerId] : [],
        heistMeta: {
          grade: isVictory ? params.grade : null,
          timeLeftSec: isVictory ? Math.max(0, Math.round(params.timeLeftSec)) : 0,
        },
      });
      if (recorded.recorded) {
        saveScoreboardStore(recorded.store);
      }
    },
    [],
  );

  const reportKitchenShiftOutcome = useCallback(
    (params: {
      matchId: string;
      starsEarned: 0 | 1 | 2 | 3;
      score: number;
      dishesServed: number;
      participantIds?: readonly string[];
    }): number => {
      const mode = connectionModeRef.current;
      if (mode === 'idle') return 0;

      const safeMatchId = params.matchId.trim();
      if (!safeMatchId) return 0;

      const localPlayerId = seatToPlayerId(localSeatRef.current);
      const isSuccess = params.starsEarned >= 1;
      const roster = roomPlayersRef.current;

      const participants: { id: string; seat: number; name: string }[] =
        mode === 'solo'
          ? [
              {
                id: seatToPlayerId(0),
                seat: 0,
                name: roster.find((p) => p.seat === 0)?.name ?? hostNameRef.current ?? 'Player 1',
              },
            ]
          : (() => {
              const humans = roster.filter((p) => !p.isAi).sort((a, b) => a.seat - b.seat);
              if (humans.length > 0) {
                return humans.map((slot) => ({
                  id: seatToPlayerId(slot.seat),
                  seat: slot.seat,
                  name: slot.name,
                }));
              }
              return [
                {
                  id: localPlayerId,
                  seat: localSeatRef.current,
                  name: hostNameRef.current || 'Player 1',
                },
              ];
            })();

      const participantIds =
        params.participantIds && params.participantIds.length > 0
          ? [...params.participantIds]
          : participants.map((p) => p.id);

      let resolvedPayout = 0;

      // 1. Acting Host / Solo settles VIP coin stake + Free Mode tip bonus idempotently once per matchId
      const currentStake = activeStakeRef.current;
      const isAuthoritativeSettler = mode === 'solo' || isActingHostRef.current;
      if (isAuthoritativeSettler) {
        const baseStake =
          currentStake && currentStake.gameKey === 'kitchen'
            ? currentStake.matchId === safeMatchId
              ? currentStake
              : { ...currentStake, matchId: safeMatchId, participantIds }
            : createActiveMatchStake({
                matchId: safeMatchId,
                gameKey: 'kitchen',
                entryBet: 0,
                participantIds,
              });

        const settled = settleActiveMatchStake(
          baseStake,
          isSuccess ? baseStake.participantIds : [],
          { kitchenStars: params.starsEarned },
        );

        if (settled.settledNow) {
          activeStakeRef.current = settled.stake;
          setActiveStakeState(settled.stake);
          if (isActingHostRef.current) {
            void serviceRef.current?.finishKitchenShift(settled.stake).catch(() => {});
          }
        }

        const res = creditMatchPayoutForPlayer(
          walletStateRef.current,
          settled.stake,
          localPlayerId,
        );
        if (res.wallet !== walletStateRef.current) {
          walletStateRef.current = res.wallet;
          setWalletState(res.wallet);
          savePersistedWallet(res.wallet);
          if (mode === 'p2p-host' || mode === 'p2p-guest') {
            serviceRef.current?.syncLocalCoins(res.wallet.coins);
          }
        }
        resolvedPayout = settled.stake.payouts?.[localPlayerId] ?? res.amount ?? 0;
      } else if (currentStake && currentStake.gameKey === 'kitchen') {
        resolvedPayout =
          currentStake.payouts?.[localPlayerId] ??
          computeKitchenCoopPayout(currentStake.entryBet, params.starsEarned);
      } else {
        resolvedPayout = computeKitchenCoopPayout(0, params.starsEarned);
      }

      // 2. Record cooperative Kitchen shift once per matchId in Scoreboard
      const currentStore = loadScoreboardStore();
      const recorded = recordMatchScoreboardResult(currentStore, {
        matchId: safeMatchId,
        gameKey: 'kitchen',
        participants,
        winnerIds: isSuccess ? participants.map((p) => p.id) : [],
        kitchenMeta: {
          stars: params.starsEarned,
          score: Math.max(0, Math.round(params.score)),
          dishesServed: Math.max(0, Math.round(params.dishesServed)),
        },
      });
      if (recorded.recorded) {
        saveScoreboardStore(recorded.store);
      }

      // 3. Single-writer atomic Firestore sessionScores award (Acting Host only)
      if (isActingHostRef.current && params.starsEarned > 0) {
        const deltas: Record<string, number> = {};
        for (const p of participants) {
          const slot = roster.find((r) => r.seat === p.seat);
          if (slot && !slot.isAi) {
            deltas[getCanonicalPlayerKey(slot)] = params.starsEarned;
          }
        }
        if (Object.keys(deltas).length > 0) {
          void serviceRef.current?.awardMatchSessionPoints(safeMatchId, deltas).catch(() => {});
        }
      }

      return resolvedPayout;
    },
    [],
  );

  /**
   * Host-only launch of 8-Ball Pool (2 active seats; seats 2 & 3 spectate live & can swap on rematch).
   */
  const startPool = useCallback(async (options?: Partial<PoolLaunchOptions>): Promise<void> => {
    const isSolo = connectionModeRef.current === 'solo';
    const roster = roomPlayersRef.current;

    const pickParticipant = (
      seat: RoomSeatIndex,
      fallbackIdx: 0 | 1,
    ): { seat: RoomSeatIndex; name: string; isAi?: boolean } => {
      const slot = roster.find((p) => p.seat === seat);
      if (slot) {
        return {
          seat: slot.seat,
          name: slot.name,
          isAi: Boolean(slot.isAi),
        };
      }
      if (fallbackIdx === 0) {
        return {
          seat: 0,
          name: resolvePlayerNameForSeat(hostNameRef.current, 0, langRef.current),
          isAi: false,
        };
      }
      return {
        seat: 1,
        name: isSolo
          ? getDefaultAiName(0, langRef.current)
          : resolvePlayerNameForSeat(guestNameRef.current, 1, langRef.current),
        isAi: isSolo,
      };
    };

    const seatA: RoomSeatIndex = options?.playerSeats?.[0] ?? roster[0]?.seat ?? 0;
    const seatB: RoomSeatIndex = options?.playerSeats?.[1] ?? roster[1]?.seat ?? 1;
    const defaultQueue = roster
      .filter((p) => p.seat !== seatA && p.seat !== seatB)
      .map((p) => String(p.seat));

    const launchOpts: PoolLaunchOptions = {
      guideEnabled: options?.guideEnabled ?? true,
      tableSkin: options?.tableSkin ?? 'classic',
      shotClockEnabled: options?.shotClockEnabled ?? !isSolo,
      callPocketEnabled: options?.callPocketEnabled ?? false,
      playerSeats: [seatA, seatB],
      queue: options?.queue ?? defaultQueue,
    };

    const participants: [
      { seat: RoomSeatIndex; name: string; isAi?: boolean },
      { seat: RoomSeatIndex; name: string; isAi?: boolean },
    ] = [pickParticipant(seatA, 0), pickParticipant(seatB, 1)];

    const initialState = createInitialPoolState(participants, launchOpts, Date.now());
    const outcome = extractMatchOutcome('pool', initialState);
    const initialStake = outcome
      ? buildInitialStakeForMatch('pool', outcome.matchId, outcome.participantIds)
      : null;

    if (isSolo) {
      setRoomPoolState(initialState);
      setActiveStakeState(initialStake);
      activeStakeRef.current = initialStake;
      setActiveGame('pool');
      return;
    }
    if (!isActingHostRef.current || isStartingMatchRef.current) return;
    serviceRef.current?.armPendingLaunch('pool', initialState.matchId, 8000);
    setRoomPoolState(initialState);
    setActiveStakeState(initialStake);
    activeStakeRef.current = initialStake;
    setActiveGame('pool');
    await commitMultiplayerLaunch(
      'startPool',
      () => serviceRef.current?.startPool(initialState, initialStake) ?? Promise.resolve(false),
      () => {
        setRoomPoolState(null);
        setActiveStakeState(null);
        activeStakeRef.current = null;
        setActiveGame(null);
      },
    );
  }, [buildInitialStakeForMatch, commitMultiplayerLaunch]);

  /**
   * Host-only (or Solo AI) launch of Moroccan "Hez 2" (2, 3, or 4 players).
   */
  const startHez2 = useCallback(
    async (soloBotsOverride?: AiOpponentCount, stakeOverride?: StakeTier): Promise<void> => {
      const isSolo = connectionModeRef.current === 'solo';
      const roster = roomPlayersRef.current;
      if (stakeOverride !== undefined) {
        selectedStakeRef.current = stakeOverride;
        setSelectedStakeState(stakeOverride);
      }

    const participants = (() => {
      if (isSolo && soloBotsOverride) {
        const bots: AiOpponentCount = soloBotsOverride === 3 ? 3 : soloBotsOverride === 2 ? 2 : 1;
        setAiOpponentCountState(bots);
        aiOpponentCountRef.current = bots;
        const list = [
          {
            seat: 0 as RoomSeatIndex,
            name: resolvePlayerNameForSeat(
              hostNameRef.current || playerNameRef.current,
              0,
              langRef.current,
            ),
            color: ROOM_SEAT_COLOR_ORDER[0],
            isAi: false,
          },
        ];
        for (let i = 1; i <= bots; i += 1) {
          const seat = i as RoomSeatIndex;
          list.push({
            seat,
            name: getDefaultAiName(i - 1, langRef.current),
            color: ROOM_SEAT_COLOR_ORDER[seat],
            isAi: true,
          });
        }
        return list;
      }

      if (roster.length >= 2) {
        return roster.slice(0, 4).map((slot, idx) => ({
          seat: slot.seat,
          name: slot.name,
          color: slot.color ?? ROOM_SEAT_COLOR_ORDER[idx],
          isAi: Boolean(slot.isAi || (isSolo && idx > 0)),
        }));
      }

      return [
        {
          seat: 0 as RoomSeatIndex,
          name: resolvePlayerNameForSeat(
            hostNameRef.current || playerNameRef.current,
            0,
            langRef.current,
          ),
          color: ROOM_SEAT_COLOR_ORDER[0],
          isAi: false,
        },
        {
          seat: 1 as RoomSeatIndex,
          name: isSolo
            ? getDefaultAiName(0, langRef.current)
            : resolvePlayerNameForSeat(guestNameRef.current, 1, langRef.current),
          color: ROOM_SEAT_COLOR_ORDER[1],
          isAi: isSolo,
        },
      ];
    })();

    const initialState = createInitialHez2State(participants, Date.now());
    const outcome = extractMatchOutcome('hez2', initialState);
    const initialStake = outcome
      ? buildInitialStakeForMatch('hez2', outcome.matchId, outcome.participantIds, stakeOverride)
      : null;

    if (isSolo) {
      setRoomHez2State(initialState);
      setActiveStakeState(initialStake);
      activeStakeRef.current = initialStake;
      setActiveGame('hez2');
      return;
    }
    if (!isActingHostRef.current || isStartingMatchRef.current) return;
    serviceRef.current?.armPendingLaunch('hez2', initialState.matchId, 8000);
    setRoomHez2State(initialState);
    setActiveStakeState(initialStake);
    activeStakeRef.current = initialStake;
    setActiveGame('hez2');
    await commitMultiplayerLaunch(
      'startHez2',
      () => serviceRef.current?.startHez2(initialState, initialStake) ?? Promise.resolve(false),
      () => {
        setRoomHez2State(null);
        setActiveStakeState(null);
        activeStakeRef.current = null;
        setActiveGame(null);
      },
    );
  }, [buildInitialStakeForMatch, commitMultiplayerLaunch]);

  const returnToRoomMenu = useCallback(async (): Promise<void> => {
    if (connectionModeRef.current === 'solo') {
      setRoomGameState(null);
      setRoomMonopolyState(null);
      setRoomMirageState(null);
      setRoomPoolState(null);
      setRoomHez2State(null);
      setRoomImpostorState(null);
      setRoomOneBodyState(null);
      setRoomMatchId(null);
      setRoomStartedAt(null);
      setActiveStakeState(null);
      activeStakeRef.current = null;
      setActiveGame(null);
      return;
    }
    if (!isActingHostRef.current) return;
    setRoomGameState(null);
    setRoomMonopolyState(null);
    setRoomMirageState(null);
    setRoomPoolState(null);
    setRoomHez2State(null);
    setRoomImpostorState(null);
    setRoomOneBodyState(null);
    setRoomMatchId(null);
    setRoomStartedAt(null);
    setActiveStakeState(null);
    activeStakeRef.current = null;
    setReadyMap({});
    setActiveGame(null);
    try {
      await serviceRef.current?.returnToRoomMenu();
    } catch (err) {
      console.warn('[TitritGames RoomContext] returnToRoomMenu failed:', err);
    }
  }, []);

  const toggleLocalReady = useCallback(async (): Promise<void> => {
    if (connectionModeRef.current === 'solo') return;
    const pid = stablePlayerIdRef.current;
    const nextReady = !Boolean(readyMap[pid]);
    setReadyMap((prev) => ({ ...prev, [pid]: nextReady }));
    try {
      await serviceRef.current?.togglePlayerReady(pid, nextReady);
    } catch (err) {
      console.warn('[TitritGames RoomContext] toggleLocalReady failed:', err);
    }
  }, [readyMap]);

  const setSelectedLobbyGame = useCallback(async (game: Exclude<ActiveGame, null>): Promise<void> => {
    setSelectedLobbyGameState(game);
    if (!isActingHostRef.current) return;
    setReadyMap({});
    try {
      await serviceRef.current?.syncSelectedLobbyGame(game);
    } catch (err) {
      console.warn('[TitritGames RoomContext] setSelectedLobbyGame failed:', err);
    }
  }, []);

  const togglePoolAimVote = useCallback(async (): Promise<void> => {
    const pid = stablePlayerIdRef.current;
    const nextVote = !Boolean(poolAimVotes[pid]);
    setPoolAimVotes((prev) => ({ ...prev, [pid]: nextVote }));
    if (connectionModeRef.current === 'solo') return;
    try {
      await serviceRef.current?.togglePoolAimVote(pid, nextVote);
    } catch (err) {
      console.warn('[TitritGames RoomContext] togglePoolAimVote failed:', err);
    }
  }, [poolAimVotes]);

  const resetRoomSessionScores = useCallback(async (): Promise<void> => {
    if (!isActingHostRef.current) return;
    try {
      await serviceRef.current?.resetSessionScores();
    } catch (err) {
      console.warn('[TitritGames RoomContext] resetRoomSessionScores failed:', err);
    }
  }, []);

  const setDiceCount = useCallback((count: ParchisiDiceCount): void => {
    if (activeGameRef.current === 'parcheesi') return;
    const safe: ParchisiDiceCount = count === 1 ? 1 : 2;
    setDiceCountState(safe);
    if (isActingHostRef.current) {
      serviceRef.current?.syncDiceCount(safe);
    }
  }, []);

  const setGameMode = useCallback((mode: ParchisiMode): void => {
    if (activeGameRef.current === 'parcheesi') return;
    const safe: ParchisiMode =
      mode === '4p' || mode === '3p' || mode === '2p' ? mode : '1v1';
    setGameModeState(safe);
    if (isActingHostRef.current) {
      serviceRef.current?.syncGameMode(safe);
    }
  }, []);

  const commitRoomGameState = useCallback(
    async (state: ParchisiState, scores?: Record<string, number>): Promise<void> => {
      setRoomGameState(state);
      if (!isActingHostRef.current) return;
      try {
        await serviceRef.current?.updateGameState(state, scores);
      } catch (err) {
        console.warn('[TitritGames RoomContext] commitRoomGameState failed:', err);
      }
    },
    [],
  );

  const commitMonopolyState = useCallback(
    async (state: MonopolyState, scores?: Record<string, number>): Promise<void> => {
      setRoomMonopolyState(state);
      if (!isActingHostRef.current) return;
      try {
        await serviceRef.current?.updateMonopolyState(state, scores);
      } catch (err) {
        console.warn('[TitritGames RoomContext] commitMonopolyState failed:', err);
      }
    },
    [],
  );

  const commitMirageState = useCallback(
    async (state: MirageState, scores?: Record<string, number>): Promise<void> => {
      setRoomMirageState(state);
      if (!isActingHostRef.current) return;
      try {
        await serviceRef.current?.updateMirageState(state, scores);
      } catch (err) {
        console.warn('[TitritGames RoomContext] commitMirageState failed:', err);
      }
    },
    [],
  );

  const transactMirageState = useCallback(
    async (
      expectedMatchId: string,
      expectedTurnVersion: number,
      computeNext: (current: MirageState) => MirageState | null,
      scores?: Record<string, number>,
    ): Promise<MirageState | null> => {
      if (!isActingHostRef.current) {
        let applied: MirageState | null = null;
        setRoomMirageState((prev) => {
          if (!prev || prev.matchId !== expectedMatchId || prev.turnVersion !== expectedTurnVersion) {
            return prev;
          }
          const next = computeNext(prev);
          if (!next) return prev;
          applied = next;
          return next;
        });
        return applied;
      }
      try {
        const committed = await serviceRef.current?.transactMirageState(
          expectedMatchId,
          expectedTurnVersion,
          computeNext,
          scores,
        );
        if (committed) {
          setRoomMirageState(committed);
        }
        return committed ?? null;
      } catch (err) {
        console.warn('[TitritGames RoomContext] transactMirageState failed:', err);
        return null;
      }
    },
    [],
  );

  const commitImpostorState = useCallback(
    async (state: ImpostorState, scores?: Record<string, number>): Promise<void> => {
      setRoomImpostorState(state);
      if (!isActingHostRef.current) return;
      try {
        await serviceRef.current?.updateImpostorState(state, scores);
      } catch (err) {
        console.warn('[TitritGames RoomContext] commitImpostorState failed:', err);
      }
    },
    [],
  );

  const transactImpostorState = useCallback(
    async (
      expectedMatchId: string,
      expectedTurnVersion: number,
      computeNext: (current: ImpostorState) => ImpostorState | null,
      scores?: Record<string, number>,
    ): Promise<ImpostorState | null> => {
      if (!isActingHostRef.current) {
        let applied: ImpostorState | null = null;
        setRoomImpostorState((prev) => {
          if (!prev || prev.matchId !== expectedMatchId || prev.turnVersion !== expectedTurnVersion) {
            return prev;
          }
          const next = computeNext(prev);
          if (!next) return prev;
          applied = next;
          return next;
        });
        return applied;
      }
      try {
        const committed = await serviceRef.current?.transactImpostorState(
          expectedMatchId,
          expectedTurnVersion,
          computeNext,
          scores,
        );
        if (committed) {
          setRoomImpostorState(committed);
        }
        return committed ?? null;
      } catch (err) {
        console.warn('[TitritGames RoomContext] transactImpostorState failed:', err);
        return null;
      }
    },
    [],
  );

  const commitPoolState = useCallback(
    async (state: PoolState, scores?: Record<string, number>): Promise<void> => {
      setRoomPoolState((prev) => {
        if (prev && prev.matchId === state.matchId) {
          if (state.stateVersion < prev.stateVersion) return prev;
          if (state.stateVersion === prev.stateVersion && state.shotCount < prev.shotCount) {
            return prev;
          }
        }
        return state;
      });
      if (connectionModeRef.current !== 'p2p-host' && connectionModeRef.current !== 'p2p-guest') {
        return;
      }
      try {
        await serviceRef.current?.updatePoolState(state, scores);
      } catch (err) {
        console.warn('[TitritGames RoomContext] commitPoolState failed:', err);
      }
    },
    [],
  );

  const commitHez2State = useCallback(
    async (state: Hez2State, scores?: Record<string, number>): Promise<void> => {
      setRoomHez2State(state);
      if (!isActingHostRef.current) return;
      try {
        await serviceRef.current?.updateHez2State(state, scores);
      } catch (err) {
        console.warn('[TitritGames RoomContext] commitHez2State failed:', err);
      }
    },
    [],
  );

  const appendSoloBotChatMessage = useCallback(
    (seat: RoomSeatIndex, senderName: string, text: string): void => {
      if (connectionModeRef.current !== 'solo') return;
      const trimmed = text.trim().slice(0, 280);
      if (!trimmed) return;
      const now = Date.now();
      setChatMessages((prev) => [
        ...prev.slice(-119),
        {
          id: `solo-bot-${seat}-${now}-${Math.random().toString(36).slice(2, 5)}`,
          sender: 'guest',
          senderSeat: seat,
          senderName,
          text: trimmed,
          kind: 'text',
          createdAtMs: now,
        },
      ]);
      if (!chatOpenRef.current) {
        setUnreadChatCount((u) => Math.min(99, u + 1));
      }
    },
    [],
  );

  const toggleMic = useCallback((): void => {
    audioManager.unlock();
    void unlockRemoteAudio();

    const liveAudioTracks =
      localStreamRef.current?.getAudioTracks().filter((track) => track.readyState === 'live') ?? [];
    if (!localStreamRef.current || liveAudioTracks.length === 0) {
      void requestLocalAudio();
      setMicMuted(false);
      audioManager.updatePrefs({ micMuted: false });
      serviceRef.current?.syncMicMuted(false);
      return;
    }
    setMicMuted((prev) => {
      const next = !prev;
      // Instant mute: ONLY toggles track.enabled — NEVER stops tracks or recreates PeerConnections
      liveAudioTracks.forEach((track) => {
        track.enabled = !next;
      });
      audioManager.updatePrefs({ micMuted: next });
      serviceRef.current?.syncMicMuted(next);
      return next;
    });
  }, [requestLocalAudio, unlockRemoteAudio]);

  const sendChatMessage = useCallback(async (text: string): Promise<void> => {
    const trimmed = text.trim().slice(0, 280);
    if (!trimmed) return;

    if (connectionModeRef.current === 'solo') {
      const now = Date.now();
      const myMsg: RoomChatMessage = {
        id: `solo-u-${now}-${Math.random().toString(36).slice(2, 6)}`,
        sender: 'host',
        senderSeat: 0,
        senderName: sanitizePlayerName(
          playerNameRef.current,
          resolvePlayerNameForSeat('', 0, langRef.current),
        ),
        text: trimmed,
        kind: 'text',
        createdAtMs: now,
      };
      setChatMessages((prev) => [...prev.slice(-119), myMsg]);
      window.setTimeout(() => {
        if (connectionModeRef.current !== 'solo') return;
        const replies = getSoloAiReplies(langRef.current);
        const replyText = replies[Math.floor(Math.random() * replies.length)];
        const aiSeat = (1 + Math.floor(Math.random() * aiOpponentCountRef.current)) as RoomSeatIndex;
        setChatMessages((prev) => [
          ...prev.slice(-119),
          {
            id: `solo-ai-${Date.now()}`,
            sender: 'guest',
            senderSeat: aiSeat,
            senderName: getDefaultAiName(aiSeat, langRef.current),
            text: replyText,
            kind: 'text',
            createdAtMs: Date.now(),
          },
        ]);
      }, 650);
      return;
    }

    try {
      await serviceRef.current?.sendChatMessage(trimmed, 'text');
    } catch (err) {
      console.warn('[TitritGames RoomContext] sendChatMessage failed:', err);
    }
  }, []);

  const sendQuickReaction = useCallback(
    async (emoji: QuickReactionEmoji): Promise<void> => {
      const myName = sanitizePlayerName(
        playerNameRef.current,
        resolvePlayerNameForSeat('', localSeatRef.current, langRef.current),
      );
      if (connectionModeRef.current === 'solo') {
        spawnFloatingReaction(emoji, myName);
        setChatMessages((prev) => [
          ...prev.slice(-119),
          {
            id: `solo-r-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            sender: 'host',
            senderSeat: 0,
            senderName: myName,
            text: emoji,
            kind: 'reaction',
            createdAtMs: Date.now(),
          },
        ]);
        return;
      }

      try {
        await serviceRef.current?.sendChatMessage(emoji, 'reaction');
      } catch (err) {
        console.warn('[TitritGames RoomContext] sendQuickReaction failed:', err);
      }
    },
    [spawnFloatingReaction],
  );

  const sendRoomReaction = useCallback(
    async (
      kind: RoomReactionKind,
      item: string,
      targetSeat?: RoomSeatIndex,
    ): Promise<boolean> => {
      const now = Date.now();
      if (!canSendReactionNow(lastReactionSentAtRef.current, now, REACTION_COOLDOWN_MS)) {
        return false;
      }

      lastReactionSentAtRef.current = now;
      setReactionCooldownActive(true);
      if (reactionCooldownTimerRef.current !== null) {
        window.clearTimeout(reactionCooldownTimerRef.current);
      }
      reactionCooldownTimerRef.current = window.setTimeout(() => {
        reactionCooldownTimerRef.current = null;
        setReactionCooldownActive(false);
      }, REACTION_COOLDOWN_MS);

      const event = createReactionEvent({
        kind,
        item,
        fromSeat: localSeatRef.current,
        targetSeat,
        nowMs: now,
      });

      seenReactionIdsRef.current.add(event.id);
      setLatestReaction(event);

      if (connectionModeRef.current === 'p2p-host' || connectionModeRef.current === 'p2p-guest') {
        try {
          await serviceRef.current?.sendRoomReaction(event);
        } catch (err) {
          console.warn('[TitritGames RoomContext] sendRoomReaction failed:', err);
        }
      }
      return true;
    },
    [],
  );

  const sendData = useCallback((msg: PeerMessage): void => {
    if (!msg) return;
    try {
      serviceRef.current?.sendData(msg);
    } catch (err) {
      console.warn('[TitritGames RoomContext] Safe sendData guard caught error:', err);
    }
  }, []);

  const onData = useCallback((handler: (msg: PeerMessage) => void): (() => void) => {
    if (typeof handler !== 'function') return () => {};
    dataSubscribersRef.current.add(handler);
    return () => {
      dataSubscribersRef.current.delete(handler);
    };
  }, []);

  const recordParchisiVictory = useCallback(() => {
    setParcheesiWins((w) => w + 1);
  }, []);

  const recordMonopolyVictory = useCallback(() => {
    setMonopolyWins((w) => w + 1);
  }, []);

  const recordMirageVictory = useCallback(() => {
    setMirageWins((w) => w + 1);
  }, []);

  const recordPoolVictory = useCallback(() => {
    setPoolWins((w) => w + 1);
  }, []);

  const recordHez2Victory = useCallback(() => {
    setHez2Wins((w) => w + 1);
  }, []);

  const recordImpostorVictory = useCallback(() => {
    setImpostorWins((w) => w + 1);
  }, []);

  // Auto-Reconnect from `localStorage` / `sessionStorage` on mount (never wipes session on transient mobile network drops)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart')) return;

    const saved = loadPersistedRoomSession();
    if (!saved) return;

    const urlRoom = params.get('room') ? normalizeRoomCode(params.get('room')!) : '';
    if (urlRoom && urlRoom !== saved.roomCode) return;

    let cancelled = false;
    let retryTimer: number | null = null;
    let retryBound = false;
    const savedSeat: RoomSeatIndex = saved.seatIndex ?? (saved.role === 'host' ? 0 : 1);
    setIsRestoringSession(true);
    setPlayerNameState(saved.playerName);
    setRole(saved.role);
    setLocalSeat(savedSeat);
    localSeatRef.current = savedSeat;
    setRoomCode(saved.roomCode);
    setConnectionMode(saved.role === 'host' ? 'p2p-host' : 'p2p-guest');

    const svc = ensureService();
    void requestLocalAudio();

    const cleanupRetryListeners = () => {
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
        retryTimer = null;
      }
      if (retryBound) {
        retryBound = false;
        window.removeEventListener('online', handleReconnectTrigger);
        document.removeEventListener('visibilitychange', handleVisibilityReconnect);
      }
    };

    const handleVisibilityReconnect = () => {
      if (document.visibilityState === 'visible') {
        void attemptResume();
      }
    };

    const handleReconnectTrigger = () => {
      void attemptResume();
    };

    const attemptResume = async () => {
      if (cancelled) return;
      const status = await svc.resumeSessionWithStatus(
        saved.roomCode,
        saved.role,
        saved.playerName,
        localStreamRef.current,
        micMutedRef.current,
        savedSeat,
        diceSkinRef.current,
        walletStateRef.current.coins,
        stablePlayerIdRef.current,
      );
      if (cancelled) return;
      if (status === 'restored') {
        cleanupRetryListeners();
        setIsOfflineReconnecting(false);
        setIsRestoringSession(false);
        return;
      }
      if (status === 'closed') {
        cleanupRetryListeners();
        clearPersistedRoomSession();
        setConnectionMode('idle');
        setConnectionStatus('disconnected');
        setRoomCode('');
        setIsOfflineReconnecting(false);
        setIsRestoringSession(false);
        return;
      }
      // Transient offline / 4G drop: keep activeRoomCode persisted and auto-retry seamlessly!
      setIsOfflineReconnecting(true);
      setIsRestoringSession(false);
      if (!retryBound) {
        retryBound = true;
        window.addEventListener('online', handleReconnectTrigger);
        document.addEventListener('visibilitychange', handleVisibilityReconnect);
      }
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
      }
      retryTimer = window.setTimeout(() => {
        retryTimer = null;
        if (!cancelled && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
          void attemptResume();
        }
      }, 4000);
    };

    void attemptResume();

    return () => {
      cancelled = true;
      cleanupRetryListeners();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Forgiving 15s presence heartbeat & non-destructive network recovery while in a multiplayer room.
  // Pauses gently when tab hidden; refreshes snapshot & voice softly on foreground/online; NEVER kicks!
  useEffect(() => {
    if (!inDuoRoom || !roomCode || typeof window === 'undefined') return;
    const pid = stablePlayerIdRef.current;

    const sendBeat = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      serviceRef.current?.sendPresenceHeartbeat(pid, Date.now());
    };

    setIsOfflineReconnecting(typeof navigator !== 'undefined' ? navigator.onLine === false : false);
    sendBeat();
    const timerId = window.setInterval(sendBeat, PRESENCE_HEARTBEAT_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        sendBeat();
        void serviceRef.current?.syncLatestRoomSnapshot();
        void refreshVoiceAudio();
      }
    };
    const handleOffline = () => {
      setIsOfflineReconnecting(true);
    };
    const handleOnline = () => {
      setIsOfflineReconnecting(false);
      sendBeat();
      void serviceRef.current?.syncLatestRoomSnapshot();
      void refreshVoiceAudio();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      window.clearInterval(timerId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [inDuoRoom, roomCode, refreshVoiceAudio]);

  // Dynamic Host Failover & Automatic Original Admin Restoration (3s monitor):
  // - If current acting host has been offline > 12s, lowest-seat online human takes over `hostId` atomically.
  // - When `originalHostId` comes back online, cleanly restores `hostId = originalHostId` without interrupting active games.
  useEffect(() => {
    if (!inDuoRoom || !roomCode || typeof window === 'undefined') return;

    const evaluate = () => {
      if (failoverInFlightRef.current) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const decision = evaluateHostFailover({
        players: roomPlayersRef.current,
        presence: roomPresence,
        originalHostId,
        activeHostId,
        localPlayerId,
        nowMs: Date.now(),
      });
      if (decision.action === 'promote') {
        failoverInFlightRef.current = true;
        void serviceRef.current
          ?.tryPromoteActingHost(localPlayerId, Date.now())
          .catch(() => {})
          .finally(() => {
            failoverInFlightRef.current = false;
          });
      } else if (decision.action === 'restore') {
        failoverInFlightRef.current = true;
        void serviceRef.current
          ?.tryRestoreOriginalHost(originalHostId)
          .catch(() => {})
          .finally(() => {
            failoverInFlightRef.current = false;
          });
      }
    };

    evaluate();
    const timer = window.setInterval(evaluate, 3000);
    return () => {
      window.clearInterval(timer);
    };
  }, [inDuoRoom, roomCode, roomPresence, originalHostId, activeHostId, localPlayerId]);

  // ============================================================================
  // Luxury VIP Casino Betting Lifecycle (strictly isolated from WebRTC Voice)
  // ============================================================================

  // 1. Auto-clamp selectedStake when returning to Room Menu if balance dropped below tier
  useEffect(() => {
    if (activeGame !== null) return;
    if (connectionMode !== 'solo' && !isHost) return;
    const clamped = clampStakeToAffordable(selectedStakeRef.current, walletState.coins);
    if (clamped !== selectedStakeRef.current) {
      setSelectedStakeState(clamped);
      selectedStakeRef.current = clamped;
      if (isHost) {
        serviceRef.current?.syncSelectedStake(clamped);
      }
    }
  }, [activeGame, connectionMode, isHost, walletState.coins]);

  // 2. Create fresh ActiveMatchStake when an in-game Rematch starts (new matchId)
  useEffect(() => {
    if (connectionMode !== 'solo' && !isHost) return;
    if (!activeGame || activeGame === 'kitchen') return;

    const currentState =
      activeGame === 'parcheesi'
        ? roomGameState
        : activeGame === 'monopoly'
          ? roomMonopolyState
          : activeGame === 'mirage'
            ? roomMirageState
            : activeGame === 'pool'
              ? roomPoolState
              : activeGame === 'impostor'
                ? roomImpostorState
                : activeGame === 'onebody'
                  ? roomOneBodyState
                  : roomHez2State;

    const outcome = extractMatchOutcome(activeGame, currentState);
    if (!outcome || !outcome.matchId) return;

    if (activeStakeRef.current?.matchId === outcome.matchId) return;

    const nextStake = buildInitialStakeForMatch(
      activeGame,
      outcome.matchId,
      outcome.participantIds,
    );
    activeStakeRef.current = nextStake;
    setActiveStakeState(nextStake);

    if (isHost) {
      void serviceRef.current?.syncActiveStake(nextStake).catch(() => {});
    }
  }, [
    activeGame,
    connectionMode,
    isHost,
    roomGameState,
    roomMonopolyState,
    roomMirageState,
    roomPoolState,
    roomHez2State,
    roomImpostorState,
    roomOneBodyState,
    buildInitialStakeForMatch,
  ]);

  // 3. Idempotent local buy-in debit once per matchId (strictly competitive games only)
  useEffect(() => {
    if (connectionMode === 'idle') return;
    if (!activeStake || activeStake.entryBet <= 0 || isCoopGame(activeStake.gameKey)) return;

    const localPlayerId = seatToPlayerId(localSeat);
    const res = debitMatchEntryForPlayer(walletStateRef.current, activeStake, localPlayerId);
    if (res.wallet !== walletStateRef.current) {
      walletStateRef.current = res.wallet;
      setWalletState(res.wallet);
      savePersistedWallet(res.wallet);
      if (connectionMode === 'p2p-host' || connectionMode === 'p2p-guest') {
        const nextCoins = res.wallet.coins;
        const scheduleCoinSync = (delayMs: number, attemptsLeft: number) => {
          window.setTimeout(() => {
            if (isStartingMatchRef.current && attemptsLeft > 0) {
              scheduleCoinSync(500, attemptsLeft - 1);
              return;
            }
            serviceRef.current?.syncLocalCoins(nextCoins);
          }, delayMs);
        };
        scheduleCoinSync(900, 6);
      }
    }
    if (res.debited && activeStake.gameKey !== 'hez2') {
      casinoAudio.playAnteStack(activeStake.participantIds.length);
      triggerCasinoAnim({
        kind: 'ante',
        entryBet: activeStake.entryBet,
        potTotal: activeStake.potTotal,
        payoutAmount: 0,
        participantCount: activeStake.participantIds.length,
      });
    }
  }, [activeStake, localSeat, connectionMode, triggerCasinoAnim]);

  // 4. Idempotent Host/Solo match settlement + local payout credit across competitive games
  useEffect(() => {
    if (connectionMode === 'idle') return;
    if (!activeStake || activeStake.entryBet <= 0 || isCoopGame(activeStake.gameKey)) {
      return;
    }

    let effectiveStake = activeStake;

    // Acting Host / Solo settles the pot once when the active game finishes
    if ((connectionMode === 'solo' || isHost) && activeGame && activeGame !== 'kitchen') {
      const currentState =
        activeGame === 'parcheesi'
          ? roomGameState
          : activeGame === 'monopoly'
            ? roomMonopolyState
            : activeGame === 'mirage'
              ? roomMirageState
              : activeGame === 'pool'
                ? roomPoolState
                : activeGame === 'impostor'
                  ? roomImpostorState
                  : activeGame === 'onebody'
                    ? roomOneBodyState
                    : roomHez2State;

      const outcome = extractMatchOutcome(activeGame, currentState);
      if (
        outcome &&
        outcome.isOver &&
        outcome.matchId === activeStake.matchId &&
        !activeStake.settledMatchIds.includes(activeStake.matchId)
      ) {
        const settled = settleActiveMatchStake(activeStake, outcome.rankedWinnerIds, {
          heistGrade: outcome.heistGrade,
        });
        if (settled.settledNow) {
          effectiveStake = settled.stake;
          activeStakeRef.current = settled.stake;
          setActiveStakeState(settled.stake);
          if (isHost) {
            void serviceRef.current?.syncActiveStake(settled.stake).catch(() => {});
          }
        }
      }
    }

    // All players (Host, Guest, Solo) credit their own payout idempotently once settled
    if (effectiveStake.settledMatchIds.includes(effectiveStake.matchId)) {
      const localPlayerId = seatToPlayerId(localSeat);
      const res = creditMatchPayoutForPlayer(
        walletStateRef.current,
        effectiveStake,
        localPlayerId,
      );
      if (res.wallet !== walletStateRef.current) {
        walletStateRef.current = res.wallet;
        setWalletState(res.wallet);
        savePersistedWallet(res.wallet);
        if (connectionMode === 'p2p-host' || connectionMode === 'p2p-guest') {
          serviceRef.current?.syncLocalCoins(res.wallet.coins);
        }
      }
      if (
        res.credited &&
        res.amount > 0 &&
        effectiveStake.gameKey !== 'hez2' &&
        effectiveStake.gameKey !== 'kitchen'
      ) {
        casinoAudio.playPotWinCascade(res.amount);
        if (effectiveStake.gameKey !== 'onebody') {
          triggerCasinoAnim({
            kind: 'payout',
            entryBet: effectiveStake.entryBet,
            potTotal: effectiveStake.potTotal,
            payoutAmount: res.amount,
            participantCount: effectiveStake.participantIds.length,
          });
        }
      }
    }
  }, [
    activeGame,
    activeStake,
    connectionMode,
    isHost,
    localSeat,
    roomGameState,
    roomMonopolyState,
    roomMirageState,
    roomPoolState,
    roomHez2State,
    roomImpostorState,
    roomOneBodyState,
    triggerCasinoAnim,
  ]);

  // 5. Persistent Multi-Game Scoreboard recording across ALL 7 games (Free & Paid matches, idempotent per matchId)
  useEffect(() => {
    if (connectionMode === 'idle' || !activeGame || activeGame === 'kitchen') return;
    const currentState =
      activeGame === 'parcheesi'
        ? roomGameState
        : activeGame === 'monopoly'
          ? roomMonopolyState
          : activeGame === 'mirage'
            ? roomMirageState
            : activeGame === 'pool'
              ? roomPoolState
              : activeGame === 'impostor'
                ? roomImpostorState
                : activeGame === 'onebody'
                  ? roomOneBodyState
                  : roomHez2State;

    const outcome = extractMatchOutcome(activeGame, currentState);
    if (!outcome || !outcome.isOver || !outcome.matchId) {
      return;
    }
    if (activeGame !== 'onebody' && outcome.rankedWinnerIds.length === 0) {
      return;
    }

    const rosterById = new Map<string, { seat: number; name: string }>();
    for (const p of roomPlayersRef.current) {
      rosterById.set(`seat-${p.seat}`, { seat: p.seat, name: p.name });
    }

    const participants = outcome.participantIds.map((pid, idx) => {
      const parsedSeat = Number(pid.replace('seat-', ''));
      const seat = Number.isFinite(parsedSeat) ? Math.max(0, Math.min(3, parsedSeat)) : idx;
      const found = rosterById.get(pid);
      return {
        id: pid,
        seat: found?.seat ?? seat,
        name: found?.name ?? `Player ${seat + 1}`,
      };
    });

    const currentStore = loadScoreboardStore();
    const res = recordMatchScoreboardResult(currentStore, {
      matchId: outcome.matchId,
      gameKey: activeGame,
      participants,
      winnerIds: outcome.rankedWinnerIds,
      ...(activeGame === 'onebody'
        ? {
            heistMeta: {
              grade: outcome.heistGrade ?? null,
              timeLeftSec: outcome.heistTimeLeftSec ?? null,
            },
          }
        : {}),
    });
    if (res.recorded) {
      saveScoreboardStore(res.store);
    }

    // Single-writer atomic Firestore sessionScores award (Acting Host only, strictly idempotent per matchId)
    if (isHost) {
      const winnerSet = new Set(outcome.rankedWinnerIds);
      const deltas: Record<string, number> = {};
      for (const p of participants) {
        const slot = roomPlayersRef.current.find((r) => r.seat === p.seat);
        if (!slot || slot.isAi) continue;
        const canonicalKey = getCanonicalPlayerKey(slot);
        deltas[canonicalKey] = winnerSet.has(p.id) ? 3 : 1;
      }
      if (Object.keys(deltas).length > 0) {
        void serviceRef.current?.awardMatchSessionPoints(outcome.matchId, deltas).catch(() => {});
      }
    }
  }, [
    activeGame,
    connectionMode,
    isHost,
    roomGameState,
    roomMonopolyState,
    roomMirageState,
    roomPoolState,
    roomHez2State,
    roomImpostorState,
    roomOneBodyState,
  ]);

  // Cleanup local audio tracks ONLY on full provider unmount
  useEffect(() => {
    return () => {
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      serviceRef.current?.destroy({ closeRemoteDoc: false });
    };
  }, []);

  const value = useMemo<RoomContextValue>(
    () => ({
      roomCode,
      role,
      localSeat,
      localPlayerId,
      originalHostId,
      activeHostId,
      activeHostSeat,
      roomPlayers,
      roomPresence,
      readyMap,
      selectedLobbyGame,
      poolAimVotes,
      sessionScores,
      hostFailoverToast,
      aiOpponentCount,
      setAiOpponentCount,
      diceSkin,
      setDiceSkin,
      kitchenChefGender,
      setKitchenChefGender,
      connectionMode,
      connectionStatus,
      statusMessage,
      inRoom,
      isConnected,
      isHost,
      isGuest,
      isAIMode,
      isRestoringSession,
      isOfflineReconnecting,
      playerName,
      setPlayerName,
      hostName,
      guestName,
      guestConnected,
      partnerName,
      activeGame,
      diceCount,
      gameMode,
      roomGameState,
      roomMonopolyState,
      roomMirageState,
      roomPoolState,
      roomHez2State,
      roomImpostorState,
      roomOneBodyState,
      roomMatchId,
      roomStartedAt,
      soloOneBodyMapId,
      activeKitchenMapId,
      parcheesiWins,
      monopolyWins,
      mirageWins,
      poolWins,
      hez2Wins,
      impostorWins,
      recordParchisiVictory,
      recordMonopolyVictory,
      recordMirageVictory,
      recordPoolVictory,
      recordHez2Victory,
      recordImpostorVictory,
      localStream,
      remoteStream,
      micMuted,
      micStatus,
      micHint,
      voiceStatus,
      connectedPeerCount,
      totalPeerCount,
      retryVoiceCall,
      reconnectVoice,
      refreshAudio,
      audioAutoplayBlocked,
      unlockRemoteAudio,
      hostHasAudio,
      guestHasAudio,
      hostMicMuted,
      guestMicMuted,
      localSpeaking,
      localAudioLevel,
      remoteSpeaking,
      remoteSpeakingBySeat,
      sfxVolume: audioPrefs.sfxVolume,
      sfxMuted: audioPrefs.sfxMuted,
      setSfxVolume,
      setSfxMuted,
      toggleSfxMuted,
      voiceVolume: audioPrefs.voiceVolume,
      voiceMuted: audioPrefs.voiceMuted,
      setVoiceVolume,
      setVoiceMuted,
      toggleVoiceMuted,
      selectedMicId: audioPrefs.selectedMicId,
      availableMics,
      selectMicDevice,
      refreshMicDevices,
      chatMessages,
      unreadChatCount,
      chatOpen,
      setChatOpen,
      floatingReactions,
      sendChatMessage,
      sendQuickReaction,
      latestReaction,
      reactionCooldownActive,
      reactionSfxMuted,
      toggleReactionSfxMuted,
      sendRoomReaction,
      createRoom,
      joinRoom,
      cancelRoom,
      leaveRoom,
      startSoloMode,
      startParcheesi,
      startMonopoly,
      startMirage,
      startPool,
      startHez2,
      startImpostor,
      startOneBody,
      startKitchen,
      returnToRoomMenu,
      toggleLocalReady,
      setSelectedLobbyGame,
      togglePoolAimVote,
      resetRoomSessionScores,
      setDiceCount,
      setGameMode,
      commitRoomGameState,
      commitMonopolyState,
      commitMirageState,
      transactMirageState,
      commitPoolState,
      commitHez2State,
      commitImpostorState,
      transactImpostorState,
      patchOneBodyState,
      rematchOneBody,
      rematchKitchen,
      reportSoloOneBodyOutcome,
      reportKitchenShiftOutcome,
      appendSoloBotChatMessage,
      requestLocalAudio,
      toggleMic,
      sendData,
      onData,
      walletCoins: walletState.coins,
      selectedStake,
      activeStake,
      setSelectedStake,
      claimFreeRefill,
      casinoAnimEvent,
      dismissCasinoAnimEvent,
    }),
    [
      roomCode,
      role,
      localSeat,
      localPlayerId,
      originalHostId,
      activeHostId,
      activeHostSeat,
      roomPlayers,
      roomPresence,
      readyMap,
      selectedLobbyGame,
      poolAimVotes,
      sessionScores,
      hostFailoverToast,
      aiOpponentCount,
      setAiOpponentCount,
      diceSkin,
      setDiceSkin,
      kitchenChefGender,
      setKitchenChefGender,
      connectionMode,
      connectionStatus,
      statusMessage,
      inRoom,
      isConnected,
      isHost,
      isGuest,
      isAIMode,
      isRestoringSession,
      isOfflineReconnecting,
      playerName,
      setPlayerName,
      hostName,
      guestName,
      guestConnected,
      partnerName,
      activeGame,
      diceCount,
      gameMode,
      roomGameState,
      roomMonopolyState,
      roomMirageState,
      roomPoolState,
      roomHez2State,
      roomImpostorState,
      roomOneBodyState,
      roomMatchId,
      roomStartedAt,
      soloOneBodyMapId,
      activeKitchenMapId,
      parcheesiWins,
      monopolyWins,
      mirageWins,
      poolWins,
      hez2Wins,
      impostorWins,
      recordParchisiVictory,
      recordMonopolyVictory,
      recordMirageVictory,
      recordPoolVictory,
      recordHez2Victory,
      recordImpostorVictory,
      localStream,
      remoteStream,
      micMuted,
      micStatus,
      micHint,
      voiceStatus,
      connectedPeerCount,
      totalPeerCount,
      retryVoiceCall,
      reconnectVoice,
      refreshAudio,
      audioAutoplayBlocked,
      unlockRemoteAudio,
      hostHasAudio,
      guestHasAudio,
      hostMicMuted,
      guestMicMuted,
      localSpeaking,
      localAudioLevel,
      remoteSpeaking,
      remoteSpeakingBySeat,
      audioPrefs,
      setSfxVolume,
      setSfxMuted,
      toggleSfxMuted,
      setVoiceVolume,
      setVoiceMuted,
      toggleVoiceMuted,
      availableMics,
      selectMicDevice,
      refreshMicDevices,
      chatMessages,
      unreadChatCount,
      chatOpen,
      setChatOpen,
      floatingReactions,
      sendChatMessage,
      sendQuickReaction,
      latestReaction,
      reactionCooldownActive,
      reactionSfxMuted,
      toggleReactionSfxMuted,
      sendRoomReaction,
      createRoom,
      joinRoom,
      cancelRoom,
      leaveRoom,
      startSoloMode,
      startParcheesi,
      startMonopoly,
      startMirage,
      startPool,
      startHez2,
      startImpostor,
      startOneBody,
      startKitchen,
      returnToRoomMenu,
      toggleLocalReady,
      setSelectedLobbyGame,
      togglePoolAimVote,
      resetRoomSessionScores,
      setDiceCount,
      setGameMode,
      commitRoomGameState,
      commitMonopolyState,
      commitMirageState,
      transactMirageState,
      commitPoolState,
      commitHez2State,
      commitImpostorState,
      transactImpostorState,
      patchOneBodyState,
      rematchOneBody,
      rematchKitchen,
      reportSoloOneBodyOutcome,
      reportKitchenShiftOutcome,
      appendSoloBotChatMessage,
      requestLocalAudio,
      toggleMic,
      sendData,
      onData,
      walletState.coins,
      selectedStake,
      activeStake,
      setSelectedStake,
      claimFreeRefill,
      casinoAnimEvent,
      dismissCasinoAnimEvent,
    ],
  );

  return (
    <RoomContext.Provider value={value}>
      {/* Persistent root hidden audio elements for up to 4-player mesh: NEVER unmount between views */}
      <audio
        ref={remoteAudioRef}
        data-testid="remote-voice-audio"
        autoPlay
        playsInline
        className="block fixed -left-[9999px] top-0 w-px h-px opacity-0 pointer-events-none"
      />
      {([0, 1, 2, 3] as const).map((seat) => (
        <audio
          key={seat}
          ref={(el) => {
            remoteAudioRefs.current[seat] = el;
          }}
          data-testid={`remote-voice-audio-seat-${seat}`}
          autoPlay
          playsInline
          className="block fixed -left-[9999px] top-0 w-px h-px opacity-0 pointer-events-none"
        />
      ))}
      {children}
    </RoomContext.Provider>
  );
}

export function useRoom(): RoomContextValue {
  const ctx = useContext(RoomContext);
  if (!ctx) {
    throw new Error('useRoom must be used within a RoomProvider');
  }
  return ctx;
}
