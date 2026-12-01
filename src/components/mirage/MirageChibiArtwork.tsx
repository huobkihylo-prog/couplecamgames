import type { RoomSeatIndex } from '../../types/duoplay';

export type MirageChibiKind = 'fox' | 'frogcat' | 'panda' | 'bear';

export const MIRAGE_CHIBI_META: Record<
  RoomSeatIndex,
  {
    kind: MirageChibiKind;
    baseLight: string;
    baseMid: string;
    baseDark: string;
    ring: string;
    pillBg: string;
    pillBorder: string;
  }
> = {
  0: {
    kind: 'fox',
    baseLight: '#FFB6AA',
    baseMid: '#FF6B57',
    baseDark: '#C94433',
    ring: '#FF6B57',
    pillBg: '#FFF1EE',
    pillBorder: '#FFC7BC',
  },
  1: {
    kind: 'frogcat',
    baseLight: '#A8E0BC',
    baseMid: '#68B684',
    baseDark: '#3E8A5A',
    ring: '#68B684',
    pillBg: '#ECF9F1',
    pillBorder: '#B7E6C9',
  },
  2: {
    kind: 'panda',
    baseLight: '#A4D2F9',
    baseMid: '#5BA4E5',
    baseDark: '#2E72B3',
    ring: '#5BA4E5',
    pillBg: '#ECF5FE',
    pillBorder: '#BBDDFB',
  },
  3: {
    kind: 'bear',
    baseLight: '#FCE49A',
    baseMid: '#F4C95D',
    baseDark: '#C79522',
    ring: '#E8B931',
    pillBg: '#FEF8E4',
    pillBorder: '#F5DF96',
  },
};

export function getChibiMetaForSeat(seat: RoomSeatIndex) {
  return MIRAGE_CHIBI_META[seat] ?? MIRAGE_CHIBI_META[0];
}

/**
 * Glossy 3D-shaded collectible chibi animal toy figurine standing upright on a circular pastel pedestal base.
 * Seat 0: Pastel Fox (Coral #FF6B57)
 * Seat 1: Frog-Hat Cat (Sage Green #68B684)
 * Seat 2: Pastel Panda (Sky Blue #5BA4E5)
 * Seat 3: Bear Explorer (Butter Yellow #F4C95D)
 */
