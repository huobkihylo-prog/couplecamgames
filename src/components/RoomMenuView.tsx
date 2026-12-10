import type {
  ActiveGame,
  AiOpponentCount,
  DiceSkin,
  FloatingQuickReaction,
  KitchenChefGender,
  MicAccessStatus,
  ParchisiDiceCount,
  ParchisiMode,
  QuickReactionEmoji,
  RoomChatMessage,
  RoomPlayerSlot,
  RoomReactionKind,
  RoomRole,
  RoomSeatIndex,
  VoiceConnectionStatus,
} from '../types/duoplay';
import type { MonopolyTokenId } from '../game/monopolyTypes';
import type { PoolLaunchOptions } from '../game/poolTypes';
import type { StakeTier } from '../game/coinsEngine';
import type { OneBodyMapChoice } from '../games/onebody/oneBodyMap';
import type { KitchenMapChoice } from '../games/kitchen/kitchenMap';
import { RoomLobby } from './RoomLobby';

export interface RoomMenuViewProps {
  roomCode: string;
  isHost: boolean;
  isGuest: boolean;
  isAIMode: boolean;
  localRole: RoomRole;
  localSeat: RoomSeatIndex;
  localPlayerId?: string;
  originalHostId?: string;
  activeHostId?: string;
  roomPlayers: RoomPlayerSlot[];
  roomPresence?: Record<string, number>;
  readyMap?: Record<string, boolean>;
  selectedLobbyGame?: Exclude<ActiveGame, null>;
  poolAimVotes?: Record<string, boolean>;
  sessionScores?: Record<string, number>;
  aiOpponentCount: AiOpponentCount;
  diceSkin: DiceSkin;
  hostName: string;
  guestName: string;
  guestConnected: boolean;
  diceCount: ParchisiDiceCount;
  gameMode: ParchisiMode;
  parcheesiWins: number;
  monopolyWins: number;
  mirageWins: number;
  poolWins: number;
  hez2Wins: number;
  impostorWins?: number;
  micMuted: boolean;
  micStatus: MicAccessStatus;
  micHint: string | null;
  hasLocalMic: boolean;
  localAudioLevel: number;
  voiceStatus: VoiceConnectionStatus;
  hostHasAudio: boolean;
  guestHasAudio: boolean;
  hostMicMuted: boolean;
  guestMicMuted: boolean;
  localSpeaking: boolean;
  remoteSpeaking: boolean;
  remoteSpeakingBySeat: Record<number, boolean>;
  chatMessages: RoomChatMessage[];
  floatingReactions: FloatingQuickReaction[];
  onSetDiceCount: (count: ParchisiDiceCount) => void;
  onSetGameMode: (mode: ParchisiMode) => void;
  onSetAiOpponentCount: (count: AiOpponentCount) => void;
  onSetDiceSkin: (skin: DiceSkin) => void;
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
  onToggleMic: () => void;
  onRetryVoiceCall: () => void;
  onRequestLeaveRoom: () => void;
  onSendChatMessage: (text: string) => Promise<void>;
  onSendQuickReaction: (emoji: QuickReactionEmoji) => Promise<void>;
  onSendRoomReaction: (
    kind: RoomReactionKind,
    item: string,
    targetSeat?: RoomSeatIndex,
  ) => Promise<boolean> | void;
  reactionCooldownActive: boolean;
  reactionSfxMuted: boolean;
  onToggleReactionSfxMuted: () => void;
  walletCoins: number;
  selectedStake: StakeTier;
  onSelectStake: (tier: StakeTier) => void;
  onClaimFreeRefill: () => void;
  onToggleLocalReady?: () => void;
  onSelectLobbyGame?: (game: Exclude<ActiveGame, null>) => void;
  onTogglePoolAimVote?: () => void;
  onResetSessionScores?: () => void;
  onNotify?: (message: string, tone?: 'success' | 'info' | 'accent') => void;
}

export function RoomMenuView(props: RoomMenuViewProps) {
  return (
    <RoomLobby
      roomCode={props.roomCode}
      isHost={props.isHost}
      isAIMode={props.isAIMode}
      localSeat={props.localSeat}
      localPlayerId={props.localPlayerId}
      originalHostId={props.originalHostId}
      activeHostId={props.activeHostId}
      roomPlayers={props.roomPlayers}
      roomPresence={props.roomPresence}
      readyMap={props.readyMap}
      selectedLobbyGame={props.selectedLobbyGame}
      poolAimVotes={props.poolAimVotes}
      sessionScores={props.sessionScores}
      aiOpponentCount={props.aiOpponentCount}
      guestConnected={props.guestConnected}
      diceCount={props.diceCount}
      gameMode={props.gameMode}
      micMuted={props.micMuted}
      micStatus={props.micStatus}
      micHint={props.micHint}
      voiceStatus={props.voiceStatus}
      localSpeaking={props.localSpeaking}
      remoteSpeaking={props.remoteSpeaking}
      remoteSpeakingBySeat={props.remoteSpeakingBySeat}
      floatingReactions={props.floatingReactions}
      onSetDiceCount={props.onSetDiceCount}
      onSetAiOpponentCount={props.onSetAiOpponentCount}
      onStartParcheesi={props.onStartParcheesi}
      onStartMonopoly={props.onStartMonopoly}
      onStartMirage={props.onStartMirage}
      onStartPool={props.onStartPool}
      onStartHez2={props.onStartHez2}
      onStartImpostor={props.onStartImpostor}
      onStartOneBody={props.onStartOneBody}
      onStartKitchen={props.onStartKitchen}
      oneBodyMapChoice={props.oneBodyMapChoice}
      onSelectOneBodyMapChoice={props.onSelectOneBodyMapChoice}
      kitchenMapChoice={props.kitchenMapChoice}
      onSelectKitchenMapChoice={props.onSelectKitchenMapChoice}
      kitchenChefGender={props.kitchenChefGender}
      onSelectKitchenChefGender={props.onSelectKitchenChefGender}
      onRetryVoiceCall={props.onRetryVoiceCall}
      onRequestLeaveRoom={props.onRequestLeaveRoom}
      onSendRoomReaction={props.onSendRoomReaction}
      reactionCooldownActive={props.reactionCooldownActive}
      walletCoins={props.walletCoins}
      selectedStake={props.selectedStake}
      onSelectStake={props.onSelectStake}
      onClaimFreeRefill={props.onClaimFreeRefill}
      onToggleLocalReady={props.onToggleLocalReady}
      onSelectLobbyGame={props.onSelectLobbyGame}
      onTogglePoolAimVote={props.onTogglePoolAimVote}
      onResetSessionScores={props.onResetSessionScores}
      onNotify={props.onNotify}
    />
  );
}
