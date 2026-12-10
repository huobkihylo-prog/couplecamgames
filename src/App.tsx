import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import type { PeerMessage, ScreenView } from './types/duoplay';
import { soundFx } from './utils/soundFx';
import { extractRoomCodeFromSearch } from './utils/clipboard';
import { clearRoomQueryParamInBrowser } from './utils/pwaUtils';
import { LobbyView } from './components/LobbyView';
import { SessionToolbar } from './components/SessionToolbar';
import { RoomMenuView } from './components/RoomMenuView';
import { LandscapeGameContainer } from './components/LandscapeGameContainer';
import { getKitchenSeatKey } from './games/kitchen/kitchenSyncLogic';
import { isValidKitchenMapId, type KitchenMapChoice } from './games/kitchen/kitchenMap';
import {
  getKitchenProgression,
  sanitizeKitchenMapChoice,
} from './games/kitchen/kitchenProgression';
import { getOneBodySeatKey } from './games/onebody/oneBodySync';
import { isValidOneBodyMapId, type OneBodyMapChoice } from './games/onebody/oneBodyMap';
import {
  getCompletedOneBodyMaps,
  sanitizeOneBodyMapChoice,
} from './games/onebody/oneBodyProgression';
import type { MonopolyTokenId } from './game/monopolyTypes';
import type { PoolLaunchOptions, PoolTableSkin } from './game/poolTypes';
import { FloatingChatHead } from './components/FloatingChatHead';
import { ReactionsOverlay } from './components/ReactionsOverlay';
import { LeaveRoomModal } from './components/LeaveRoomModal';
import { ToastStack, type AppToast } from './components/ToastStack';
import { GameErrorBoundary } from './components/GameErrorBoundary';
import { SplashScreen } from './components/SplashScreen';
import { LanguageProvider, useI18n } from './i18n/LanguageContext';
import { getMirageQuickBluffChips } from './i18n/i18n';
import { RoomProvider, useRoom } from './context/RoomContext';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { AuthModal } from './components/AuthModal';
import { ProfileModal } from './components/ProfileModal';
import { useGameFullscreen } from './hooks/useGameFullscreen';
import { useMatchWakeLock } from './hooks/useMatchWakeLock';
import { CasinoChipOverlay } from './components/CasinoBettingUI';

const ParchisiDuoGameView = lazy(() =>
  import('./components/ParchisiDuoGameView').then((m) => ({ default: m.ParchisiDuoGameView })),
);
const MonopolyGameView = lazy(() =>
  import('./components/monopoly/MonopolyGameView').then((m) => ({ default: m.MonopolyGameView })),
);
const MirageGame = lazy(() =>
  import('./components/mirage/MirageGame').then((m) => ({ default: m.MirageGame })),
);
const PoolGameView = lazy(() =>
  import('./components/pool/PoolGameView').then((m) => ({ default: m.PoolGameView })),
);
const Hez2Game = lazy(() =>
  import('./components/hez2/Hez2Game').then((m) => ({ default: m.Hez2Game })),
);
const ImpostorGame = lazy(() =>
  import('./components/impostor/ImpostorGame').then((m) => ({ default: m.ImpostorGame })),
);
const OneBodyGame = lazy(() =>
  import('./games/onebody/OneBodyGame').then((m) => ({ default: m.OneBodyGame })),
);
const KitchenGame = lazy(() =>
  import('./games/kitchen/KitchenGame').then((m) => ({ default: m.KitchenGame })),
);

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <RoomProvider>
          <TitritGamesApp />
        </RoomProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}

