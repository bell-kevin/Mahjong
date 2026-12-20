// Tile faces drawn as SVG, so they stay sharp at any size and need no images.

import { memo, type ReactElement } from 'react';
import { type Kind, rankOf, suitOf, tileName } from '../engine/tiles.ts';

const W = 60;
const H = 80;
const FACE_H = 73;

const BLUE = '#1f4fa3';
const GREEN = '#17803d';
const RED = '#c4261d';
const INK = '#1b2433';

const NUMERALS = ['一', '二', '三', '四', '伍', '六', '七', '八', '九'];
const WIND_CHARS = ['東', '南', '西', '北'];
const FLOWER_CHARS = ['梅', '蘭', '菊', '竹'];
const SEASON_CHARS = ['春', '夏', '秋', '冬'];
const FLOWER_COLORS = ['#c2185b', '#7b3fa0', '#c77800', GREEN];
const SEASON_COLORS = [GREEN, RED, '#c77800', BLUE];

export const CJK_FONT = "'Mahjong Serif', 'Noto Serif TC', 'Noto Serif CJK TC', 'Songti TC', 'PMingLiU', 'SimSun', serif";

function Dot({ x, y, r, color }: { x: number; y: number; r: number; color: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={color} />
      <circle cx={x} cy={y} r={r * 0.62} fill="#fffaf0" />
      <circle cx={x} cy={y} r={r * 0.32} fill={color} />
    </g>
  );
}

type DotSpec = [number, number, string];

const DOT_LAYOUTS: Record<number, { r: number; dots: DotSpec[] }> = {
  2: { r: 9.5, dots: [[30, 21, GREEN], [30, 52, BLUE]] },
  3: { r: 8.5, dots: [[16, 16, BLUE], [30, 36.5, RED], [44, 57, GREEN]] },
  4: { r: 9, dots: [[18, 20, BLUE], [42, 20, GREEN], [18, 53, GREEN], [42, 53, BLUE]] },
  5: { r: 8, dots: [[17, 17, BLUE], [43, 17, GREEN], [30, 36.5, RED], [17, 56, GREEN], [43, 56, BLUE]] },
  6: { r: 7.6, dots: [[19, 15, GREEN], [41, 15, GREEN], [19, 37, RED], [41, 37, RED], [19, 59, RED], [41, 59, RED]] },
  7: {
    r: 6.4,
    dots: [[14, 11, GREEN], [30, 18, GREEN], [46, 25, GREEN], [19, 43, RED], [41, 43, RED], [19, 61, RED], [41, 61, RED]],
  },
  8: {
    r: 6.6,
    dots: [[19, 11, BLUE], [41, 11, BLUE], [19, 28, BLUE], [41, 28, BLUE], [19, 45, BLUE], [41, 45, BLUE], [19, 62, BLUE], [41, 62, BLUE]],
  },
  9: {
    r: 6.6,
    dots: [
      [14, 15, BLUE], [30, 15, BLUE], [46, 15, BLUE],
      [14, 36.5, RED], [30, 36.5, RED], [46, 36.5, RED],
      [14, 58, GREEN], [30, 58, GREEN], [46, 58, GREEN],
    ],
  },
};

function DotsFace({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <g>
        <circle cx={30} cy={36.5} r={21} fill={GREEN} />
        <circle cx={30} cy={36.5} r={17} fill="#fffaf0" />
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i * Math.PI) / 6;
          return <circle key={i} cx={30 + Math.cos(a) * 13.5} cy={36.5 + Math.sin(a) * 13.5} r={2.6} fill={BLUE} />;
        })}
        <circle cx={30} cy={36.5} r={8.5} fill={RED} />
        <circle cx={30} cy={36.5} r={4.5} fill="#fffaf0" />
        <circle cx={30} cy={36.5} r={2} fill={RED} />
      </g>
    );
  }
  const layout = DOT_LAYOUTS[rank];
  return (
    <g>
      {layout.dots.map(([x, y, c], i) => (
        <Dot key={i} x={x} y={y} r={layout.r} color={c} />
      ))}
    </g>
  );
}

function Stick({ x, y, h, color }: { x: number; y: number; h: number; color: string }) {
  const w = 6.2;
  return (
    <g>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={2.6} fill={color} />
      <rect x={x - w / 2 + 1.4} y={y - h / 2 + 1.5} width={1.3} height={h - 3} rx={0.6} fill="#ffffff" opacity={0.35} />
      <rect x={x - w / 2 - 0.6} y={y - 0.9} width={w + 1.2} height={1.8} rx={0.9} fill={color} stroke="#0b3d1c" strokeWidth={0.5} />
      <rect x={x - w / 2 - 0.4} y={y - h / 2} width={w + 0.8} height={1.6} rx={0.8} fill="#0b3d1c" opacity={0.55} />
      <rect x={x - w / 2 - 0.4} y={y + h / 2 - 1.6} width={w + 0.8} height={1.6} rx={0.8} fill="#0b3d1c" opacity={0.55} />
    </g>
  );
}

