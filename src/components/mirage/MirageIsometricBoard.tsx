import { useEffect, useMemo, useRef, useState } from 'react';
import type { RoomSeatIndex } from '../../types/duoplay';
import type { MirageState, MirageTileType } from '../../game/mirageTypes';
import { getVisibleTileForPlayer, tileToRowCol } from '../../game/mirageLogic';
import { MIRAGE_ISO_TILT_DEG, projectIsoTileCenter } from '../../game/mirageIso';
import {
  MIRAGE_LAYER_THEME,
  MirageCloudSvg,
  MirageCrownSvg,
  MirageLayerIcon,
  MiragePin3DSvg,
  MirageTrapCrackSvg,
  MirageTreasureGleamSvg,
} from './MirageArtwork';
import { MirageChibiFigurineSvg } from './MirageChibiArtwork';

export type MirageDockMode = 'move' | 'pin_safe' | 'pin_danger' | 'xray';

interface MirageIsometricBoardProps {
  state: MirageState;
  localPlayerOrderIndex: number;
  activeSeat: RoomSeatIndex;
  isMyTurn: boolean;
  dockMode: MirageDockMode;
  legalMoveSet: ReadonlySet<number>;
  validXRaySet: ReadonlySet<number>;
  activeFlipTile: { tileIndex: number; tileType: MirageTileType; seq: number } | null;
  activeXRayFx: {
    tileIndex: number;
    tileType: MirageTileType;
    verdict: 'caught_lying' | 'told_truth' | 'scanned';
    seq: number;
  } | null;
  waveFlipActive: boolean;
  onTileClick: (tileIndex: number) => void;
  getTileAriaLabel: (
    tileIndex: number,
    visibleLayer: MirageTileType,
    isMoveTarget: boolean,
    isXRayTarget: boolean,
  ) => string;
  isFullscreen?: boolean;
}