function TitritGamesApp() {
  const { lang, t } = useI18n();
  const {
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
    remoteSpeakingBySeat,
    sfxMuted,
    toggleSfxMuted,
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
    toggleMic,
    sendData,
    onData,
    walletCoins,
    selectedStake,
    activeStake,
    setSelectedStake,
    claimFreeRefill,
    casinoAnimEvent,
    dismissCasinoAnimEvent,
  } = useRoom();

  const {
    pendingInviteCode,
    isSignedIn,
    syncLocalProgressToCloud,
  } = useAuth();

  const [initialJoinCode] = useState<string>(() => {
    const fromUrl =
      typeof window !== 'undefined' ? extractRoomCodeFromSearch(window.location.search) : '';
    return fromUrl || pendingInviteCode;
  });
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [monopolyCanOpenTrade, setMonopolyCanOpenTrade] = useState(false);
  const [oneBodyMapChoice, setOneBodyMapChoice] = useState<OneBodyMapChoice>(() =>
    sanitizeOneBodyMapChoice('museum', getCompletedOneBodyMaps()),
  );
  const [kitchenMapChoice, setKitchenMapChoice] = useState<KitchenMapChoice>(() =>
    sanitizeKitchenMapChoice('riad_kitchen', getKitchenProgression()),
  );
  const [toasts, setToasts] = useState<AppToast[]>([]);

  const activeGamePeerHandlerRef = useRef<((msg: PeerMessage) => void) | null>(null);
  const pendingGameMessagesRef = useRef<PeerMessage[]>([]);

  const pushToast = useCallback((message: string, tone: AppToast['tone'] = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts([{ id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 2500);
  }, []);

  const screen: ScreenView = !inRoom
    ? 'lobby'
    : activeGame === 'parcheesi'
      ? 'parcheesi'
      : activeGame === 'monopoly'
        ? 'monopoly'
        : activeGame === 'mirage'
          ? 'mirage'
          : activeGame === 'pool'
            ? 'pool'
            : activeGame === 'hez2'
              ? 'hez2'
              : activeGame === 'impostor'
                ? 'impostor'
                : activeGame === 'onebody'
                  ? 'onebody'
                  : activeGame === 'kitchen'
                    ? 'kitchen'
                    : 'room-menu';

  const isBoardGameScreen = screen === 'parcheesi' || screen === 'monopoly';

  const isMultiplayerMatchSyncing =
    !isAIMode &&
    ((screen === 'parcheesi' && !roomGameState) ||
      (screen === 'monopoly' && !roomMonopolyState) ||
      (screen === 'mirage' && !roomMirageState) ||
      (screen === 'pool' && !roomPoolState) ||
      (screen === 'hez2' && !roomHez2State) ||
      (screen === 'impostor' && !roomImpostorState));

  const { isFullscreen: isBoardFullscreen, toggleFullscreen: toggleBoardFullscreen } =
    useGameFullscreen({
      lockLandscape: false,
      active: isBoardGameScreen,
    });

  // Keep mobile screens awake during ANY active Solo or Multiplayer match across all 8 games
  useMatchWakeLock(screen !== 'lobby' && screen !== 'room-menu');

  const handleToggleBoardFullscreen = useCallback(() => {
    void toggleBoardFullscreen();
  }, [toggleBoardFullscreen]);

  useEffect(() => {
    setRulesOpen(false);
    setTradeOpen(false);
    if (screen === 'lobby') {
      document.body.dataset.state = 'lobby';
    } else if (screen === 'room-menu') {
      document.body.dataset.state = 'room-menu';
    }
  }, [screen]);

  // Debounced cross-device cloud profile sync when signed in (never interrupts rooms/matches)
  useEffect(() => {
    if (!isSignedIn) return;
    syncLocalProgressToCloud({
      coins: walletCoins,
      displayName: playerName,
      avatar: diceSkin,
      chefGender: kitchenChefGender,
    });
  }, [
    isSignedIn,
    walletCoins,
    playerName,
    diceSkin,
    kitchenChefGender,
    parcheesiWins,
    monopolyWins,
    mirageWins,
    poolWins,
    hez2Wins,
    impostorWins,
    syncLocalProgressToCloud,
  ]);

  const prevPlayerCountRef = useRef(roomPlayers.length);
  useEffect(() => {
    const prev = prevPlayerCountRef.current;
    prevPlayerCountRef.current = roomPlayers.length;
    if (!isAIMode && inRoom && roomPlayers.length > prev && roomPlayers.length >= 2) {
      soundFx.roundWin();
      pushToast(t.toastPlayerJoined, 'success');
    }
  }, [roomPlayers.length, isAIMode, inRoom, pushToast, t.toastPlayerJoined]);

  useEffect(() => {
    if (!hostFailoverToast) return;
    const msg =
      hostFailoverToast.kind === 'restored'
        ? t.hostFailoverRestoredToast.replace('{name}', hostFailoverToast.hostName)
        : t.hostFailoverPromotedToast.replace('{name}', hostFailoverToast.hostName);
    pushToast(msg, 'accent');
  }, [hostFailoverToast, pushToast, t.hostFailoverPromotedToast, t.hostFailoverRestoredToast]);

  useEffect(() => {
    return onData((msg) => {
      if (!msg || typeof msg !== 'object' || !('type' in msg)) return;
      if (activeGamePeerHandlerRef.current) {
        try {
          activeGamePeerHandlerRef.current(msg);
        } catch (err) {
          console.warn('[TitritGames App] Safe message handler guard caught error:', err);
        }
      } else {
        pendingGameMessagesRef.current.push(msg);
        if (pendingGameMessagesRef.current.length > 24) {
          pendingGameMessagesRef.current.shift();
        }
      }
    });
  }, [onData]);

  const registerPeerHandler = useCallback((handler: ((msg: PeerMessage) => void) | null) => {
    activeGamePeerHandlerRef.current = handler;
    if (handler && pendingGameMessagesRef.current.length > 0) {
      const queued = pendingGameMessagesRef.current;
      pendingGameMessagesRef.current = [];
      for (const queuedMsg of queued) {
        try {
          handler(queuedMsg);
        } catch (err) {
          console.warn('[TitritGames App] Buffered message failed safely:', err);
        }
      }
    }
  }, []);

  // Support invite links (?room=XXXX) and fast testing (?autostart=1|parcheesi|monopoly)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const auto = params.get('autostart');
    if (auto === '1' || auto === 'room-menu') {
      startSoloMode(playerName);
      return;
    }
    if (auto === 'parcheesi' || auto === 'parchisi-duo') {
      startSoloMode(playerName);
      void startParcheesi();
      return;
    }
    if (auto === 'monopoly') {
      startSoloMode(playerName);
      void startMonopoly('hat', 'car');
      return;
    }
    if (auto === 'mirage') {
      startSoloMode(playerName);
      void startMirage();
      return;
    }
    if (auto === 'pool') {
      const guideParam = params.get('guide');
      const skinParam = params.get('skin');
      const clockParam = params.get('clock');
      const callParam = params.get('call');
      const tableSkin: PoolTableSkin =
        skinParam === 'girly' || skinParam === 'golden' ? skinParam : 'classic';
      startSoloMode(playerName);
      void startPool({
        guideEnabled: guideParam !== 'off',
        enableAimGuide: guideParam !== 'off',
        tableSkin,
        shotClockEnabled: clockParam === 'on',
        callPocketEnabled: callParam !== 'off',
      });
      return;
    }
    if (auto === 'hez2') {
      const botsRaw = Number(params.get('bots') ?? '1');
      const bots: 1 | 2 | 3 = botsRaw === 3 ? 3 : botsRaw === 2 ? 2 : 1;
      const stakeRaw = Number(params.get('stake') ?? '0');
      const stakeTier =
        stakeRaw === 50 || stakeRaw === 100 || stakeRaw === 250 || stakeRaw === 500
          ? stakeRaw
          : undefined;
      startSoloMode(playerName);
      void startHez2(bots, stakeTier);
      return;
    }
    if (auto === 'impostor') {
      startSoloMode(playerName);
      void startImpostor();
      return;
    }
    if (auto === 'onebody') {
      const rawMap = params.get('testMap');
      const testMapChoice: OneBodyMapChoice = isValidOneBodyMapId(rawMap) ? rawMap : 'museum';
      startSoloMode(playerName);
      void startOneBody(testMapChoice, { bypassLockForTest: Boolean(rawMap) });
      return;
    }
    if (auto === 'kitchen') {
      const rawMap = params.get('map') ?? params.get('testMap');
      const testKitchenChoice: KitchenMapChoice = isValidKitchenMapId(rawMap)
        ? rawMap
        : 'riad_kitchen';
      startSoloMode(playerName);
      void startKitchen(testKitchenChoice, { bypassLockForTest: Boolean(rawMap) });
      return;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Clean ?room=XXXX from URL bar once user enters a room so refresh never loops
  useEffect(() => {
    if (inRoom) {
      clearRoomQueryParamInBrowser();
    }
  }, [inRoom]);

  const handleCreateRoom = useCallback(() => {
    soundFx.click();
    void createRoom(playerName);
  }, [createRoom, playerName]);

  const handleJoinRoom = useCallback(
    (code: string) => {
      soundFx.click();
      void joinRoom(code, playerName).then((ok) => {
        if (ok) {
          clearRoomQueryParamInBrowser();
        }
      });
    },
    [joinRoom, playerName],
  );

  const handleStartSoloMode = useCallback(() => {
    soundFx.click();
    startSoloMode(playerName);
    pushToast(t.toastSoloStarted, 'accent');
  }, [playerName, startSoloMode, pushToast, t.toastSoloStarted]);

  const handleStartParcheesi = useCallback(() => {
    soundFx.click();
    pendingGameMessagesRef.current = [];
    void startParcheesi();
  }, [startParcheesi]);

  const handleStartMonopoly = useCallback(
    (hostToken: MonopolyTokenId, guestToken: MonopolyTokenId) => {
      soundFx.click();
      pendingGameMessagesRef.current = [];
      void startMonopoly(hostToken, guestToken);
    },
    [startMonopoly],
  );

  const handleStartMirage = useCallback(() => {
    soundFx.click();
    pendingGameMessagesRef.current = [];
    void startMirage();
  }, [startMirage]);

  const handleStartPool = useCallback(
    (options: PoolLaunchOptions) => {
      soundFx.click();
      pendingGameMessagesRef.current = [];
      void startPool(options);
    },
    [startPool],
  );

  const handleStartHez2 = useCallback(() => {
    soundFx.click();
    pendingGameMessagesRef.current = [];
    void startHez2();
  }, [startHez2]);

  const handleStartImpostor = useCallback(() => {
    soundFx.click();
    pendingGameMessagesRef.current = [];
    void startImpostor();
  }, [startImpostor]);

  const handleStartOneBody = useCallback(
    (mapChoice?: OneBodyMapChoice) => {
      soundFx.click();
      pendingGameMessagesRef.current = [];
      void startOneBody(mapChoice ?? oneBodyMapChoice);
    },
    [oneBodyMapChoice, startOneBody],
  );

  const handleStartKitchen = useCallback(
    (mapChoice?: KitchenMapChoice) => {
      soundFx.click();
      pendingGameMessagesRef.current = [];
      void startKitchen(mapChoice ?? kitchenMapChoice);
    },
    [kitchenMapChoice, startKitchen],
  );

  const handleReturnToRoomMenu = useCallback(() => {
    soundFx.click();
    setChatOpen(false);
    pendingGameMessagesRef.current = [];
    void returnToRoomMenu();
  }, [returnToRoomMenu, setChatOpen]);

  const handleConfirmLeaveRoom = useCallback(() => {
    soundFx.click();
    setLeaveModalOpen(false);
    leaveRoom();
  }, [leaveRoom]);

  const handleToggleSfx = useCallback(() => {
    toggleSfxMuted();
  }, [toggleSfxMuted]);

  const handleClaimFreeRefill = useCallback(() => {
    const ok = claimFreeRefill();
    if (ok) {
      pushToast(t.casinoRefillToast, 'success');
    }
  }, [claimFreeRefill, pushToast, t.casinoRefillToast]);

  const partnerMicMuted = isHost ? guestMicMuted : hostMicMuted;
  const hasLocalMic = Boolean(localStream && localStream.getAudioTracks().length > 0);

  return (
    <MotionConfig reducedMotion="user">
      <SplashScreen />

      {isRestoringSession && !inRoom && (
        <div
          data-testid="reconnecting-overlay"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#FAF7F2]/90 backdrop-blur-xs p-4"
        >
          <div className="rounded-3xl bg-white border border-[#EAE4DC] shadow-[0_12px_32px_rgba(31,36,45,0.10)] px-6 py-5 flex items-center gap-3">
            <Loader2 className="w-5 h-5 animate-spin text-[#FF6B57]" />
            <span className="text-sm font-extrabold text-[#1F242D]">{t.reconnectingTitle}</span>
          </div>
        </div>
      )}

      {screen === 'lobby' ? (
        <motion.div
          key="lobby-screen"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        >
          <LobbyView
            playerName={playerName}
            onPlayerNameChange={setPlayerName}
            initialJoinCode={initialJoinCode}
            connectionStatus={connectionStatus}
            statusMessage={statusMessage}
            micMuted={micMuted}
            micStatus={micStatus}
            micHint={micHint}
            sfxMuted={sfxMuted}
            onToggleMic={toggleMic}
            onToggleSfx={handleToggleSfx}
            onCreateRoom={handleCreateRoom}
            onCancelRoom={cancelRoom}
            onJoinRoom={handleJoinRoom}
            onStartSoloMode={handleStartSoloMode}
            walletCoins={walletCoins}
            onClaimFreeRefill={handleClaimFreeRefill}
          />
        </motion.div>
      ) : (
        <div className="h-[100dvh] overflow-hidden flex flex-col bg-[#FAF7F2] text-[#1F242D]">
          {screen !== 'room-menu' &&
            screen !== 'pool' &&
            screen !== 'hez2' &&
            screen !== 'mirage' &&
            screen !== 'impostor' &&
            screen !== 'onebody' &&
            screen !== 'kitchen' &&
            !isBoardFullscreen && (
            <SessionToolbar
              screen={screen}
              connectionMode={connectionMode}
              roomCode={roomCode}
              isHostOrAi={isHost || isAIMode}
              micMuted={micMuted}
              hasLocalMic={hasLocalMic}
              localAudioLevel={localAudioLevel}
              voiceStatus={voiceStatus}
              sfxMuted={sfxMuted}
              onToggleMic={toggleMic}
              onRetryVoiceCall={retryVoiceCall}
              onToggleSfx={handleToggleSfx}
              onOpenRules={() => setRulesOpen(true)}
              onOpenTrade={() => setTradeOpen(true)}
              canOpenTrade={monopolyCanOpenTrade}
              onReturnToRoomMenu={handleReturnToRoomMenu}
              onRequestLeaveRoom={() => setLeaveModalOpen(true)}
              onNotify={pushToast}
              isFullscreen={isBoardFullscreen}
              onToggleFullscreen={isBoardGameScreen ? handleToggleBoardFullscreen : undefined}
              activeStake={activeStake}
            />
          )}

          {screen === 'room-menu' && (
            <motion.div
              key="room-menu-screen"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="flex-1 min-h-0 flex flex-col overflow-hidden"
            >
              <RoomMenuView
                roomCode={roomCode}
                isHost={isHost}
                isGuest={isGuest}
                isAIMode={isAIMode}
                localRole={role}
                localSeat={localSeat}
                localPlayerId={localPlayerId}
                originalHostId={originalHostId}
                activeHostId={activeHostId}
                roomPlayers={roomPlayers}
                roomPresence={roomPresence}
                readyMap={readyMap}
                selectedLobbyGame={selectedLobbyGame}
                poolAimVotes={poolAimVotes}
                sessionScores={sessionScores}
                aiOpponentCount={aiOpponentCount}
                diceSkin={diceSkin}
                hostName={hostName}
                guestName={guestName}
                guestConnected={guestConnected}
                diceCount={diceCount}
                gameMode={gameMode}
                parcheesiWins={parcheesiWins}
                monopolyWins={monopolyWins}
                mirageWins={mirageWins}
                poolWins={poolWins}
                hez2Wins={hez2Wins}
                impostorWins={impostorWins}
                micMuted={micMuted}
                micStatus={micStatus}
                micHint={micHint}
                hasLocalMic={hasLocalMic}
                localAudioLevel={localAudioLevel}
                voiceStatus={voiceStatus}
                hostHasAudio={hostHasAudio}
                guestHasAudio={guestHasAudio}
                hostMicMuted={hostMicMuted}
                guestMicMuted={guestMicMuted}
                localSpeaking={localSpeaking}
                remoteSpeaking={remoteSpeaking}
                remoteSpeakingBySeat={remoteSpeakingBySeat}
                chatMessages={chatMessages}
                floatingReactions={floatingReactions}
                onSetDiceCount={setDiceCount}
                onSetGameMode={setGameMode}
                onSetAiOpponentCount={setAiOpponentCount}
                onSetDiceSkin={setDiceSkin}
                onStartParcheesi={handleStartParcheesi}
                onStartMonopoly={handleStartMonopoly}
                onStartMirage={handleStartMirage}
                onStartPool={handleStartPool}
                onStartHez2={handleStartHez2}
                onStartImpostor={handleStartImpostor}
                onStartOneBody={handleStartOneBody}
                onStartKitchen={handleStartKitchen}
                oneBodyMapChoice={oneBodyMapChoice}
                onSelectOneBodyMapChoice={setOneBodyMapChoice}
                kitchenMapChoice={kitchenMapChoice}
                onSelectKitchenMapChoice={setKitchenMapChoice}
                kitchenChefGender={kitchenChefGender}
                onSelectKitchenChefGender={setKitchenChefGender}
                onToggleMic={toggleMic}
                onRetryVoiceCall={retryVoiceCall}
                onRequestLeaveRoom={() => setLeaveModalOpen(true)}
                onSendChatMessage={sendChatMessage}
                onSendQuickReaction={sendQuickReaction}
                onSendRoomReaction={sendRoomReaction}
                reactionCooldownActive={reactionCooldownActive}
                reactionSfxMuted={reactionSfxMuted}
                onToggleReactionSfxMuted={toggleReactionSfxMuted}
                walletCoins={walletCoins}
                selectedStake={selectedStake}
                onSelectStake={setSelectedStake}
                onClaimFreeRefill={handleClaimFreeRefill}
                onToggleLocalReady={() => {
                  void toggleLocalReady();
                }}
                onSelectLobbyGame={(game) => {
                  void setSelectedLobbyGame(game);
                }}
                onTogglePoolAimVote={() => {
                  void togglePoolAimVote();
                }}
                onResetSessionScores={() => {
                  void resetRoomSessionScores();
                }}
                onNotify={pushToast}
              />
            </motion.div>
          )}

          {isMultiplayerMatchSyncing && (
            <div
              data-testid="match-syncing-guard"
              className="flex-1 min-h-0 flex items-center justify-center bg-[#FAF7F2] px-4"
            >
              <div className="rounded-2xl bg-white/95 border border-[#E5B53B]/55 shadow-[0_14px_36px_rgba(20,61,59,0.12)] px-6 py-4 flex items-center gap-3">
                <Loader2 className="w-5 h-5 animate-spin text-[#FF5E4D] shrink-0" />
                <span className="text-sm font-extrabold text-[#143D3B]">{t.syncingMatch}</span>
              </div>
            </div>
          )}

          <Suspense
            fallback={
              <div
                data-testid="game-chunk-loader"
                className="flex-1 min-h-0 flex items-center justify-center bg-[#FAF7F2] px-4"
              >
                <div className="rounded-2xl bg-white/95 border border-[#E5B53B]/55 shadow-[0_14px_36px_rgba(20,61,59,0.12)] px-6 py-4 flex items-center gap-3">
                  <Loader2 className="w-5 h-5 animate-spin text-[#FF5E4D] shrink-0" />
                  <span className="text-sm font-extrabold text-[#143D3B]">{t.syncingMatch}</span>
                </div>
              </div>
            }
          >
          {screen === 'parcheesi' && !isMultiplayerMatchSyncing && (
            <GameErrorBoundary
              resetKey={`${roomCode}-${screen}`}
              canReturnToRoomMenu={isHost || isAIMode}
              onReturnToRoomMenu={handleReturnToRoomMenu}
              title={t.errorBoundaryTitle}
              subtitle={t.errorBoundarySub}
              returnLabel={t.backToRoomMenu}
            >
              <motion.div
                key="parcheesi-screen"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="relative flex-1 min-h-0 flex flex-col overflow-hidden"
              >
                <ParchisiDuoGameView
                  localName={playerName}
                  partnerName={partnerName}
                  connectionMode={connectionMode}
                  localSeat={localSeat}
                  roomPlayers={roomPlayers}
                  localDiceSkin={diceSkin}
                  onSelectDiceSkin={setDiceSkin}
                  lockedDiceCount={diceCount}
                  lockedGameMode={gameMode}
                  roomGameState={roomGameState}
                  onCommitRoomGameState={commitRoomGameState}
                  micMuted={micMuted}
                  hasLocalMic={hasLocalMic}
                  localAudioLevel={localAudioLevel}
                  voiceStatus={voiceStatus}
                  partnerMicMuted={partnerMicMuted}
                  localSpeaking={localSpeaking}
                  remoteSpeaking={remoteSpeaking}
                  remoteSpeakingBySeat={remoteSpeakingBySeat}
                  onToggleMic={toggleMic}
                  onRetryVoiceCall={retryVoiceCall}
                  rulesOpen={rulesOpen}
                  onOpenRules={() => setRulesOpen(true)}
                  onCloseRules={() => setRulesOpen(false)}
                  onRecordVictory={recordParchisiVictory}
                  onSendPeerMessage={sendData}
                  registerPeerHandler={registerPeerHandler}
                  isHostOrAi={isHost || isAIMode}
                  onReturnToRoomMenu={handleReturnToRoomMenu}
                  onRequestLeaveRoom={() => setLeaveModalOpen(true)}
                  isFullscreen={isBoardFullscreen}
                  onToggleFullscreen={handleToggleBoardFullscreen}
                  onThrowReaction={(item, targetSeat) => {
                    void sendRoomReaction('throw', item, targetSeat);
                  }}
                  reactionCooldownActive={reactionCooldownActive}
                />

                {floatingReactions.length > 0 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none fixed inset-x-0 bottom-20 z-[45] flex justify-center overflow-hidden"
                  >
                    <div className="relative w-72 h-36">
                      {floatingReactions.map((r) => (
                        <div
                          key={r.id}
                          style={{ left: `calc(50% + ${r.offsetX}px)` }}
                          className="absolute bottom-0 -translate-x-1/2 flex flex-col items-center animate-bounce"
                        >
                          <span className="text-3xl drop-shadow-sm">{r.emoji}</span>
                          <span className="mt-0.5 px-2 py-0.5 rounded-full bg-white/95 border border-[#EAE4DC] text-[10px] font-bold text-[#1F242D] shadow-xs whitespace-nowrap">
                            {r.senderName}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            </GameErrorBoundary>
          )}

          {screen === 'monopoly' && !isMultiplayerMatchSyncing && (
            <GameErrorBoundary
              resetKey={`${roomCode}-${screen}`}
              canReturnToRoomMenu={isHost || isAIMode}
              onReturnToRoomMenu={handleReturnToRoomMenu}
              title={t.errorBoundaryTitle}
              subtitle={t.errorBoundarySub}
              returnLabel={t.backToRoomMenu}
            >
              <motion.div
                key="monopoly-screen"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="relative flex-1 min-h-0 flex flex-col overflow-hidden"
              >
                <MonopolyGameView
                  localName={playerName}
                  partnerName={partnerName}
                  connectionMode={connectionMode}
                  localSeat={localSeat}
                  roomPlayers={roomPlayers}
                  localDiceSkin={diceSkin}
                  onSelectDiceSkin={setDiceSkin}
                  localSpeaking={localSpeaking}
                  remoteSpeakingBySeat={remoteSpeakingBySeat}
                  roomMonopolyState={roomMonopolyState}
                  onCommitMonopolyState={commitMonopolyState}
                  onRecordVictory={recordMonopolyVictory}
                  onSendPeerMessage={sendData}
                  registerPeerHandler={registerPeerHandler}
                  isHostOrAi={isHost || isAIMode}
                  onReturnToRoomMenu={handleReturnToRoomMenu}
                  onRequestLeaveRoom={() => setLeaveModalOpen(true)}
                  micMuted={micMuted}
                  hasLocalMic={hasLocalMic}
                  localAudioLevel={localAudioLevel}
                  voiceStatus={voiceStatus}
                  onToggleMic={toggleMic}
                  onRetryVoiceCall={retryVoiceCall}
                  rulesOpen={rulesOpen}
                  onOpenRules={() => setRulesOpen(true)}
                  onCloseRules={() => setRulesOpen(false)}
                  tradeOpen={tradeOpen}
                  onOpenTrade={() => setTradeOpen(true)}
                  onCloseTrade={() => setTradeOpen(false)}
                  onCanOpenTradeChange={setMonopolyCanOpenTrade}
                  isFullscreen={isBoardFullscreen}
                  onToggleFullscreen={handleToggleBoardFullscreen}
                  onThrowReaction={(item, targetSeat) => {
                    void sendRoomReaction('throw', item, targetSeat);
                  }}
                  reactionCooldownActive={reactionCooldownActive}
                />

                {floatingReactions.length > 0 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none fixed inset-x-0 bottom-20 z-[45] flex justify-center overflow-hidden"
                  >
                    <div className="relative w-72 h-36">
                      {floatingReactions.map((r) => (
                        <div
                          key={r.id}
                          style={{ left: `calc(50% + ${r.offsetX}px)` }}
                          className="absolute bottom-0 -translate-x-1/2 flex flex-col items-center animate-bounce"
                        >
                          <span className="text-3xl drop-shadow-sm">{r.emoji}</span>
                          <span className="mt-0.5 px-2 py-0.5 rounded-full bg-white/95 border border-[#EAE4DC] text-[10px] font-bold text-[#1F242D] shadow-xs whitespace-nowrap">
                            {r.senderName}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            </GameErrorBoundary>
          )}

          {screen === 'mirage' && !isMultiplayerMatchSyncing && (
            <GameErrorBoundary
              resetKey={`${roomCode}-${screen}`}
              canReturnToRoomMenu={isHost || isAIMode}
              onReturnToRoomMenu={handleReturnToRoomMenu}
              title={t.errorBoundaryTitle}
              subtitle={t.errorBoundarySub}
              returnLabel={t.backToRoomMenu}
            >
              <motion.div
                key="mirage-screen"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="relative flex-1 min-h-0 flex flex-col overflow-hidden"
              >
                <MirageGame
                  connectionMode={connectionMode}
                  isHost={isHost}
                  isHostOrAi={isHost || isAIMode}
                  localSeat={localSeat}
                  roomPlayers={roomPlayers}
                  roomMirageState={roomMirageState}
                  sfxMuted={sfxMuted}
                  rulesOpen={rulesOpen}
                  onOpenRules={() => setRulesOpen(true)}
                  micMuted={micMuted}
                  hasLocalMic={hasLocalMic}
                  localAudioLevel={localAudioLevel}
                  voiceStatus={voiceStatus}
                  onToggleMic={toggleMic}
                  onRetryVoiceCall={retryVoiceCall}
                  localSpeaking={localSpeaking}
                  remoteSpeakingBySeat={remoteSpeakingBySeat}
                  onCloseRules={() => setRulesOpen(false)}
                  onCommitMirageState={commitMirageState}
                  onTransactMirageState={transactMirageState}
                  onSendPeerMessage={sendData}
                  registerPeerHandler={registerPeerHandler}
                  onSendRoomReaction={sendRoomReaction}
                  reactionCooldownActive={reactionCooldownActive}
                  onAppendSoloBotChat={appendSoloBotChatMessage}
                  onVictory={recordMirageVictory}
                  onBackToRoomMenu={handleReturnToRoomMenu}
                  onRequestLeaveRoom={() => setLeaveModalOpen(true)}
                  activeStake={activeStake}
                />
              </motion.div>
            </GameErrorBoundary>
          )}

          {screen === 'impostor' && !isMultiplayerMatchSyncing && (
            <GameErrorBoundary
              resetKey={`${roomCode}-${screen}`}
              canReturnToRoomMenu={isHost || isAIMode}
              onReturnToRoomMenu={handleReturnToRoomMenu}
              title={t.errorBoundaryTitle}
              subtitle={t.errorBoundarySub}
              returnLabel={t.backToRoomMenu}
            >
              <motion.div
                key="impostor-screen"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="relative flex-1 min-h-0 flex flex-col overflow-hidden"
              >
                <ImpostorGame
                  connectionMode={connectionMode}
                  isHost={isHost}
                  isHostOrAi={isHost || isAIMode}
                  localSeat={localSeat}
                  roomPlayers={roomPlayers}
                  roomImpostorState={roomImpostorState}
                  sfxMuted={sfxMuted}
                  rulesOpen={rulesOpen}
                  onOpenRules={() => setRulesOpen(true)}
                  onCloseRules={() => setRulesOpen(false)}
                  micMuted={micMuted}
                  hasLocalMic={hasLocalMic}
                  localAudioLevel={localAudioLevel}
                  voiceStatus={voiceStatus}
                  localSpeaking={localSpeaking}
                  remoteSpeakingBySeat={remoteSpeakingBySeat}
                  onToggleMic={toggleMic}
                  onRetryVoiceCall={retryVoiceCall}
                  onCommitImpostorState={commitImpostorState}
                  onTransactImpostorState={transactImpostorState}
                  onSendPeerMessage={sendData}
                  registerPeerHandler={registerPeerHandler}
                  onVictory={recordImpostorVictory}
                  onBackToRoomMenu={handleReturnToRoomMenu}
                  onRequestLeaveRoom={() => setLeaveModalOpen(true)}
                  activeStake={activeStake}
                />
              </motion.div>
            </GameErrorBoundary>
          )}

          {screen === 'pool' && !isMultiplayerMatchSyncing && (
            <GameErrorBoundary
              resetKey={`${roomCode}-${screen}`}
              canReturnToRoomMenu={isHost || isAIMode}
              onReturnToRoomMenu={handleReturnToRoomMenu}
              title={t.errorBoundaryTitle}
              subtitle={t.errorBoundarySub}
              returnLabel={t.backToRoomMenu}
            >
              <motion.div
                key="pool-screen"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="relative flex-1 min-h-0 flex flex-col overflow-hidden"
              >
                <LandscapeGameContainer
                  gameId="pool"
                  showFloatingToggle={false}
                  backdropColor="#0D1929"
                >
                  <PoolGameView
                    connectionMode={connectionMode}
                    isHost={isHost}
                    localSeat={localSeat}
                    roomPlayers={roomPlayers}
                    roomPresence={roomPresence}
                    roomPoolState={roomPoolState}
                    sfxMuted={sfxMuted}
                    micMuted={micMuted}
                    hasLocalMic={hasLocalMic}
                    localAudioLevel={localAudioLevel}
                    voiceStatus={voiceStatus}
                    localSpeaking={localSpeaking}
                    remoteSpeakingBySeat={remoteSpeakingBySeat}
                    onToggleMic={toggleMic}
                    onRetryVoiceCall={retryVoiceCall}
                    onCommitPoolState={commitPoolState}
                    onStartPool={startPool}
                    onSendPeerMessage={sendData}
                    registerPeerHandler={registerPeerHandler}
                    onThrowReaction={(item, targetSeat) => {
                      void sendRoomReaction('throw', item, targetSeat);
                    }}
                    reactionCooldownActive={reactionCooldownActive}
                    onRecordVictory={recordPoolVictory}
                    onReturnToRoomMenu={handleReturnToRoomMenu}
                    activeStake={activeStake}
                  />
                </LandscapeGameContainer>
              </motion.div>
            </GameErrorBoundary>
          )}

          {screen === 'hez2' && !isMultiplayerMatchSyncing && (
            <GameErrorBoundary
              resetKey={`${roomCode}-${screen}`}
              canReturnToRoomMenu={isHost || isAIMode}
              onReturnToRoomMenu={handleReturnToRoomMenu}
              title={t.errorBoundaryTitle}
              subtitle={t.errorBoundarySub}
              returnLabel={t.backToRoomMenu}
            >
              <motion.div
                key="hez2-screen"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="relative flex-1 min-h-0 flex flex-col overflow-hidden"
              >
                <Hez2Game
                  connectionMode={connectionMode}
                  isHost={isHost}
                  isHostOrAi={isHost || isAIMode}
                  localSeat={localSeat}
                  roomPlayers={roomPlayers}
                  roomHez2State={roomHez2State}
                  sfxMuted={sfxMuted}
                  micMuted={micMuted}
                  hasLocalMic={hasLocalMic}
                  localAudioLevel={localAudioLevel}
                  voiceStatus={voiceStatus}
                  localSpeaking={localSpeaking}
                  remoteSpeakingBySeat={remoteSpeakingBySeat}
                  onToggleMic={toggleMic}
                  onRetryVoiceCall={retryVoiceCall}
                  onCommitHez2State={commitHez2State}
                  onSendPeerMessage={sendData}
                  registerPeerHandler={registerPeerHandler}
                  onThrowReaction={(item, targetSeat) => {
                    void sendRoomReaction('throw', item, targetSeat);
                  }}
                  reactionCooldownActive={reactionCooldownActive}
                  onRecordVictory={recordHez2Victory}
                  onReturnToRoomMenu={handleReturnToRoomMenu}
                  onRequestLeaveRoom={() => setLeaveModalOpen(true)}
                  activeStake={activeStake}
                  walletCoins={walletCoins}
                />
              </motion.div>
            </GameErrorBoundary>
          )}

          {screen === 'onebody' && (
            <GameErrorBoundary
              resetKey={`${roomCode}-${screen}`}
              canReturnToRoomMenu={isHost || isAIMode}
              onReturnToRoomMenu={handleReturnToRoomMenu}
              title={t.errorBoundaryTitle}
              subtitle={t.errorBoundarySub}
              returnLabel={t.backToRoomMenu}
            >
              <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
                <LandscapeGameContainer
                  gameId="onebody"
                  showFloatingToggle={true}
                  backdropColor="#02030A"
                >
                  <OneBodyGame
                    isSoloMode={isAIMode}
                    isHost={isHost || isAIMode}
                    roomCode={roomCode}
                    localPlayerId={getOneBodySeatKey(localSeat)}
                    roomPlayers={roomPlayers}
                    syncedState={roomOneBodyState}
                    speakingPeerIds={[
                      ...(localSpeaking ? [getOneBodySeatKey(localSeat)] : []),
                      ...Object.entries(remoteSpeakingBySeat)
                        .filter(([, speaking]) => Boolean(speaking))
                        .map(([seatKey]) => getOneBodySeatKey(Number(seatKey))),
                    ]}
                    onPatchOneBodyState={patchOneBodyState}
                    onRematchOneBody={rematchOneBody}
                    onReportSoloOutcome={reportSoloOneBodyOutcome}
                    activeSoloMapId={soloOneBodyMapId}
                    selectedMapChoice={oneBodyMapChoice}
                    onSelectMapChoice={setOneBodyMapChoice}
                    activeStake={activeStake}
                    onReturnToRoomMenu={handleReturnToRoomMenu}
                    onLeaveRoom={() => setLeaveModalOpen(true)}
                  />
                </LandscapeGameContainer>
              </div>
            </GameErrorBoundary>
          )}

          {screen === 'kitchen' && (
            <GameErrorBoundary
              resetKey={`${roomCode}-${screen}`}
              canReturnToRoomMenu={isHost || isAIMode}
              onReturnToRoomMenu={handleReturnToRoomMenu}
              title={t.errorBoundaryTitle}
              subtitle={t.errorBoundarySub}
              returnLabel={t.backToRoomMenu}
            >
              <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
                <LandscapeGameContainer
                  gameId="kitchen"
                  showFloatingToggle={true}
                  backdropColor="#140D08"
                >
                  <KitchenGame
                    isSoloMode={isAIMode}
                    isHost={isHost || isAIMode}
                    roomCode={roomCode}
                    localPlayerId={getKitchenSeatKey(localSeat)}
                    localSeat={localSeat}
                    activeHostSeat={activeHostSeat}
                    roomPlayers={roomPlayers}
                    roomMatchId={roomMatchId}
                    roomStartedAt={roomStartedAt}
                    activeMapId={activeKitchenMapId}
                    selectedMapChoice={kitchenMapChoice}
                    onSelectMapChoice={setKitchenMapChoice}
                    localChefGender={kitchenChefGender}
                    activeStake={null}
                    onRematchKitchen={rematchKitchen}
                    onReportKitchenOutcome={reportKitchenShiftOutcome}
                    onReturnToRoomMenu={handleReturnToRoomMenu}
                    sfxMuted={sfxMuted}
                  />
                </LandscapeGameContainer>
              </div>
            </GameErrorBoundary>
          )}
          </Suspense>

          {/* Magnetic Draggable Messenger Chat Head (Room Lobby, Parcheesi, Monopoly & MIRAGE) */}
          <FloatingChatHead
            messages={chatMessages}
            localRole={role}
            localSeat={localSeat}
            unreadCount={unreadChatCount}
            chatOpen={chatOpen}
            onToggleChat={() => setChatOpen(!chatOpen)}
            onCloseChat={() => setChatOpen(false)}
            onSendMessage={sendChatMessage}
            onSendReaction={sendQuickReaction}
            onSendRoomReaction={sendRoomReaction}
            reactionCooldownActive={reactionCooldownActive}
            reactionSfxMuted={reactionSfxMuted}
            onToggleReactionSfxMuted={toggleReactionSfxMuted}
            quickBluffChips={screen === 'mirage' ? getMirageQuickBluffChips(lang) : undefined}
            mobileBottomSafeMargin={
              screen === 'room-menu' ? 164 : screen === 'parcheesi' ? 112 : undefined
            }
            anchorBottomLeft={screen === 'pool'}
            isInSalon={screen === 'room-menu'}
          />

          {/* Non-Blocking Playful Reactions Overlay (Throwables, Trails & Soundboard) */}
          <ReactionsOverlay
            latestReaction={latestReaction}
            roomPlayers={roomPlayers}
            sfxMuted={reactionSfxMuted}
          />

          {/* Non-Blocking 60fps GPU-Composited VIP Casino Chip Ante & Golden Coin Cascade Overlay */}
          <CasinoChipOverlay
            event={casinoAnimEvent}
            onComplete={dismissCasinoAnimEvent}
          />
        </div>
      )}

      {/* Subtle Non-Blocking Network Reconnect Pill (NEVER kicks players on transient offline blips) */}
      {inRoom && !isAIMode && isOfflineReconnecting && (
        <div
          role="status"
          data-testid="network-reconnecting-pill"
          className="fixed top-3 left-1/2 -translate-x-1/2 z-[65] pointer-events-none px-3"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#143D3B]/95 border border-[#E5B53B]/75 text-[#FFE699] text-xs font-extrabold shadow-[0_8px_24px_rgba(20,61,59,0.45)] backdrop-blur-md">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E5B53B]" />
            <span>{t.voiceStatusReconnecting}</span>
          </div>
        </div>
      )}

      {/* Mobile Audio Autoplay Recovery Pill */}
      {inRoom && audioAutoplayBlocked && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50 px-3">
          <button
            type="button"
            data-testid="tap-to-hear-partner"
            onClick={() => {
              void unlockRemoteAudio();
            }}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#143D3B] hover:bg-[#1C5752] text-[#FFE082] text-xs sm:text-sm font-extrabold shadow-[0_10px_28px_rgba(20,61,59,0.42)] border-2 border-[#E5B53B] whitespace-nowrap animate-bounce cursor-pointer"
          >
            <span>{t.tapToEnableVoice}</span>
          </button>
        </div>
      )}

      <LeaveRoomModal
        open={leaveModalOpen}
        onCancel={() => setLeaveModalOpen(false)}
        onConfirm={handleConfirmLeaveRoom}
      />

      <AuthModal onNotify={pushToast} />

      <ProfileModal
        playerName={playerName}
        walletCoins={walletCoins}
        isInActiveMatch={screen !== 'lobby' && screen !== 'room-menu'}
        onPlayerNameChange={setPlayerName}
        onNotify={pushToast}
      />

      <ToastStack toasts={toasts} />
    </MotionConfig>
  );
}