type StickSpec = [number, number, string];
const SG = GREEN;
const BAMBOO_LAYOUTS: Record<number, { h: number; sticks: StickSpec[] }> = {
  2: { h: 26, sticks: [[30, 21, SG], [30, 52, BLUE]] },
  3: { h: 25, sticks: [[30, 21, SG], [19, 52, BLUE], [41, 52, BLUE]] },
  4: { h: 25, sticks: [[19, 21, SG], [41, 21, BLUE], [19, 52, BLUE], [41, 52, SG]] },
  5: { h: 22, sticks: [[16, 19, SG], [44, 19, BLUE], [30, 36.5, RED], [16, 54, BLUE], [44, 54, SG]] },
  6: { h: 25, sticks: [[16, 21, SG], [30, 21, SG], [44, 21, SG], [16, 52, BLUE], [30, 52, BLUE], [44, 52, BLUE]] },
  7: {
    h: 19,
    sticks: [[30, 12.5, RED], [16, 36.5, SG], [30, 36.5, SG], [44, 36.5, SG], [16, 60, BLUE], [30, 60, BLUE], [44, 60, BLUE]],
  },
  8: {
    h: 25,
    sticks: [[12, 21, SG], [24, 21, BLUE], [36, 21, BLUE], [48, 21, SG], [12, 52, BLUE], [24, 52, SG], [36, 52, SG], [48, 52, BLUE]],
  },
  9: {
    h: 19,
    sticks: [
      [16, 13, SG], [30, 13, RED], [44, 13, BLUE],
      [16, 36.5, SG], [30, 36.5, RED], [44, 36.5, BLUE],
      [16, 60, SG], [30, 60, RED], [44, 60, BLUE],
    ],
  },
};

/** The bird on the 1 Bamboo. */
function Bird() {
  return (
    <g>
      {/* tail feathers */}
      {[-48, -28, -8, 12].map((deg, i) => (
        <g key={deg} transform={`rotate(${deg} 22 50)`}>
          <ellipse cx={22} cy={33} rx={4.2} ry={15} fill={i % 2 ? BLUE : GREEN} />
          <circle cx={22} cy={23} r={2.6} fill={RED} />
          <circle cx={22} cy={23} r={1.1} fill="#fffaf0" />
        </g>
      ))}
      {/* body */}
      <ellipse cx={33} cy={50} rx={13} ry={9.5} fill={GREEN} />
      <path d="M24 50 q9 9 20 -1 q-8 4 -20 1z" fill={BLUE} />
      {/* head */}
      <circle cx={44} cy={36} r={6.2} fill={GREEN} />
      <path d="M49.5 35.2 l6 1.8 l-6 1.8z" fill="#d18a00" />
      <circle cx={45.4} cy={34.8} r={1.5} fill="#fffaf0" />
      <circle cx={45.7} cy={34.8} r={0.8} fill={INK} />
      <path d="M41 30 q2 -6 6 -5 q-2 2 -3 6z" fill={RED} />
      {/* neck */}
      <path d="M39 40 q2 6 -3 10 l8 -2 q3 -5 0 -9z" fill={GREEN} />
      {/* legs */}
      <path d="M30 59 l-2 8 M36 59 l1 8" stroke="#d18a00" strokeWidth={1.6} strokeLinecap="round" />
    </g>
  );
}

function BambooFace({ rank }: { rank: number }) {
  if (rank === 1) return <Bird />;
  const layout = BAMBOO_LAYOUTS[rank];
  return (
    <g>
      {layout.sticks.map(([x, y, c], i) => (
        <Stick key={i} x={x} y={y} h={layout.h} color={c} />
      ))}
    </g>
  );
}

function Glyph({ char, y, size, color }: { char: string; y: number; size: number; color: string }) {
  return (
    <text
      x={30}
      y={y}
      textAnchor="middle"
      dominantBaseline="central"
      fontFamily={CJK_FONT}
      fontWeight={700}
      fontSize={size}
      fill={color}
    >
      {char}
    </text>
  );
}

function CharactersFace({ rank }: { rank: number }) {
  return (
    <g>
      <Glyph char={NUMERALS[rank - 1]} y={21} size={24} color={INK} />
      <Glyph char="萬" y={52} size={28} color={RED} />
    </g>
  );
}

function WhiteDragon() {
  return (
    <g fill="none" stroke={BLUE}>
      <rect x={12} y={11} width={36} height={51} rx={3} strokeWidth={3.2} />
      <rect x={18} y={17} width={24} height={39} rx={2} strokeWidth={1.4} />
    </g>
  );
}