export function MirageChibiFigurineSvg({
  seat,
  shielded = false,
  isActive = false,
  className = 'w-12 h-14',
}: {
  seat: RoomSeatIndex;
  shielded?: boolean;
  isActive?: boolean;
  className?: string;
}) {
  const meta = getChibiMetaForSeat(seat);
  const uid = `chibi-${seat}-${meta.kind}`;

  return (
    <svg
      viewBox="0 0 64 74"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-baseTop`} x1="16" y1="53" x2="48" y2="65" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={meta.baseLight} />
          <stop offset="55%" stopColor={meta.baseMid} />
          <stop offset="100%" stopColor={meta.baseDark} />
        </linearGradient>
        <linearGradient id={`${uid}-baseSide`} x1="14" y1="60" x2="50" y2="68" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={meta.baseMid} />
          <stop offset="100%" stopColor={meta.baseDark} />
        </linearGradient>
        <linearGradient id={`${uid}-foxFur`} x1="18" y1="14" x2="48" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF9B85" />
          <stop offset="52%" stopColor="#FF715C" />
          <stop offset="100%" stopColor="#E45340" />
        </linearGradient>
        <linearGradient id={`${uid}-frogHood`} x1="18" y1="12" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9CE0B4" />
          <stop offset="56%" stopColor="#68B684" />
          <stop offset="100%" stopColor="#459261" />
        </linearGradient>
        <linearGradient id={`${uid}-pandaBlue`} x1="18" y1="12" x2="48" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8EC6F7" />
          <stop offset="58%" stopColor="#5BA4E5" />
          <stop offset="100%" stopColor="#387EC0" />
        </linearGradient>
        <linearGradient id={`${uid}-bearFur`} x1="18" y1="16" x2="48" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBE193" />
          <stop offset="55%" stopColor="#F4C95D" />
          <stop offset="100%" stopColor="#D69F2C" />
        </linearGradient>
        <linearGradient id={`${uid}-cream`} x1="20" y1="20" x2="44" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#FFF8EE" />
          <stop offset="100%" stopColor="#EFE4D6" />
        </linearGradient>
      </defs>

      {/* Soft ambient ground drop shadow */}
      <ellipse
        cx="32"
        cy="66.5"
        rx={isActive ? 20 : 17.5}
        ry={isActive ? 5.6 : 4.8}
        fill="#1F242D"
        fillOpacity={isActive ? 0.24 : 0.17}
      />

      {/* Active turn golden-pastel floor halo */}
      {isActive && (
        <ellipse
          cx="32"
          cy="62.5"
          rx="22"
          ry="8.2"
          fill="none"
          stroke="#E8B931"
          strokeWidth="2.4"
          strokeOpacity="0.92"
        />
      )}

      {/* Pastel Shield dome when protected */}
      {shielded && (
        <ellipse
          cx="32"
          cy="36"
          rx="26"
          ry="29"
          fill="#E3F1FD"
          fillOpacity="0.34"
          stroke="#5BA4E5"
          strokeWidth="2.2"
          strokeDasharray="4 3"
        />
      )}

      {/* Sculpted 3D Circular Pastel Toy Pedestal Base */}
      <path
        d="M15 59.5V62.8C15 66.4 22.6 69.2 32 69.2C41.4 69.2 49 66.4 49 62.8V59.5H15Z"
        fill={`url(#${uid}-baseSide)`}
        stroke="#FFFFFF"
        strokeWidth="1.4"
      />
      <ellipse
        cx="32"
        cy="59.5"
        rx="17"
        ry="6.2"
        fill={`url(#${uid}-baseTop)`}
        stroke="#FFFFFF"
        strokeWidth="1.7"
      />
      <ellipse cx="27" cy="57.6" rx="7.2" ry="2.1" fill="#FFFFFF" fillOpacity="0.45" />

      {/* ================================================================
          SEAT 0 — CORAL PASTEL FOX (fluffy tail + pointed ears + glossy cheeks)
         ================================================================ */}
      {meta.kind === 'fox' && (
        <g>
          {/* Fluffy curled fox tail behind right side */}
          <path
            d="M42 53C52 52 57 44 54 36C51.5 31 45 34 43 41C41 47 40 50 42 53Z"
            fill={`url(#${uid}-foxFur)`}
            stroke="#7B3529"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M52.8 35.6C54.6 38.4 53.7 42.4 50.8 44.3C49.5 41.3 49.4 37.8 52.8 35.6Z"
            fill="#FFF8F0"
          />

          {/* Chubby sitting body */}
          <path
            d="M21 55.5C20.5 46.5 24 41.5 32 41.5C40 41.5 43.5 46.5 43 55.5C43 58.2 38.5 59.8 32 59.8C25.5 59.8 21 58.2 21 55.5Z"
            fill={`url(#${uid}-foxFur)`}
            stroke="#7B3529"
            strokeWidth="1.7"
          />
          {/* Cream chest fluff */}
          <path
            d="M26.5 44.5C28 43.5 36 43.5 37.5 44.5C38.5 50.5 36 56.5 32 56.5C28 56.5 25.5 50.5 26.5 44.5Z"
            fill={`url(#${uid}-cream)`}
          />
          {/* Cute little coral paws */}
          <ellipse cx="25.5" cy="57.4" rx="3.4" ry="2.2" fill="#FFF8F0" stroke="#7B3529" strokeWidth="1.3" />
          <ellipse cx="38.5" cy="57.4" rx="3.4" ry="2.2" fill="#FFF8F0" stroke="#7B3529" strokeWidth="1.3" />

          {/* Pointed Fox Ears */}
          <path
            d="M16.5 26L14.5 11.5L26.5 18.5Z"
            fill={`url(#${uid}-foxFur)`}
            stroke="#7B3529"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path d="M17.8 22.8L16.8 15.2L23.5 19.3Z" fill="#FFF2E8" />
          <path
            d="M47.5 26L49.5 11.5L37.5 18.5Z"
            fill={`url(#${uid}-foxFur)`}
            stroke="#7B3529"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path d="M46.2 22.8L47.2 15.2L40.5 19.3Z" fill="#FFF2E8" />

          {/* Round Chibi Fox Head */}
          <ellipse
            cx="32"
            cy="31"
            rx="16.5"
            ry="13.8"
            fill={`url(#${uid}-foxFur)`}
            stroke="#7B3529"
            strokeWidth="1.7"
          />
          {/* Cream fox cheek mask */}
          <path
            d="M16.2 33.2C18.8 30.8 24.5 31.4 32 34.4C39.5 31.4 45.2 30.8 47.8 33.2C46.5 40.4 40 44.5 32 44.5C24 44.5 17.5 40.4 16.2 33.2Z"
            fill={`url(#${uid}-cream)`}
          />
          {/* Glossy forehead sheen */}
          <ellipse cx="26.5" cy="22.5" rx="5.5" ry="2.6" transform="rotate(-14 26.5 22.5)" fill="#FFFFFF" fillOpacity="0.42" />
          {/* Rosy glossy cheeks */}
          <ellipse cx="21.5" cy="35.6" rx="3.2" ry="1.9" fill="#FF8E8E" fillOpacity="0.58" />
          <ellipse cx="42.5" cy="35.6" rx="3.2" ry="1.9" fill="#FF8E8E" fillOpacity="0.58" />
          {/* Sparkling eyes */}
          <circle cx="25" cy="31.2" r="2.7" fill="#2A2020" />
          <circle cx="24.2" cy="30.2" r="1.05" fill="#FFFFFF" />
          <circle cx="39" cy="31.2" r="2.7" fill="#2A2020" />
          <circle cx="38.2" cy="30.2" r="1.05" fill="#FFFFFF" />
          {/* Button nose & tiny smile */}
          <ellipse cx="32" cy="34.4" rx="2.1" ry="1.5" fill="#3B2420" />
          <path d="M29.7 36.8C30.8 38.2 33.2 38.2 34.3 36.8" stroke="#5A332A" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      )}

      {/* ================================================================
          SEAT 1 — SAGE GREEN FROG-HAT CAT (cream kitten wearing green frog hood)
         ================================================================ */}
      {meta.kind === 'frogcat' && (
        <g>
          {/* Little curled kitten tail */}
          <path
            d="M42 54C49 53 52.5 48 50 43.5"
            stroke="#D6BFA6"
            strokeWidth="3.6"
            strokeLinecap="round"
          />
          {/* Kitten body in pastel frog onesie */}
          <path
            d="M21 55.5C20.5 46.5 24 41.8 32 41.8C40 41.8 43.5 46.5 43 55.5C43 58.2 38.5 59.8 32 59.8C25.5 59.8 21 58.2 21 55.5Z"
            fill={`url(#${uid}-frogHood)`}
            stroke="#2D5E3F"
            strokeWidth="1.7"
          />
          {/* Cream tummy oval */}
          <ellipse cx="32" cy="51.8" rx="6.2" ry="5.6" fill={`url(#${uid}-cream)`} />
          {/* Cute cream paws */}
          <ellipse cx="25.5" cy="57.4" rx="3.3" ry="2.1" fill="#FFF8EE" stroke="#2D5E3F" strokeWidth="1.3" />
          <ellipse cx="38.5" cy="57.4" rx="3.3" ry="2.1" fill="#FFF8EE" stroke="#2D5E3F" strokeWidth="1.3" />

          {/* Two cute bump-up frog eyes on top of the hood */}
          <circle cx="22.5" cy="17" r="5.6" fill={`url(#${uid}-frogHood)`} stroke="#2D5E3F" strokeWidth="1.6" />
          <circle cx="22.5" cy="17" r="3.2" fill="#FFFFFF" />
          <circle cx="22.8" cy="17" r="1.6" fill="#233128" />
          <circle cx="22.1" cy="16.2" r="0.6" fill="#FFFFFF" />

          <circle cx="41.5" cy="17" r="5.6" fill={`url(#${uid}-frogHood)`} stroke="#2D5E3F" strokeWidth="1.6" />
          <circle cx="41.5" cy="17" r="3.2" fill="#FFFFFF" />
          <circle cx="41.2" cy="17" r="1.6" fill="#233128" />
          <circle cx="40.6" cy="16.2" r="0.6" fill="#FFFFFF" />

          {/* Frog Hood Outer Shell */}
          <ellipse
            cx="32"
            cy="31"
            rx="16.8"
            ry="14.2"
            fill={`url(#${uid}-frogHood)`}
            stroke="#2D5E3F"
            strokeWidth="1.7"
          />
          {/* Hood gloss */}
          <ellipse cx="32" cy="20.4" rx="5.2" ry="1.8" fill="#FFFFFF" fillOpacity="0.4" />

          {/* Sweet Cream Kitten Face peeking out */}
          <ellipse
            cx="32"
            cy="33.2"
            rx="12.5"
            ry="10.2"
            fill={`url(#${uid}-cream)`}
            stroke="#3B6E4E"
            strokeWidth="1.3"
          />
          {/* Rosy kitten cheeks */}
          <ellipse cx="23.5" cy="36.2" rx="2.7" ry="1.6" fill="#FF9EB5" fillOpacity="0.62" />
          <ellipse cx="40.5" cy="36.2" rx="2.7" ry="1.6" fill="#FF9EB5" fillOpacity="0.62" />
          {/* Kitten eyes */}
          <circle cx="26.5" cy="32.4" r="2.5" fill="#242930" />
          <circle cx="25.8" cy="31.5" r="0.95" fill="#FFFFFF" />
          <circle cx="37.5" cy="32.4" r="2.5" fill="#242930" />
          <circle cx="36.8" cy="31.5" r="0.95" fill="#FFFFFF" />
          {/* Tiny pink nose & ":3" cat mouth */}
          <path d="M30.5 34.4H33.5L32 36Z" fill="#FF8AA4" />
          <path
            d="M29.3 37.3C30.1 38.4 31.3 38.2 32 37.1C32.7 38.2 33.9 38.4 34.7 37.3"
            stroke="#5C4A42"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          {/* Mini whiskers */}
          <path d="M19.8 34.8H22.2M19.8 36.8H22.2M41.8 34.8H44.2M41.8 36.8H44.2" stroke="#9E8B7A" strokeWidth="1" strokeLinecap="round" />
        </g>
      )}

      {/* ================================================================
          SEAT 2 — SKY BLUE PASTEL PANDA (soft blue ears, patches, & paws)
         ================================================================ */}
      {meta.kind === 'panda' && (
        <g>
          {/* Chubby cream panda body */}
          <path
            d="M20.5 55.2C20 46 23.8 41.5 32 41.5C40.2 41.5 44 46 43.5 55.2C43.5 58.2 38.6 59.8 32 59.8C25.4 59.8 20.5 58.2 20.5 55.2Z"
            fill={`url(#${uid}-cream)`}
            stroke="#2B5B8C"
            strokeWidth="1.7"
          />
          {/* Sky-blue shoulder scarf / jacket band */}
          <path
            d="M22.2 45.2C25 47.4 39 47.4 41.8 45.2C40.8 42.4 37 41.5 32 41.5C27 41.5 23.2 42.4 22.2 45.2Z"
            fill={`url(#${uid}-pandaBlue)`}
          />
          {/* Soft blue panda arms & feet */}
          <ellipse cx="20.8" cy="49.5" rx="3.4" ry="4.6" transform="rotate(14 20.8 49.5)" fill={`url(#${uid}-pandaBlue)`} stroke="#2B5B8C" strokeWidth="1.4" />
          <ellipse cx="43.2" cy="49.5" rx="3.4" ry="4.6" transform="rotate(-14 43.2 49.5)" fill={`url(#${uid}-pandaBlue)`} stroke="#2B5B8C" strokeWidth="1.4" />
          <ellipse cx="25.8" cy="57.5" rx="3.6" ry="2.4" fill={`url(#${uid}-pandaBlue)`} stroke="#2B5B8C" strokeWidth="1.4" />
          <ellipse cx="38.2" cy="57.5" rx="3.6" ry="2.4" fill={`url(#${uid}-pandaBlue)`} stroke="#2B5B8C" strokeWidth="1.4" />

          {/* Round Sky-Blue Panda Ears */}
          <circle cx="19" cy="19" r="6" fill={`url(#${uid}-pandaBlue)`} stroke="#2B5B8C" strokeWidth="1.6" />
          <circle cx="45" cy="19" r="6" fill={`url(#${uid}-pandaBlue)`} stroke="#2B5B8C" strokeWidth="1.6" />

          {/* Plump Cream Panda Head */}
          <ellipse
            cx="32"
            cy="31"
            rx="16.4"
            ry="13.8"
            fill={`url(#${uid}-cream)`}
            stroke="#2B5B8C"
            strokeWidth="1.7"
          />
          {/* Gloss highlight on head */}
          <ellipse cx="28" cy="21.5" rx="5.5" ry="2.2" transform="rotate(-10 28 21.5)" fill="#FFFFFF" fillOpacity="0.85" />

          {/* Pastel Sky-Blue Panda Eye Patches */}
          <ellipse cx="24.6" cy="31.5" rx="4.5" ry="5.1" transform="rotate(18 24.6 31.5)" fill={`url(#${uid}-pandaBlue)`} />
          <ellipse cx="39.4" cy="31.5" rx="4.5" ry="5.1" transform="rotate(-18 39.4 31.5)" fill={`url(#${uid}-pandaBlue)`} />

          {/* Sparkling Eyes inside patches */}
          <circle cx="25.2" cy="31.3" r="2.3" fill="#1E2B3B" />
          <circle cx="24.5" cy="30.4" r="0.95" fill="#FFFFFF" />
          <circle cx="38.8" cy="31.3" r="2.3" fill="#1E2B3B" />
          <circle cx="38.1" cy="30.4" r="0.95" fill="#FFFFFF" />

          {/* Rosy cheeks + sweet snout */}
          <ellipse cx="20.4" cy="36.2" rx="2.6" ry="1.6" fill="#FF9EB5" fillOpacity="0.56" />
          <ellipse cx="43.6" cy="36.2" rx="2.6" ry="1.6" fill="#FF9EB5" fillOpacity="0.56" />
          <ellipse cx="32" cy="34.2" rx="2.3" ry="1.5" fill="#2B5B8C" />
          <path d="M29.6 36.8C30.8 38.2 33.2 38.2 34.4 36.8" stroke="#2B5B8C" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      )}

      {/* ================================================================
          SEAT 3 — BUTTER YELLOW BEAR EXPLORER (tiny beige safari hat!)
         ================================================================ */}
      {meta.kind === 'bear' && (
        <g>
          {/* Chubby honey-butter bear body */}
          <path
            d="M21 55.4C20.5 46.2 24 41.6 32 41.6C40 41.6 43.5 46.2 43 55.4C43 58.2 38.5 59.8 32 59.8C25.5 59.8 21 58.2 21 55.4Z"
            fill={`url(#${uid}-bearFur)`}
            stroke="#7A5612"
            strokeWidth="1.7"
          />
          {/* Explorer bandana / scarf */}
          <path
            d="M23.5 43.2C27.5 46.2 36.5 46.2 40.5 43.2L35.5 49L32 46.8L28.5 49Z"
            fill="#FF6B57"
            stroke="#7A5612"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          {/* Cute bear paws */}
          <ellipse cx="25.5" cy="57.4" rx="3.4" ry="2.2" fill="#FFF3D2" stroke="#7A5612" strokeWidth="1.3" />
          <ellipse cx="38.5" cy="57.4" rx="3.4" ry="2.2" fill="#FFF3D2" stroke="#7A5612" strokeWidth="1.3" />

          {/* Round Bear Ears peeking under hat */}
          <circle cx="18.6" cy="23.5" r="5.1" fill={`url(#${uid}-bearFur)`} stroke="#7A5612" strokeWidth="1.6" />
          <circle cx="18.6" cy="23.5" r="2.4" fill="#FFF3D2" />
          <circle cx="45.4" cy="23.5" r="5.1" fill={`url(#${uid}-bearFur)`} stroke="#7A5612" strokeWidth="1.6" />
          <circle cx="45.4" cy="23.5" r="2.4" fill="#FFF3D2" />

          {/* Plump Honey-Butter Bear Head */}
          <ellipse
            cx="32"
            cy="32.2"
            rx="15.8"
            ry="13.2"
            fill={`url(#${uid}-bearFur)`}
            stroke="#7A5612"
            strokeWidth="1.7"
          />
          {/* Cream bear muzzle */}
          <ellipse cx="32" cy="36.2" rx="6.8" ry="5.1" fill="#FFF7E2" />
          {/* Rosy cheeks */}
          <ellipse cx="21.8" cy="36.2" rx="2.9" ry="1.7" fill="#FF8F7A" fillOpacity="0.56" />
          <ellipse cx="42.2" cy="36.2" rx="2.9" ry="1.7" fill="#FF8F7A" fillOpacity="0.56" />
          {/* Sparkling bear eyes */}
          <circle cx="25.2" cy="31.8" r="2.5" fill="#2A2116" />
          <circle cx="24.5" cy="30.9" r="0.95" fill="#FFFFFF" />
          <circle cx="38.8" cy="31.8" r="2.5" fill="#2A2116" />
          <circle cx="38.1" cy="30.9" r="0.95" fill="#FFFFFF" />
          {/* Bear nose & smile */}
          <ellipse cx="32" cy="34.5" rx="2.3" ry="1.6" fill="#5A3C16" />
          <path d="M29.6 37.1C30.8 38.5 33.2 38.5 34.4 37.1" stroke="#5A3C16" strokeWidth="1.4" strokeLinecap="round" />

          {/* Tiny Beige Explorer Safari Hat tilted jauntily */}
          <g transform="rotate(-6 32 18)">
            <ellipse cx="32" cy="20.4" rx="16.5" ry="4.1" fill="#E9D8BE" stroke="#7A5612" strokeWidth="1.5" />
            <path
              d="M21 19.6C21 12.2 25.5 9.2 32 9.2C38.5 9.2 43 12.2 43 19.6Z"
              fill="#F4E6CE"
              stroke="#7A5612"
              strokeWidth="1.5"
            />
            <path d="M21.4 17.5C25 19 39 19 42.6 17.5" stroke="#FF6B57" strokeWidth="2.6" strokeLinecap="round" />
            <ellipse cx="28" cy="13.2" rx="3.4" ry="1.3" fill="#FFFFFF" fillOpacity="0.65" />
          </g>
        </g>
      )}
    </svg>
  );
}

/**
 * Matching mini chibi animal face badge for the 4 compact top player pills.
 */
export function MirageChibiFaceIcon({
  seat,
  className = 'w-6 h-6',
}: {
  seat: RoomSeatIndex;
  className?: string;
}) {
  const meta = getChibiMetaForSeat(seat);

  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="16" cy="16" r="14.8" fill={meta.pillBg} stroke={meta.ring} strokeWidth="1.8" />

      {meta.kind === 'fox' && (
        <g>
          <path d="M7.5 14L6.8 6.8L13.2 10.6Z" fill="#FF715C" stroke="#7B3529" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M24.5 14L25.2 6.8L18.8 10.6Z" fill="#FF715C" stroke="#7B3529" strokeWidth="1.2" strokeLinejoin="round" />
          <ellipse cx="16" cy="18" rx="9.2" ry="7.8" fill="#FF715C" stroke="#7B3529" strokeWidth="1.2" />
          <path d="M7.5 19.2C10 17.8 12.5 18 16 19.8C19.5 18 22 17.8 24.5 19.2C23.5 23.4 20 25.5 16 25.5C12 25.5 8.5 23.4 7.5 19.2Z" fill="#FFF8EE" />
          <circle cx="12.4" cy="17.8" r="1.45" fill="#2A2020" />
          <circle cx="19.6" cy="17.8" r="1.45" fill="#2A2020" />
          <ellipse cx="16" cy="19.8" rx="1.3" ry="0.95" fill="#3B2420" />
        </g>
      )}

      {meta.kind === 'frogcat' && (
        <g>
          <circle cx="10.8" cy="10.2" r="3.2" fill="#68B684" stroke="#2D5E3F" strokeWidth="1.2" />
          <circle cx="10.8" cy="10.2" r="1.6" fill="#FFFFFF" />
          <circle cx="10.8" cy="10.2" r="0.8" fill="#1F242D" />
          <circle cx="21.2" cy="10.2" r="3.2" fill="#68B684" stroke="#2D5E3F" strokeWidth="1.2" />
          <circle cx="21.2" cy="10.2" r="1.6" fill="#FFFFFF" />
          <circle cx="21.2" cy="10.2" r="0.8" fill="#1F242D" />
          <ellipse cx="16" cy="18.2" rx="9.5" ry="8" fill="#68B684" stroke="#2D5E3F" strokeWidth="1.2" />
          <ellipse cx="16" cy="19.4" rx="6.8" ry="5.6" fill="#FFF8EE" />
          <circle cx="13" cy="19" r="1.35" fill="#242930" />
          <circle cx="19" cy="19" r="1.35" fill="#242930" />
          <path d="M15 20.4H17L16 21.5Z" fill="#FF8AA4" />
        </g>
      )}

      {meta.kind === 'panda' && (
        <g>
          <circle cx="9.2" cy="10.6" r="3.4" fill="#5BA4E5" stroke="#2B5B8C" strokeWidth="1.2" />
          <circle cx="22.8" cy="10.6" r="3.4" fill="#5BA4E5" stroke="#2B5B8C" strokeWidth="1.2" />
          <ellipse cx="16" cy="18" rx="9.2" ry="7.8" fill="#FFFDF9" stroke="#2B5B8C" strokeWidth="1.2" />
          <ellipse cx="12" cy="18.2" rx="2.5" ry="2.8" fill="#5BA4E5" />
          <ellipse cx="20" cy="18.2" rx="2.5" ry="2.8" fill="#5BA4E5" />
          <circle cx="12.3" cy="18" r="1.25" fill="#1E2B3B" />
          <circle cx="19.7" cy="18" r="1.25" fill="#1E2B3B" />
          <ellipse cx="16" cy="20.1" rx="1.3" ry="0.9" fill="#2B5B8C" />
        </g>
      )}

      {meta.kind === 'bear' && (
        <g>
          <circle cx="9.4" cy="13.8" r="3" fill="#F4C95D" stroke="#7A5612" strokeWidth="1.2" />
          <circle cx="22.6" cy="13.8" r="3" fill="#F4C95D" stroke="#7A5612" strokeWidth="1.2" />
          <ellipse cx="16" cy="19" rx="8.8" ry="7.4" fill="#F4C95D" stroke="#7A5612" strokeWidth="1.2" />
          <ellipse cx="16" cy="21" rx="4.2" ry="3.1" fill="#FFF7E2" />
          <circle cx="12.5" cy="18.6" r="1.35" fill="#2A2116" />
          <circle cx="19.5" cy="18.6" r="1.35" fill="#2A2116" />
          <ellipse cx="16" cy="20.2" rx="1.3" ry="0.95" fill="#5A3C16" />
          {/* Tiny explorer hat */}
          <ellipse cx="16" cy="12" rx="8.6" ry="2.3" fill="#E9D8BE" stroke="#7A5612" strokeWidth="1.1" />
          <path d="M10.8 11.4C10.8 7.8 13 6.5 16 6.5C19 6.5 21.2 7.8 21.2 11.4Z" fill="#F4E6CE" stroke="#7A5612" strokeWidth="1.1" />
          <path d="M11.2 10.6C13.5 11.4 18.5 11.4 20.8 10.6" stroke="#FF6B57" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}