export function MirageIsometricBoard({
  state,
  localPlayerOrderIndex,
  activeSeat,
  isMyTurn,
  dockMode,
  legalMoveSet,
  validXRaySet,
  activeFlipTile,
  activeXRayFx,
  waveFlipActive,
  onTileClick,
  getTileAriaLabel,
  isFullscreen = false,
}: MirageIsometricBoardProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageBounds, setStageBounds] = useState<{ width: number; height: number }>({
    width: 480,
    height: 380,
  });

  // Track move hop counters per seat so each figurine plays a joyful bouncy hop when changing tiles
  const prevPositionsRef = useRef<Record<number, number>>({});
  const [hopSeqBySeat, setHopSeqBySeat] = useState<Record<number, number>>({});

  useEffect(() => {
    const prev = prevPositionsRef.current;
    let changed = false;
    const updates: Record<number, number> = {};
    for (const p of state.players) {
      if (prev[p.seat] !== undefined && prev[p.seat] !== p.position) {
        updates[p.seat] = (hopSeqBySeat[p.seat] ?? 0) + 1;
        changed = true;
      }
      prev[p.seat] = p.position;
    }
    if (changed) {
      setHopSeqBySeat((cur) => ({ ...cur, ...updates }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.players]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageBounds({ width: rect.width, height: rect.height });
      }
    };

    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => update());
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  // Compute responsive square island side so the 3D diamond + clouds + upright figurines fit cleanly with zero clipping
  const { slabSize, slabPad, gridSize, tileGap, figurineScale } = useMemo(() => {
    const padW = isFullscreen ? 12 : 20;
    const padH = isFullscreen ? 30 : 52;
    const maxCap = isFullscreen ? 520 : 404;
    const availW = Math.max(260, stageBounds.width - padW);
    const availH = Math.max(220, stageBounds.height - padH);
    const maxByW = availW / 1.43;
    const maxByH = availH / 0.84;
    const computedSlab = Math.max(198, Math.min(maxCap, Math.floor(Math.min(maxByW, maxByH))));
    const pad = computedSlab >= 290 ? 15 : 10;
    const gap = computedSlab >= 290 ? 7 : 5;
    const innerGrid = computedSlab - pad * 2;
    const scale = computedSlab / 320;
    return {
      slabSize: computedSlab,
      slabPad: pad,
      gridSize: innerGrid,
      tileGap: gap,
      figurineScale: scale,
    };
  }, [stageBounds.width, stageBounds.height, isFullscreen]);

  const crownPos = useMemo(() => {
    const { row, col } = tileToRowCol(state.crownTile);
    return projectIsoTileCenter(row, col, gridSize, tileGap);
  }, [state.crownTile, gridSize, tileGap]);

  // Group players by tile so shared tiles offset side-by-side cleanly
  const playersByTile = useMemo(() => {
    const map = new Map<number, RoomSeatIndex[]>();
    for (const p of state.players) {
      const list = map.get(p.position) ?? [];
      list.push(p.seat);
      map.set(p.position, list);
    }
    return map;
  }, [state.players]);

  const opponentPinnedTiles = useMemo(() => {
    const localSeat = state.players[localPlayerOrderIndex]?.seat;
    const set = new Set<number>();
    for (const pin of state.pins) {
      if (pin.seat !== localSeat) set.add(pin.tileIndex);
    }
    return set;
  }, [state.pins, state.players, localPlayerOrderIndex]);

  // Group pins by tile for upright overlay rendering
  const pinsByTile = useMemo(() => {
    const map = new Map<number, typeof state.pins>();
    for (const pin of state.pins) {
      const list = map.get(pin.tileIndex) ?? [];
      list.push(pin);
      map.set(pin.tileIndex, list);
    }
    return Array.from(map.entries());
  }, [state.pins]);

  return (
    <div
      ref={stageRef}
      dir="ltr"
      data-testid="mirage-board-frame"
      className="relative flex-1 min-h-0 w-full max-w-[680px] flex items-center justify-center overflow-visible select-none"
    >
      {/* AMBIENT FLOATING CLOUDS & TWINKLING PASTEL STARS (pointer-events-none) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
      >
        {/* Top-left cloud */}
        <div
          className="absolute mirage-cloud-drift-a opacity-90"
          style={{
            left: '3%',
            top: '6%',
          }}
        >
          <MirageCloudSvg className="w-16 sm:w-24 h-auto drop-shadow-[0_6px_12px_rgba(148,124,94,0.12)]" />
        </div>

        {/* Top-right cloud */}
        <div
          className="absolute mirage-cloud-drift-b opacity-85"
          style={{
            right: '3%',
            top: '10%',
          }}
        >
          <MirageCloudSvg className="w-14 sm:w-20 h-auto drop-shadow-[0_6px_12px_rgba(148,124,94,0.1)]" />
        </div>

        {/* Bottom-left soft cloud */}
        <div
          className="absolute mirage-cloud-drift-b opacity-80"
          style={{
            left: '5%',
            bottom: '8%',
          }}
        >
          <MirageCloudSvg className="w-14 sm:w-22 h-auto drop-shadow-[0_6px_10px_rgba(148,124,94,0.1)]" />
        </div>

        {/* Bottom-right soft cloud */}
        <div
          className="absolute mirage-cloud-drift-a opacity-75"
          style={{
            right: '6%',
            bottom: '10%',
          }}
        >
          <MirageCloudSvg className="w-12 sm:w-18 h-auto drop-shadow-[0_6px_10px_rgba(148,124,94,0.1)]" />
        </div>

        {/* Twinkling pastel stars */}
        <svg
          viewBox="0 0 20 20"
          className="absolute w-3.5 h-3.5 sm:w-4 sm:h-4 mirage-star-twinkle"
          style={{ left: '22%', top: '8%', animationDelay: '0s' }}
        >
          <path d="M10 1L12 8L19 10L12 12L10 19L8 12L1 10L8 8Z" fill="#E8B931" />
        </svg>
        <svg
          viewBox="0 0 20 20"
          className="absolute w-3 h-3 sm:w-3.5 sm:h-3.5 mirage-star-twinkle"
          style={{ right: '21%', top: '6%', animationDelay: '0.9s' }}
        >
          <path d="M10 1L12 8L19 10L12 12L10 19L8 12L1 10L8 8Z" fill="#FF8C7A" />
        </svg>
        <svg
          viewBox="0 0 20 20"
          className="absolute w-3 h-3 sm:w-3.5 sm:h-3.5 mirage-star-twinkle"
          style={{ left: '16%', bottom: '18%', animationDelay: '1.6s' }}
        >
          <path d="M10 1L12 8L19 10L12 12L10 19L8 12L1 10L8 8Z" fill="#68B684" />
        </svg>
        <svg
          viewBox="0 0 20 20"
          className="absolute w-3.5 h-3.5 mirage-star-twinkle"
          style={{ right: '18%', bottom: '20%', animationDelay: '2.2s' }}
        >
          <path d="M10 1L12 8L19 10L12 12L10 19L8 12L1 10L8 8Z" fill="#5BA4E5" />
        </svg>
      </div>

      {/* FLOATING ISLAND AMBIENT DROP SHADOW BELOW SLAB */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 rounded-full blur-xl"
        style={{
          width: `${Math.round(slabSize * 1.24)}px`,
          height: `${Math.round(slabSize * 0.56)}px`,
          transform: 'translate(-50%, -26%)',
          background:
            'radial-gradient(ellipse at center, rgba(130, 98, 64, 0.24) 0%, rgba(164, 134, 98, 0.1) 52%, transparent 76%)',
        }}
      />

      {/* CENTER ANCHOR FOR SYNCHRONIZED 3D ISOMETRIC ISLAND + UPRIGHT CHIBI/CROWN/PIN OVERLAY */}
      <div
        className="relative flex items-center justify-center"
        style={{
          width: `${Math.round(slabSize * 1.42)}px`,
          height: `${Math.round(slabSize * 0.86)}px`,
        }}
      >
        {/* 3D ISOMETRIC SCULPTED SANDY-BEIGE ISLAND SLAB + 25 TACTILE 3D TILES */}
        <div
          className={`mirage-iso-island-slab ${waveFlipActive ? 'mirage-island-ripple-pulse' : ''}`}
          style={{
            width: `${slabSize}px`,
            height: `${slabSize}px`,
            padding: `${slabPad}px`,
            borderRadius: `${slabSize >= 290 ? 28 : 22}px`,
            transform: `rotateX(${MIRAGE_ISO_TILT_DEG}deg) rotateZ(-45deg)`,
            background: 'linear-gradient(145deg, #F7ECDA 0%, #ECDAC0 58%, #E0C7A4 100%)',
            border: '2px solid #FFF8ED',
            boxShadow:
              'inset 0 2px 3px rgba(255,255,255,0.9), -2px 2px 0 #E1CAA7, -4px 4px 0 #D8BE98, -6px 6px 0 #CFB288, -8px 8px 0 #C6A67B, -10px 10px 0 #BC9A6E, -12px 12px 0 #B28E61, -15px 15px 0 #A48054, -20px 24px 32px rgba(72, 48, 22, 0.24)',
          }}
        >
          <div
            data-testid="mirage-grid"
            className="w-full h-full grid grid-cols-5 grid-rows-5"
            style={{ gap: `${tileGap}px` }}
          >
            {state.tiles.map((_, tileIndex) => {
              const { row, col } = tileToRowCol(tileIndex);
              const isRevealing = activeFlipTile?.tileIndex === tileIndex;
              const isXRayScanning = activeXRayFx?.tileIndex === tileIndex;

              const visibleLayer: MirageTileType = isRevealing
                ? activeFlipTile.tileType
                : isXRayScanning
                  ? activeXRayFx.tileType
                  : getVisibleTileForPlayer(state, localPlayerOrderIndex, tileIndex, null);

              const layerTheme =
                visibleLayer !== 'empty' ? MIRAGE_LAYER_THEME[visibleLayer] : null;

              const isMoveTarget = dockMode === 'move' && isMyTurn && legalMoveSet.has(tileIndex);
              const isPinTarget = dockMode === 'pin_safe' || dockMode === 'pin_danger';
              const isXRayTarget = dockMode === 'xray' && validXRaySet.has(tileIndex);
              const hasOpponentPin = opponentPinnedTiles.has(tileIndex);
              const isClickable =
                state.phase === 'PLAYING' && (isMoveTarget || isPinTarget || isXRayTarget);

              const isCornerStart = state.players.some((p) => p.startTile === tileIndex);

              // Extruded 3D tile shadows pointing straight down in isometric screen space (-X, +Y)
              const tileTopBackground = layerTheme
                ? layerTheme.tileTop
                : isMoveTarget
                  ? 'linear-gradient(145deg, #F4FFF7 0%, #DFFAE9 55%, #FFF4CE 100%)'
                  : isCornerStart
                    ? 'linear-gradient(145deg, #FFFDF9 0%, #FAF2E6 62%, #F1E4D1 100%)'
                    : 'linear-gradient(145deg, #FFFFFF 0%, #FFFBF5 58%, #F4ECE0 100%)';

              const edgeColor = layerTheme
                ? layerTheme.tileEdge
                : isMoveTarget
                  ? '#45B879'
                  : '#E4D7C5';

              const deepColor = layerTheme
                ? layerTheme.tileDeep
                : isMoveTarget
                  ? '#2D945C'
                  : '#D1C0A8';

              const tileBoxShadow = isXRayScanning
                ? `inset 0 2px 3px rgba(255,255,255,0.92), 0 0 0 2.5px #E8B931, -2px 2px 0 #D9A21B, -4px 4px 0 #BA860E, -6px 7px 14px rgba(232,185,49,0.5)`
                : isMoveTarget
                  ? `inset 0 2px 3px rgba(255,255,255,0.96), 0 0 0 2.5px #38C177, 0 0 14px rgba(56, 193, 119, 0.55), -1.5px 1.5px 0 ${edgeColor}, -3px 3px 0 ${deepColor}, -5px 6px 10px rgba(45, 148, 92, 0.25)`
                  : isXRayTarget && hasOpponentPin
                    ? `inset 0 2px 2px rgba(255,255,255,0.94), 0 0 0 2.5px #E8B931, 0 0 12px rgba(232,185,49,0.5), -1.5px 1.5px 0 ${edgeColor}, -3px 3px 0 ${deepColor}`
                    : `inset 0 2px 2px rgba(255,255,255,0.94), -1.5px 1.5px 0 ${edgeColor}, -3px 3px 0 ${deepColor}, -4.5px 5.5px 8px rgba(74, 52, 28, 0.16)`;

              return (
                <button
                  key={tileIndex}
                  type="button"
                  aria-label={getTileAriaLabel(tileIndex, visibleLayer, isMoveTarget, isXRayTarget)}
                  data-testid={`mirage-tile-${tileIndex}`}
                  data-tile-index={tileIndex}
                  data-visible-layer={visibleLayer}
                  data-legal-move={isMoveTarget ? 'true' : 'false'}
                  data-xray-target={isXRayTarget ? 'true' : 'false'}
                  onClick={() => onTileClick(tileIndex)}
                  style={{
                    background: tileTopBackground,
                    borderColor: isMoveTarget
                      ? '#38C177'
                      : isXRayScanning || (isXRayTarget && hasOpponentPin)
                        ? '#E8B931'
                        : layerTheme
                          ? layerTheme.border
                          : '#EFE6D9',
                    boxShadow: tileBoxShadow,
                    animationDelay: waveFlipActive ? `${(row + col) * 44}ms` : undefined,
                  }}
                  className={`mirage-iso-tile relative rounded-[10px] sm:rounded-[13px] border flex items-center justify-center touch-manipulation overflow-hidden ${
                    isClickable ? 'mirage-iso-tile--interactive cursor-pointer' : 'cursor-default'
                  } ${
                    isRevealing
                      ? visibleLayer === 'trap'
                        ? 'mirage-tile-crack-3d'
                        : 'mirage-tile-flip-3d'
                      : ''
                  } ${waveFlipActive ? 'mirage-wave-ripple' : ''}`}
                >
                  {/* Glossy specular top-left rim sheen */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-1 top-0.5 h-1.5 rounded-full bg-white/55"
                  />

                  {/* Unmistakable Pulsing Mint-Gold Glowing Ring on valid adjacent move tiles */}
                  {isMoveTarget && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-[2px] rounded-[8px] sm:rounded-[10px] border-2 border-[#32C276] bg-gradient-to-br from-[#6EE7B7]/25 to-[#FCD34D]/28 mirage-mint-gold-pulse"
                    />
                  )}

                  {/* Pin target subtle border highlight */}
                  {isPinTarget && (
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-[2px] rounded-[8px] sm:rounded-[10px] border border-dashed ${
                        dockMode === 'pin_safe' ? 'border-[#4CAF73]/70' : 'border-[#FF6B57]/70'
                      }`}
                    />
                  )}

                  {/* X-Ray selectable tile highlight */}
                  {isXRayTarget && (
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-[2px] rounded-[8px] sm:rounded-[10px] border-2 ${
                        hasOpponentPin
                          ? 'border-[#E8B931] bg-[#FEF5D6]/45 mirage-move-pulse'
                          : 'border-[#E8B931]/55 bg-[#FEF5D6]/18'
                      }`}
                    />
                  )}

                  {/* Active Golden X-Ray Scan Ring */}
                  {isXRayScanning && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-[10px] sm:rounded-[12px] border-[3px] border-[#E8B931] mirage-xray-ring z-20"
                    />
                  )}

                  {/* Etched Coral Cracked Glass OR Golden Treasure Boost Glass artwork */}
                  {visibleLayer === 'trap' && (
                    <span className="pointer-events-none absolute inset-0.5 flex items-center justify-center opacity-95">
                      <MirageTrapCrackSvg className="w-full h-full" />
                    </span>
                  )}
                  {visibleLayer === 'treasure' && (
                    <span className="pointer-events-none absolute inset-0.5 flex items-center justify-center opacity-95">
                      <MirageTreasureGleamSvg className="w-full h-full" />
                    </span>
                  )}

                  {/* Subtle corner dot indicator on empty starting corners */}
                  {visibleLayer === 'empty' && isCornerStart && !isMoveTarget && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none w-2 h-2 rounded-full bg-[#DECBB3]/70"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* ================================================================
            PIXEL-EXACT UPRIGHT 2D SVG OVERLAY (Golden Crown, 4 Chibi Figurines, 3D Pins, X-Ray Reveal)
            Never rotated or skewed — razor-sharp toybox artwork sorted by isometric depth!
           ================================================================ */}
        <div className="pointer-events-none absolute inset-0">
          {/* 1. Floating 3D Golden Crown with Ruby Gem */}
          <div
            data-testid="mirage-crown-token"
            style={{
              left: `calc(50% + ${crownPos.x.toFixed(1)}px)`,
              top: `calc(50% + ${(crownPos.y - 14 * figurineScale).toFixed(1)}px)`,
              zIndex: 18 + crownPos.depth * 4,
              transform: 'translate(-50%, -50%)',
            }}
            className="absolute transition-all duration-300 ease-out"
          >
            <div className="mirage-crown-hover">
              <MirageCrownSvg
                className={
                  slabSize >= 290
                    ? 'w-12 h-11 drop-shadow-[0_8px_14px_rgba(232,185,49,0.5)]'
                    : 'w-9 h-8 drop-shadow-[0_6px_10px_rgba(232,185,49,0.45)]'
                }
              />
            </div>
          </div>

          {/* 2. 4 Adorable Upright 3D Chibi Animal Figurines (Smooth glide + bouncy hop!) */}
          {state.players.map((pawn) => {
            const { row, col } = tileToRowCol(pawn.position);
            const pos = projectIsoTileCenter(row, col, gridSize, tileGap);
            const sharing = playersByTile.get(pawn.position) ?? [pawn.seat];
            const shareIdx = sharing.indexOf(pawn.seat);
            const shareCount = sharing.length;

            // Gentle side-by-side spacing when multiple figurines occupy one tile
            const spreadStep = slabSize >= 290 ? 15 : 11;
            const offsetX =
              shareCount === 1
                ? 0
                : (shareIdx - (shareCount - 1) / 2) * spreadStep;
            const offsetY = shareCount > 1 && shareIdx % 2 === 1 ? 4 : 0;

            const isActive = state.phase === 'PLAYING' && activeSeat === pawn.seat;
            const hopKey = hopSeqBySeat[pawn.seat] ?? 0;

            return (
              <div
                key={pawn.seat}
                data-testid={`mirage-pawn-${pawn.seat}`}
                style={{
                  left: '50%',
                  top: '50%',
                  zIndex: 20 + pos.depth * 4 + (isActive ? 2 : 0),
                  transform: `translate3d(${(pos.x + offsetX).toFixed(1)}px, ${(
                    pos.y +
                    offsetY -
                    18 * figurineScale
                  ).toFixed(1)}px, 0) translate(-50%, -50%)`,
                }}
                className="absolute transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
              >
                <div
                  key={hopKey}
                  className={hopKey > 0 ? 'mirage-chibi-hop' : isActive ? 'mirage-chibi-idle' : ''}
                >
                  <MirageChibiFigurineSvg
                    seat={pawn.seat}
                    shielded={pawn.shieldTurns > 0}
                    isActive={isActive}
                    className={
                      slabSize >= 290
                        ? 'w-[54px] h-[62px] drop-shadow-[0_6px_8px_rgba(31,36,45,0.2)]'
                        : 'w-[40px] h-[46px] drop-shadow-[0_4px_6px_rgba(31,36,45,0.18)]'
                    }
                  />
                </div>
              </div>
            );
          })}

          {/* 3. Floating Glowing 3D Promise Pins (✓ Safe / ✕ Danger) */}
          {pinsByTile.map(([tileIndex, tilePins]) => {
            const { row, col } = tileToRowCol(tileIndex);
            const pos = projectIsoTileCenter(row, col, gridSize, tileGap);
            return (
              <div
                key={tileIndex}
                data-testid={`mirage-tile-pins-${tileIndex}`}
                style={{
                  left: `calc(50% + ${(pos.x + 12 * figurineScale).toFixed(1)}px)`,
                  top: `calc(50% + ${(pos.y - 26 * figurineScale).toFixed(1)}px)`,
                  zIndex: 62 + pos.depth,
                  transform: 'translate(-50%, -50%)',
                }}
                className="absolute flex items-center gap-0.5 mirage-pin-bob"
              >
                {tilePins.slice(0, 2).map((pin) => {
                  const owner = state.players.find((pl) => pl.seat === pin.seat);
                  return (
                    <MiragePin3DSvg
                      key={pin.seat}
                      kind={pin.kind}
                      ownerColor={owner?.color ?? 'coral'}
                      compact={tilePins.length > 1 || slabSize < 260}
                    />
                  );
                })}
              </div>
            );
          })}

          {/* 4. Active Golden X-Ray Reveal Floating Badge */}
          {activeXRayFx && (() => {
            const { row, col } = tileToRowCol(activeXRayFx.tileIndex);
            const pos = projectIsoTileCenter(row, col, gridSize, tileGap);
            return (
              <div
                key={`xray-pop-${activeXRayFx.seq}`}
                style={{
                  left: `calc(50% + ${pos.x.toFixed(1)}px)`,
                  top: `calc(50% + ${(pos.y - 30 * figurineScale).toFixed(1)}px)`,
                  zIndex: 80,
                  transform: 'translate(-50%, -50%)',
                }}
                className="absolute px-2 py-1 rounded-full bg-[#FFFDF9] border-2 border-[#E8B931] shadow-[0_8px_20px_rgba(232,185,49,0.4)] flex items-center gap-1 text-[11px] font-black text-[#8F6106] mirage-pin-bob"
              >
                {activeXRayFx.tileType === 'empty' ? (
                  <span className="text-[#1D703E]">✓</span>
                ) : (
                  <MirageLayerIcon layer={activeXRayFx.tileType} className="w-4 h-4" />
                )}
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