function BonusFace({ kind }: { kind: Kind }) {
  const r = rankOf(kind);
  const isFlower = suitOf(kind) === 'flower';
  const color = (isFlower ? FLOWER_COLORS : SEASON_COLORS)[r - 1];
  const char = (isFlower ? FLOWER_CHARS : SEASON_CHARS)[r - 1];
  return (
    <g>
      {isFlower ? (
        <g opacity={0.9}>
          {Array.from({ length: 5 }, (_, i) => {
            const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
            return <circle key={i} cx={30 + Math.cos(a) * 5} cy={60 + Math.sin(a) * 5} r={3.8} fill={color} />;
          })}
          <circle cx={30} cy={60} r={2.6} fill="#f2c200" />
        </g>
      ) : (
        <g>
          <circle cx={30} cy={60} r={6.5} fill="none" stroke={color} strokeWidth={1.6} />
          <circle cx={30} cy={60} r={2.5} fill={color} />
        </g>
      )}
      <Glyph char={char} y={31} size={32} color={color} />
      <text x={51} y={13} textAnchor="middle" fontSize={11} fontWeight={700} fontFamily="system-ui, sans-serif" fill={color}>
        {r}
      </text>
    </g>
  );
}

function Face({ kind }: { kind: Kind }): ReactElement {
  const r = rankOf(kind);
  switch (suitOf(kind)) {
    case 'dots':
      return <DotsFace rank={r} />;
    case 'bamboo':
      return <BambooFace rank={r} />;
    case 'characters':
      return <CharactersFace rank={r} />;
    case 'wind':
      return <Glyph char={WIND_CHARS[r - 1]} y={37} size={42} color={INK} />;
    case 'dragon':
      if (r === 1) return <Glyph char="中" y={37} size={46} color={RED} />;
      if (r === 2) return <Glyph char="發" y={37} size={44} color={GREEN} />;
      return <WhiteDragon />;
    default:
      return <BonusFace kind={kind} />;
  }
}

/** Small corner index for players who don't read the Chinese characters. */
function cornerIndex(kind: Kind): { text: string; color: string } | null {
  const r = rankOf(kind);
  switch (suitOf(kind)) {
    case 'dots':
      return { text: String(r), color: BLUE };
    case 'bamboo':
      return { text: String(r), color: GREEN };
    case 'characters':
      return { text: String(r), color: RED };
    case 'wind':
      return { text: 'ESWN'[r - 1], color: INK };
    case 'dragon':
      return null;
    default:
      return null;
  }
}

export interface TileProps {
  kind?: Kind;
  /** Draw the back instead of the face. */
  back?: boolean;
  /** Width in CSS pixels; height follows. */
  width: number;
  showIndex?: boolean;
  /** Lie the tile on its side (a claimed tile in a meld). */
  sideways?: boolean;
  dim?: boolean;
  className?: string;
  title?: string;
}

function TileSvg({ kind, back, width, showIndex, sideways, dim, className, title }: TileProps) {
  const height = (width * H) / W;
  const label = back || kind === undefined ? 'Face-down tile' : tileName(kind);
  const index = !back && kind !== undefined && showIndex ? cornerIndex(kind) : null;
  const svg = (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width={width}
      height={height}
      role="img"
      aria-label={title ?? label}
      className={`tile-svg ${dim ? 'tile-dim' : ''}`}
      style={sideways ? { transform: 'rotate(-90deg)' } : undefined}
    >
      <title>{title ?? label}</title>
      {back ? (
        <>
          <rect x={1} y={5} width={58} height={74} rx={7} fill="#0f5132" />
          <rect x={1} y={1} width={58} height={FACE_H} rx={7} fill="url(#tile-back)" stroke="#0b3b24" strokeWidth={1} />
          <rect x={7} y={7} width={46} height={FACE_H - 12} rx={4} fill="none" stroke="#ffffff" strokeOpacity={0.25} strokeWidth={1.5} />
          <circle cx={30} cy={37} r={8} fill="none" stroke="#ffffff" strokeOpacity={0.22} strokeWidth={1.5} />
        </>
      ) : (
        <>
          <rect x={1} y={5} width={58} height={74} rx={7} style={{ fill: 'var(--tile-edge, #1d7a4f)' }} />
          <rect x={1} y={1} width={58} height={FACE_H} rx={7} fill="url(#tile-face)" stroke="#b9ad92" strokeWidth={0.8} />
          {kind !== undefined && (
            <g transform="translate(0 0.5)">
              <Face kind={kind} />
            </g>
          )}
          {index && (
            <text
              x={6.5}
              y={12}
              fontSize={10.5}
              fontWeight={800}
              fontFamily="system-ui, -apple-system, 'Segoe UI', sans-serif"
              fill={index.color}
            >
              {index.text}
            </text>
          )}
        </>
      )}
    </svg>
  );
  if (!sideways) return <span className={`tile ${className ?? ''}`}>{svg}</span>;
  return (
    <span className={`tile tile-sideways ${className ?? ''}`} style={{ width: height, height: width }}>
      {svg}
    </span>
  );
}

export const Tile = memo(TileSvg);

/** Shared gradients; render once near the root of the page. */
export function TileDefs() {
  return (
    <svg width={0} height={0} style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        <linearGradient id="tile-face" x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor="#fffef8" />
          <stop offset="0.7" stopColor="#f6efdf" />
          <stop offset="1" stopColor="#e9dfc6" />
        </linearGradient>
        <linearGradient id="tile-back" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1f8a5b" />
          <stop offset="1" stopColor="#126341" />
        </linearGradient>
      </defs>
    </svg>
  );
}
