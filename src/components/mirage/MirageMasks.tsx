import {
  MirageCharacterAvatar,
  RoyalSealGem,
  type MirageCharacterAvatarProps,
} from './MirageCharacters';
import type { MirageMaskId } from '../../game/mirageTypes';
import type { MirageCharacterMood } from './mirageCharacterUtils';

export interface RoyalMaskCrestProps {
  mask: MirageMaskId;
  size?: MirageCharacterAvatarProps['size'];
  mood?: MirageCharacterMood;
  isSpeaking?: boolean;
  isActiveTurn?: boolean;
  eliminated?: boolean;
  timerProgress?: number;
  className?: string;
}

/**
 * Backward-compatible alias delegating cleanly to MirageCharacterAvatar.
 */
export function RoyalMaskCrest({
  mask,
  size = 'md',
  mood = 'idle',
  isSpeaking = false,
  isActiveTurn = false,
  eliminated = false,
  timerProgress,
  className = '',
}: RoyalMaskCrestProps) {
  return (
    <MirageCharacterAvatar
      character={mask}
      size={size}
      mood={mood}
      isSpeaking={isSpeaking}
      isActiveTurn={isActiveTurn}
      eliminated={eliminated}
      timerProgress={timerProgress}
      className={className}
    />
  );
}

export { RoyalSealGem };
