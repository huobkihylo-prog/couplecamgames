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
import type {
  ActiveGame,
  ConnectionMode,
  ConnectionStatus,
  FloatingQuickReaction,
  MicAccessStatus,
  ParchisiDiceCount,
  ParchisiMode,
  ParchisiState,
  PeerMessage,
  QuickReactionEmoji,
  RoomChatMessage,
  RoomRole,
  VoiceConnectionStatus,
} from '../types/duoplay';
import { FirestoreRoomService } from '../services/firestoreRoomService';
import { useVoiceCall } from '../hooks/useVoiceCall';
import { startParchisiMatch } from '../game/parchisiLogic';
import { createInitialMonopolyState } from '../game/monopolyLogic';
import type { MonopolyState, MonopolyTokenId } from '../game/monopolyTypes';
import { generateRoomCode, normalizeRoomCode, sanitizePlayerName } from '../utils/roomCode';
import {
  clearPersistedRoomSession,
  loadPersistedPlayerName,
  loadPersistedRoomSession,
  resolvePlayerNameForRole,
  savePersistedPlayerName,
  savePersistedRoomSession,
} from '../utils/roomSessionStorage';

export interface RoomContextValue {
  // Core room state
  roomCode: string;
  role: RoomRole;
  connectionMode: ConnectionMode;
  connectionStatus: ConnectionStatus;
  statusMessage: string;
  inRoom: boolean;
  isConnected: boolean;
  isHost: boolean;
  isGuest: boolean;
  isAIMode: boolean;
  isRestoringSession: boolean;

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
  parcheesiWins: number;
  monopolyWins: number;
  recordParchisiVictory: () => void;
  recordMonopolyVictory: () => void;

  // Audio-only voice state (ZERO video)
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  micMuted: boolean;
  micStatus: MicAccessStatus;
  micHint: string | null;
  voiceStatus: VoiceConnectionStatus;
  retryVoiceCall: () => void;
  audioAutoplayBlocked: boolean;
  unlockRemoteAudio: () => Promise<void>;
  hostHasAudio: boolean;
  guestHasAudio: boolean;
  hostMicMuted: boolean;
  guestMicMuted: boolean;
  localSpeaking: boolean;
  localAudioLevel: number;
  remoteSpeaking: boolean;

  // Live Chat & Quick Reactions (persistent across Room Menu <-> Parcheesi)
  chatMessages: RoomChatMessage[];
  unreadChatCount: number;
  chatOpen: boolean;
  setChatOpen: (open: boolean) => void;
  floatingReactions: FloatingQuickReaction[];
  sendChatMessage: (text: string) => Promise<void>;
  sendQuickReaction: (emoji: QuickReactionEmoji) => Promise<void>;

  // Room & Game actions
  createRoom: (name?: string) => Promise<string | null>;
  joinRoom: (code: string, name?: string) => Promise<boolean>;
  cancelRoom: () => void;
  leaveRoom: () => void;
  startSoloMode: (name?: string) => void;
  startParcheesi: () => Promise<void>;
  startMonopoly: (hostToken?: MonopolyTokenId, guestToken?: MonopolyTokenId) => Promise<void>;
  returnToRoomMenu: () => Promise<void>;
  setDiceCount: (count: ParchisiDiceCount) => void;
  setGameMode: (mode: ParchisiMode) => void;
  commitRoomGameState: (state: ParchisiState, scores?: Record<string, number>) => Promise<void>;
  commitMonopolyState: (state: MonopolyState, scores?: Record<string, number>) => Promise<void>;
  requestLocalAudio: () => Promise<MediaStream | null>;
  toggleMic: () => void;

  // Parcheesi event channel
  sendData: (msg: PeerMessage) => void;
  onData: (handler: (msg: PeerMessage) => void) => () => void;
}

const RoomContext = createContext<RoomContextValue | null>(null);

const SOLO_AI_REPLIES = [
  'Prête pour une super partie de Parcheesi ! 🎲',
  'Joli coup ! Je surveille mes pions 😄',
  'Bonne chance, que le meilleur gagne ✨',
  'Oh bien joué ! 🔥',
] as const;

/**
 * Analyzes ONLY `localStream` for the visual mic speaking bar.
 * CRITICAL: NEVER attach AudioContext to `remoteStream` or `remoteAudioRef`
 * (doing so silences remote WebRTC playback on iOS Safari & Chrome).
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
      source = ctx.createMediaStreamSource(stream);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      timerId = window.setInterval(() => {
        if (!analyser) return;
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
          prev.speaking === speaking && Math.abs(prev.level - level) < 0.04
            ? prev
            : { speaking, level },
        );
      }, 90);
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
  const [connectionMode, setConnectionMode] = useState<ConnectionMode>('idle');
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('disconnected');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [roomCode, setRoomCode] = useState<string>('');
  const [role, setRole] = useState<RoomRole>('host');
  const [isRestoringSession, setIsRestoringSession] = useState<boolean>(false);

  const [playerName, setPlayerNameState] = useState<string>(() => loadPersistedPlayerName());
  const [hostName, setHostName] = useState<string>(
    () => resolvePlayerNameForRole(loadPersistedPlayerName(), 'host'),
  );
  const [guestName, setGuestName] = useState<string>('');
  const [activeGame, setActiveGame] = useState<ActiveGame>(null);
  const [diceCount, setDiceCountState] = useState<ParchisiDiceCount>(2);
  const [gameMode, setGameModeState] = useState<ParchisiMode>('1v1');
  const [roomGameState, setRoomGameState] = useState<ParchisiState | null>(null);
  const [roomMonopolyState, setRoomMonopolyState] = useState<MonopolyState | null>(null);
  const [parcheesiWins, setParcheesiWins] = useState<number>(0);
  const [monopolyWins, setMonopolyWins] = useState<number>(0);

  // Audio-only voice state (remoteStream, voiceStatus, remoteSpeaking, audioAutoplayBlocked owned by useVoiceCall)
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [micMuted, setMicMuted] = useState<boolean>(false);
  const [micStatus, setMicStatus] = useState<MicAccessStatus>('idle');
  const [micHint, setMicHint] = useState<string | null>(null);
  const [hostHasAudio, setHostHasAudio] = useState<boolean>(false);
  const [guestHasAudio, setGuestHasAudio] = useState<boolean>(false);
  const [hostMicMuted, setHostMicMuted] = useState<boolean>(false);
  const [guestMicMuted, setGuestMicMuted] = useState<boolean>(false);

  // Persistent Live Chat & Quick Reactions
  const [chatMessages, setChatMessages] = useState<RoomChatMessage[]>([]);
  const [unreadChatCount, setUnreadChatCount] = useState<number>(0);
  const [chatOpen, setChatOpenState] = useState<boolean>(false);
  const [floatingReactions, setFloatingReactions] = useState<FloatingQuickReaction[]>([]);

  const serviceRef = useRef<FirestoreRoomService | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const audioRequestPromiseRef = useRef<Promise<MediaStream | null> | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const hostRenegotiateRef = useRef<() => void>(() => {});
  const notifyMicGrantedRef = useRef<() => void>(() => {});

  const connectionModeRef = useRef<ConnectionMode>(connectionMode);
  connectionModeRef.current = connectionMode;
  const playerNameRef = useRef<string>(playerName);
  playerNameRef.current = playerName;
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

  const setChatOpen = useCallback((open: boolean) => {
    setChatOpenState(open);
    if (open) {
      setUnreadChatCount(0);
    }
  }, []);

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

  const isHost = connectionMode === 'p2p-host';
  const isGuest = connectionMode === 'p2p-guest';
  const isAIMode = connectionMode === 'solo';
  const inRoom =
    isAIMode ||
    ((isHost || isGuest) &&
      (connectionStatus === 'waiting' || connectionStatus === 'connected'));
  const inDuoRoom = !isAIMode && inRoom;
  const guestConnected = isAIMode || Boolean(guestName.trim());
  const bothDuoPlayersPresent =
    inDuoRoom &&
    Boolean(roomCode) &&
    Boolean(hostName.trim()) &&
    Boolean(guestName.trim());
  const isConnected = connectionStatus === 'connected';
  const partnerName = isAIMode
    ? 'Camille IA'
    : isHost
      ? guestName || ''
      : hostName || 'Hôte';

  const ensureService = useCallback((): FirestoreRoomService => {
    if (!serviceRef.current) {
      serviceRef.current = new FirestoreRoomService({
        onStatusChange: (status, message) => {
          // Once inside a room, NEVER eject on transient errors — only explicit status === 'closed' ('disconnected') exits
          if (status === 'error' && inDuoRoomRef.current) {
            console.warn('[Parcheesi RoomContext] Ignored transient error while inside room:', message);
            return;
          }

          if (status === 'waiting' || status === 'connected') {
            inDuoRoomRef.current = true;
          } else if (status === 'disconnected' || status === 'error') {
            inDuoRoomRef.current = false;
          }

          setConnectionStatus(status);
          if (message !== undefined) {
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
            setGuestName('');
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
          setActiveGame(summary.activeGame);
          setDiceCountState(summary.diceCount);
          setGameModeState(summary.gameMode);
          setRoomGameState(summary.gameState);
          setRoomMonopolyState(summary.monopolyState);
          setHostHasAudio(summary.hostHasAudio);
          setGuestHasAudio(summary.guestHasAudio);
          setHostMicMuted(summary.hostMicMuted);
          setGuestMicMuted(summary.guestMicMuted);
        },
        onRemoteStream: () => {
          // Remote audio stream is owned exclusively by useVoiceCall
        },
        onVoiceRenegotiateRequested: () => {
          hostRenegotiateRef.current();
        },
        onMessage: (msg) => {
          for (const listener of dataSubscribersRef.current) {
            try {
              listener(msg);
            } catch (err) {
              console.warn('[Parcheesi RoomContext] Subscriber error:', err);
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

          if (
            isFromRemote &&
            !isInitialHistory &&
            (activeGameRef.current === 'parcheesi' || activeGameRef.current === 'monopoly') &&
            !chatOpenRef.current
          ) {
            setUnreadChatCount((c) => c + 1);
          }
        },
      });
    }
    return serviceRef.current;
  }, [spawnFloatingReaction]);

  /**
   * Audio-ONLY microphone capture (`video: false`).
   * 100% non-blocking: denying permission or having no mic still allows full room entry, Parcheesi, and chat!
   */
  const requestLocalAudio = useCallback(async (): Promise<MediaStream | null> => {
    const existingLiveTracks =
      localStreamRef.current?.getAudioTracks().filter((track) => track.readyState === 'live') ?? [];
    if (localStreamRef.current && existingLiveTracks.length > 0) {
      existingLiveTracks.forEach((track) => {
        track.enabled = !micMutedRef.current;
      });
      setMicStatus('granted');
      setMicHint(null);
      serviceRef.current?.setLocalAudioStream(localStreamRef.current, micMutedRef.current);
      return localStreamRef.current;
    }

    if (audioRequestPromiseRef.current) return audioRequestPromiseRef.current;

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicStatus('unavailable');
      setMicHint('Micro indisponible — le jeu Parcheesi et le chat en direct restent 100 % actifs.');
      return null;
    }

    const req = (async (): Promise<MediaStream | null> => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
        stream.getAudioTracks().forEach((track) => {
          track.enabled = !micMutedRef.current;
        });
        localStreamRef.current = stream;
        setLocalStream(stream);
        setMicStatus('granted');
        setMicHint(null);
        serviceRef.current?.setLocalAudioStream(stream, micMutedRef.current);
        notifyMicGrantedRef.current();
        return stream;
      } catch {
        setMicStatus('denied');
        setMicHint('Micro non autorisé — tu peux toujours jouer et discuter dans le chat.');
        return null;
      } finally {
        audioRequestPromiseRef.current = null;
      }
    })();

    audioRequestPromiseRef.current = req;
    return req;
  }, []);

  // Single root isolated WebRTC voice call hook — NEVER unmounts between Room Menu, Parcheesi, and Monopoly!
  const {
    voiceStatus,
    remoteStream,
    remoteSpeaking,
    audioAutoplayBlocked,
    unlockRemoteAudio,
    retryVoiceCall,
    handleHostRenegotiationRequest,
    notifyLocalMicGranted,
  } = useVoiceCall({
    roomCode,
    role,
    inDuoRoom,
    bothPlayersPresent: bothDuoPlayersPresent,
    remoteAudioRef,
    localStreamRef,
    micMutedRef,
    ensureLocalAudio: requestLocalAudio,
    onRequestHostRenegotiate: () => {
      serviceRef.current?.sendEvent({ type: 'ICE_RESTART_REQ' });
    },
  });
  hostRenegotiateRef.current = handleHostRenegotiationRequest;
  notifyMicGrantedRef.current = notifyLocalMicGranted;

  const createRoom = useCallback(
    async (nameOverride?: string): Promise<string | null> => {
      const cleanName = resolvePlayerNameForRole(nameOverride ?? playerNameRef.current, 'host');
      const initialCode = normalizeRoomCode(generateRoomCode());

      // Bless persistent root <audio> element synchronously during Create Room click
      void unlockRemoteAudio();

      savePersistedPlayerName(cleanName);
      setPlayerNameState(cleanName);
      setRole('host');
      setHostName(cleanName);
      setGuestName('');
      setActiveGame(null);
      setChatMessages([]);
      setUnreadChatCount(0);
      setRoomCode(initialCode);
      setConnectionMode('p2p-host');
      setStatusMessage('');

      // Enter Firestore room immediately (mic is acquired in parallel & awaited before SDP offer once Guest joins)
      const svc = ensureService();
      void requestLocalAudio();
      const createdCode = await svc.createHostRoom(
        initialCode,
        cleanName,
        localStreamRef.current,
        micMutedRef.current,
        diceCountRef.current,
      );
      if (createdCode) {
        savePersistedRoomSession({
          roomCode: createdCode,
          role: 'host',
          playerName: cleanName,
        });
      }
      return createdCode;
    },
    [ensureService, requestLocalAudio, unlockRemoteAudio],
  );

  const joinRoom = useCallback(
    async (code: string, nameOverride?: string): Promise<boolean> => {
      const cleanCode = normalizeRoomCode(code);
      const cleanName = resolvePlayerNameForRole(nameOverride ?? playerNameRef.current, 'guest');

      // Bless persistent root <audio> element synchronously during Join Room click
      void unlockRemoteAudio();

      savePersistedPlayerName(cleanName);
      setPlayerNameState(cleanName);
      setRole('guest');
      setGuestName(cleanName);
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
        cleanName,
        localStreamRef.current,
        micMutedRef.current,
      );
      if (joined) {
        savePersistedRoomSession({
          roomCode: cleanCode,
          role: 'guest',
          playerName: cleanName,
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
    setActiveGame(null);
    setChatMessages([]);
    setUnreadChatCount(0);
  }, []);

  /**
   * ONLY called after explicit user confirmation on "Leave Room".
   */
  const leaveRoom = useCallback((): void => {
    const shouldClose =
      connectionModeRef.current === 'p2p-host' || connectionModeRef.current === 'p2p-guest';
    inDuoRoomRef.current = false;
    clearPersistedRoomSession();
    serviceRef.current?.destroy({ closeRemoteDoc: shouldClose });
    setConnectionMode('idle');
    setConnectionStatus('disconnected');
    setStatusMessage('');
    setRoomCode('');
    setGuestName('');
    setActiveGame(null);
    setRoomGameState(null);
    setRoomMonopolyState(null);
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

    const cleanName = resolvePlayerNameForRole(nameOverride ?? playerNameRef.current, 'host');
    savePersistedPlayerName(cleanName);
    playerNameRef.current = cleanName;
    hostNameRef.current = cleanName;
    guestNameRef.current = 'Camille IA';
    connectionModeRef.current = 'solo';

    setPlayerNameState(cleanName);
    setRole('host');
    setHostName(cleanName);
    setGuestName('Camille IA');
    setConnectionMode('solo');
    setConnectionStatus('connected');
    setStatusMessage('');
    setRoomCode('SOLO');
    setActiveGame(null);
    setRoomGameState(null);
    setRoomMonopolyState(null);
    setChatMessages([
      {
        id: 'solo-welcome',
        sender: 'guest',
        senderName: 'Camille IA',
        text: 'Bienvenue ! Choisis Parcheesi ou Monopoly pour jouer contre moi 🎲🎩',
        kind: 'text',
        createdAtMs: Date.now(),
      },
    ]);
    setUnreadChatCount(0);
  }, []);

  /**
   * Host-only launch of Parcheesi from the Room Menu.
   * Freezes diceCount & gameMode into the authoritative initial gameState immediately.
   */
  const startParcheesi = useCallback(async (): Promise<void> => {
    const lockedDice = diceCountRef.current;
    const lockedMode = gameModeRef.current;
    const initialState = startParchisiMatch(lockedMode, Date.now(), lockedDice);

    if (connectionModeRef.current === 'solo') {
      setRoomGameState(initialState);
      setActiveGame('parcheesi');
      return;
    }
    if (connectionModeRef.current !== 'p2p-host') return;
    setRoomGameState(initialState);
    setActiveGame('parcheesi');
    try {
      await serviceRef.current?.startParcheesi(lockedDice, lockedMode, initialState);
    } catch (err) {
      console.warn('[Parcheesi RoomContext] startParcheesi failed:', err);
    }
  }, []);

  /**
   * Host-only launch of Monopoly from the Room Menu.
   */
  const startMonopoly = useCallback(
    async (
      hostToken: MonopolyTokenId = 'hat',
      guestToken: MonopolyTokenId = 'car',
    ): Promise<void> => {
      const hName = resolvePlayerNameForRole(hostNameRef.current || playerNameRef.current, 'host');
      const gName =
        connectionModeRef.current === 'solo'
          ? 'Camille IA'
          : resolvePlayerNameForRole(guestNameRef.current, 'guest');
      const initialState = createInitialMonopolyState(hName, gName, hostToken, guestToken, Date.now());

      if (connectionModeRef.current === 'solo') {
        setRoomMonopolyState(initialState);
        setActiveGame('monopoly');
        return;
      }
      if (connectionModeRef.current !== 'p2p-host') return;
      setRoomMonopolyState(initialState);
      setActiveGame('monopoly');
      try {
        await serviceRef.current?.startMonopoly(initialState);
      } catch (err) {
        console.warn('[Monopoly RoomContext] startMonopoly failed:', err);
      }
    },
    [],
  );

  /**
   * Host-only return from Parcheesi or Monopoly to Room Menu without disconnecting room or audio.
   */
  const returnToRoomMenu = useCallback(async (): Promise<void> => {
    if (connectionModeRef.current === 'solo') {
      setRoomGameState(null);
      setRoomMonopolyState(null);
      setActiveGame(null);
      return;
    }
    if (connectionModeRef.current !== 'p2p-host') return;
    setRoomGameState(null);
    setRoomMonopolyState(null);
    setActiveGame(null);
    try {
      await serviceRef.current?.returnToRoomMenu();
    } catch (err) {
      console.warn('[Parcheesi RoomContext] returnToRoomMenu failed:', err);
    }
  }, []);

  /**
   * Strictly editable ONLY while in Room Menu (`activeGame === null`).
   * Locked and ignored once a Parcheesi match has started!
   */
  const setDiceCount = useCallback((count: ParchisiDiceCount): void => {
    if (activeGameRef.current === 'parcheesi') return;
    const safe: ParchisiDiceCount = count === 1 ? 1 : 2;
    setDiceCountState(safe);
    if (connectionModeRef.current === 'p2p-host') {
      serviceRef.current?.syncDiceCount(safe);
    }
  }, []);

  /**
   * Strictly editable ONLY while in Room Menu (`activeGame === null`).
   * Locked and ignored once a Parcheesi match has started!
   */
  const setGameMode = useCallback((mode: ParchisiMode): void => {
    if (activeGameRef.current === 'parcheesi') return;
    const safe: ParchisiMode = mode === '4p' ? '4p' : '1v1';
    setGameModeState(safe);
    if (connectionModeRef.current === 'p2p-host') {
      serviceRef.current?.syncGameMode(safe);
    }
  }, []);

  const commitRoomGameState = useCallback(
    async (state: ParchisiState, scores?: Record<string, number>): Promise<void> => {
      setRoomGameState(state);
      if (connectionModeRef.current !== 'p2p-host') return;
      try {
        await serviceRef.current?.updateGameState(state, scores);
      } catch (err) {
        console.warn('[Parcheesi RoomContext] commitRoomGameState failed:', err);
      }
    },
    [],
  );

  const commitMonopolyState = useCallback(
    async (state: MonopolyState, scores?: Record<string, number>): Promise<void> => {
      setRoomMonopolyState(state);
      if (connectionModeRef.current !== 'p2p-host') return;
      try {
        await serviceRef.current?.updateMonopolyState(state, scores);
      } catch (err) {
        console.warn('[Monopoly RoomContext] commitMonopolyState failed:', err);
      }
    },
    [],
  );

  const toggleMic = useCallback((): void => {
    // Unlock remote audio playback synchronously on Mic click (iOS Safari / mobile gesture)
    void unlockRemoteAudio();

    const liveAudioTracks =
      localStreamRef.current?.getAudioTracks().filter((track) => track.readyState === 'live') ?? [];
    if (!localStreamRef.current || liveAudioTracks.length === 0) {
      // Clicking Mic when permission hasn't been granted yet (or OS ended track in background) attempts non-blocking audio request
      void requestLocalAudio();
      setMicMuted(false);
      serviceRef.current?.syncMicMuted(false);
      return;
    }
    setMicMuted((prev) => {
      const next = !prev;
      // Mute button rule: ONLY toggle track.enabled (NEVER stop track or close RTCPeerConnection)
      liveAudioTracks.forEach((track) => {
        track.enabled = !next;
      });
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
        senderName: sanitizePlayerName(playerNameRef.current, 'Alex'),
        text: trimmed,
        kind: 'text',
        createdAtMs: now,
      };
      setChatMessages((prev) => [...prev.slice(-119), myMsg]);
      window.setTimeout(() => {
        if (connectionModeRef.current !== 'solo') return;
        const replyText = SOLO_AI_REPLIES[Math.floor(Math.random() * SOLO_AI_REPLIES.length)];
        setChatMessages((prev) => [
          ...prev.slice(-119),
          {
            id: `solo-ai-${Date.now()}`,
            sender: 'guest',
            senderName: 'Camille IA',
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
      console.warn('[Parcheesi RoomContext] sendChatMessage failed:', err);
    }
  }, []);

  const sendQuickReaction = useCallback(
    async (emoji: QuickReactionEmoji): Promise<void> => {
      const myName = sanitizePlayerName(playerNameRef.current, 'Moi');
      if (connectionModeRef.current === 'solo') {
        spawnFloatingReaction(emoji, myName);
        setChatMessages((prev) => [
          ...prev.slice(-119),
          {
            id: `solo-r-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            sender: 'host',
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
        console.warn('[Parcheesi RoomContext] sendQuickReaction failed:', err);
      }
    },
    [spawnFloatingReaction],
  );

  const sendData = useCallback((msg: PeerMessage): void => {
    if (!msg) return;
    try {
      serviceRef.current?.sendData(msg);
    } catch (err) {
      console.warn('[Parcheesi RoomContext] Safe sendData guard caught error:', err);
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

  // Auto-Reconnect from `sessionStorage` on mount (restores exact Room Menu or active Parcheesi game!)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart')) return;

    const saved = loadPersistedRoomSession();
    if (!saved) return;

    const urlRoom = params.get('room') ? normalizeRoomCode(params.get('room')!) : '';
    if (urlRoom && urlRoom !== saved.roomCode) return;

    let cancelled = false;
    setIsRestoringSession(true);
    setPlayerNameState(saved.playerName);
    setRole(saved.role);
    setRoomCode(saved.roomCode);
    setConnectionMode(saved.role === 'host' ? 'p2p-host' : 'p2p-guest');

    const svc = ensureService();
    void requestLocalAudio();
    svc
      .resumeSession(
        saved.roomCode,
        saved.role,
        saved.playerName,
        localStreamRef.current,
        micMutedRef.current,
      )
      .then((restored) => {
        if (cancelled) return;
        if (!restored) {
          clearPersistedRoomSession();
          setConnectionMode('idle');
          setConnectionStatus('disconnected');
          setRoomCode('');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsRestoringSession(false);
        }
      });

    return () => {
      cancelled = true;
    };
    // Run once on root mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Stop local audio tracks ONLY on full provider unmount (useVoiceCall handles RTCPeerConnection cleanup)
  useEffect(() => {
    return () => {
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      // NEVER close the remote Firestore doc on page refresh/unmount so auto-reconnect works!
      serviceRef.current?.destroy({ closeRemoteDoc: false });
    };
  }, []);

  const value = useMemo<RoomContextValue>(
    () => ({
      roomCode,
      role,
      connectionMode,
      connectionStatus,
      statusMessage,
      inRoom,
      isConnected,
      isHost,
      isGuest,
      isAIMode,
      isRestoringSession,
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
      parcheesiWins,
      monopolyWins,
      recordParchisiVictory,
      recordMonopolyVictory,
      localStream,
      remoteStream,
      micMuted,
      micStatus,
      micHint,
      voiceStatus,
      retryVoiceCall,
      audioAutoplayBlocked,
      unlockRemoteAudio,
      hostHasAudio,
      guestHasAudio,
      hostMicMuted,
      guestMicMuted,
      localSpeaking,
      localAudioLevel,
      remoteSpeaking,
      chatMessages,
      unreadChatCount,
      chatOpen,
      setChatOpen,
      floatingReactions,
      sendChatMessage,
      sendQuickReaction,
      createRoom,
      joinRoom,
      cancelRoom,
      leaveRoom,
      startSoloMode,
      startParcheesi,
      startMonopoly,
      returnToRoomMenu,
      setDiceCount,
      setGameMode,
      commitRoomGameState,
      commitMonopolyState,
      requestLocalAudio,
      toggleMic,
      sendData,
      onData,
    }),
    [
      roomCode,
      role,
      connectionMode,
      connectionStatus,
      statusMessage,
      inRoom,
      isConnected,
      isHost,
      isGuest,
      isAIMode,
      isRestoringSession,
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
      parcheesiWins,
      monopolyWins,
      recordParchisiVictory,
      recordMonopolyVictory,
      localStream,
      remoteStream,
      micMuted,
      micStatus,
      micHint,
      voiceStatus,
      retryVoiceCall,
      audioAutoplayBlocked,
      unlockRemoteAudio,
      hostHasAudio,
      guestHasAudio,
      hostMicMuted,
      guestMicMuted,
      localSpeaking,
      localAudioLevel,
      remoteSpeaking,
      chatMessages,
      unreadChatCount,
      chatOpen,
      setChatOpen,
      floatingReactions,
      sendChatMessage,
      sendQuickReaction,
      createRoom,
      joinRoom,
      cancelRoom,
      leaveRoom,
      startSoloMode,
      startParcheesi,
      startMonopoly,
      returnToRoomMenu,
      setDiceCount,
      setGameMode,
      commitRoomGameState,
      commitMonopolyState,
      requestLocalAudio,
      toggleMic,
      sendData,
      onData,
    ],
  );

  return (
    <RoomContext.Provider value={value}>
      {/* Single persistent audio-only element at root: NEVER unmounts or uses display:none between Room Menu & Parcheesi */}
      <audio
        ref={remoteAudioRef}
        data-testid="remote-voice-audio"
        autoPlay
        playsInline
        className="block fixed -left-[9999px] top-0 w-px h-px opacity-0 pointer-events-none"
      />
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
