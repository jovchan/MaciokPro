import React from 'react';
import { Tile, Suit, Wind, Dragon } from '@mahcok/shared';
import { MahjongTileIcon } from './icons.js';

export interface TileViewProps {
  tile?: Tile | null;
  faceDown?: boolean;
  isSelected?: boolean;
  isLastDiscard?: boolean;
  isMatching?: boolean;
  isSameSuit?: boolean;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  asDiv?: boolean;
  style?: React.CSSProperties;
}

const CHINESE_NUMBERS: Record<number, string> = {
  1: '一',
  2: '二',
  3: '三',
  4: '四',
  5: '伍',
  6: '六',
  7: '七',
  8: '八',
  9: '九',
};

const WIND_LABELS: Record<Wind, { kanji: string; english: string; indonesian: string }> = {
  east: { kanji: '東', english: 'East', indonesian: 'East' },
  south: { kanji: '南', english: 'South', indonesian: 'South' },
  west: { kanji: '西', english: 'West', indonesian: 'West' },
  north: { kanji: '北', english: 'North', indonesian: 'North' },
};

const DRAGON_LABELS: Record<Dragon, { kanji: string; english: string; indonesian: string; color: string }> = {
  red: { kanji: '中', english: 'Red', indonesian: 'Red', color: '#dc2626' },
  green: { kanji: '發', english: 'Green', indonesian: 'Green', color: '#16a34a' },
  white: { kanji: '白', english: 'White', indonesian: 'White', color: '#2563eb' },
};

export function getTileAriaLabel(tile?: Tile | null, faceDown?: boolean): string {
  if (faceDown || !tile) {
    return 'Face-down tile';
  }
  const { suit, value } = tile;
  if (suit === 'tong') return `Dots ${value} (Tong ${value})`;
  if (suit === 'tiao') return `Bamboo ${value} (Tiao ${value})`;
  if (suit === 'wan') return `Characters ${value} (Wan ${value})`;
  if (suit === 'wind') {
    const wind = value as Wind;
    return `Wind ${WIND_LABELS[wind]?.english || wind}`;
  }
  if (suit === 'dragon') {
    const dragon = value as Dragon;
    return `Dragon ${DRAGON_LABELS[dragon]?.english || dragon}`;
  }
  return `${suit} ${value}`;
}

export const TileView: React.FC<TileViewProps> = ({
  tile,
  faceDown = false,
  isSelected = false,
  isLastDiscard = false,
  isMatching = false,
  isSameSuit = false,
  size = 'md',
  onClick,
  disabled = false,
  className = '',
  asDiv = false,
  style,
}) => {
  const ariaLabel = getTileAriaLabel(tile, faceDown);

  // Traditional 3:4 aspect ratio sizes
  const sizeStyles = {
    sm: { width: 32, height: 42, fontSize: 13 },
    md: { width: 42, height: 56, fontSize: 17 },
    lg: { width: 54, height: 72, fontSize: 22 },
  }[size];

  if (faceDown || !tile) {
    const facedownStyle: React.CSSProperties = {
      width: `${sizeStyles.width}px`,
      height: `${sizeStyles.height}px`,
      border: '1px solid rgba(0,0,0,0.3)',
      ...style,
    };

    if (asDiv) {
      return (
        <div
          role="img"
          aria-label={ariaLabel}
          className={`mahjong-tile tile-facedown ${className}`}
          style={facedownStyle}
        >
          <div
            style={{
              width: '75%',
              height: '75%',
              borderRadius: '4px',
              border: '1px dashed rgba(255,255,255,0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MahjongTileIcon size={Math.round(sizeStyles.fontSize * 0.9)} color="rgba(255, 255, 255, 0.25)" />
          </div>
        </div>
      );
    }

    return (
      <button
        type="button"
        role="button"
        aria-label={ariaLabel}
        aria-pressed={false}
        disabled={disabled || !onClick}
        onClick={onClick}
        className={`mahjong-tile tile-facedown ${className}`}
        style={{
          ...facedownStyle,
          cursor: onClick && !disabled ? 'pointer' : 'default',
        }}
      >
        <div
          style={{
            width: '75%',
            height: '75%',
            borderRadius: '4px',
            border: '1px dashed rgba(255,255,255,0.15)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <MahjongTileIcon size={Math.round(sizeStyles.fontSize * 0.9)} color="rgba(255, 255, 255, 0.25)" />
        </div>
      </button>
    );
  }

  const { suit, value } = tile;
  const content = (
    <div
      className="tile-graphic"
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2px',
        pointerEvents: 'none',
      }}
    >
      {renderTileGraphic(suit, value, sizeStyles.fontSize)}
    </div>
  );

  const tileClasses = `mahjong-tile ${isSelected ? 'tile-selected' : ''} ${
    isLastDiscard ? 'tile-last-discard' : ''
  } ${isMatching ? 'tile-matching-highlight' : ''} ${
    isSameSuit ? 'tile-suit-highlight' : ''
  } ${className}`.trim().replace(/\s+/g, ' ');

  const tileStyle: React.CSSProperties = {
    width: `${sizeStyles.width}px`,
    height: `${sizeStyles.height}px`,
    cursor: onClick && !disabled ? 'pointer' : 'default',
    padding: '2px',
    userSelect: 'none',
    position: 'relative',
    boxSizing: 'border-box',
    ...style,
  };

  if (asDiv) {
    return (
      <div role="img" aria-label={ariaLabel} className={tileClasses} style={tileStyle}>
        {content}
      </div>
    );
  }

  return (
    <button
      type="button"
      role="button"
      aria-label={ariaLabel}
      aria-pressed={isSelected}
      disabled={disabled}
      onClick={onClick}
      className={tileClasses}
      style={tileStyle}
    >
      {content}
    </button>
  );
};

/* =========================================================================
   AUTHENTIC TRADITIONAL MAHJONG TILE ART RENDERERS
   ========================================================================= */

function renderTileGraphic(suit: Suit, value: any, fontSize: number): React.ReactNode {
  if (suit === 'tong') {
    return renderTongGraphic(value as number);
  }
  if (suit === 'tiao') {
    return renderTiaoGraphic(value as number);
  }
  if (suit === 'wan') {
    return renderWanGraphic(value as number, fontSize);
  }
  if (suit === 'wind') {
    return renderWindGraphic(value as Wind, fontSize);
  }
  if (suit === 'dragon') {
    return renderDragonGraphic(value as Dragon, fontSize);
  }
  return <span>{String(value)}</span>;
}

/* -------------------------------------------------------------------------
   1. TONG (DOTS / WHEELS) - Concentric Target Rings
   ------------------------------------------------------------------------- */

const TargetDot: React.FC<{
  cx: number;
  cy: number;
  r: number;
  color: 'green' | 'red' | 'blue' | 'black';
}> = ({ cx, cy, r, color }) => {
  const stroke =
    color === 'red'
      ? '#dc2626'
      : color === 'green'
      ? '#15803d'
      : color === 'blue'
      ? '#1e40af'
      : '#111827';

  return (
    <g>
      {/* Outer concentric ring */}
      <circle cx={cx} cy={cy} r={r} fill="#ffffff" stroke={stroke} strokeWidth={r * 0.28} />
      {/* Inner concentric ring */}
      <circle cx={cx} cy={cy} r={r * 0.54} fill="none" stroke={stroke} strokeWidth={r * 0.22} />
      {/* Central pip */}
      <circle cx={cx} cy={cy} r={r * 0.24} fill={stroke} />
    </g>
  );
};

function renderTongGraphic(num: number): React.ReactNode {
  // 1 Tong: Iconic large floral medallion
  if (num === 1) {
    const c = 18;
    const r = 15;
    return (
      <svg width="100%" height="100%" viewBox="0 0 36 48">
        <g transform="translate(0, 0)">
          {/* Outer ring */}
          <circle cx={c} cy="24" r={r} fill="#ffffff" stroke="#15803d" strokeWidth="1.8" />
          <circle
            cx={c}
            cy="24"
            r={r * 0.88}
            fill="none"
            stroke="#15803d"
            strokeWidth="0.9"
            strokeDasharray="2 1.5"
          />

          {/* 8 Flower Petals */}
          {Array.from({ length: 8 }).map((_, i) => {
            const angle = (i * Math.PI) / 4;
            const px = c + Math.cos(angle) * (r * 0.62);
            const py = 24 + Math.sin(angle) * (r * 0.62);
            return (
              <ellipse
                key={i}
                cx={px}
                cy={py}
                rx={r * 0.22}
                ry={r * 0.13}
                transform={`rotate(${i * 45} ${px} ${py})`}
                fill={i % 2 === 0 ? '#15803d' : '#dc2626'}
              />
            );
          })}

          {/* Core medallion */}
          <circle cx={c} cy="24" r={r * 0.4} fill="#ffffff" stroke="#dc2626" strokeWidth="1.5" />
          <circle cx={c} cy="24" r={r * 0.24} fill="#dc2626" />
          <circle cx={c} cy="24" r={r * 0.08} fill="#facc15" />
        </g>
      </svg>
    );
  }

  // 2 - 9 Tong: Target rings on standard 36x48 canvas
  return (
    <svg width="100%" height="100%" viewBox="0 0 36 48">
      {num === 2 && (
        <>
          <TargetDot cx={18} cy={14} r={6.8} color="green" />
          <TargetDot cx={18} cy={34} r={6.8} color="green" />
        </>
      )}

      {num === 3 && (
        <>
          <TargetDot cx={10} cy={12} r={5.2} color="green" />
          <TargetDot cx={18} cy={24} r={5.2} color="red" />
          <TargetDot cx={26} cy={36} r={5.2} color="green" />
        </>
      )}

      {num === 4 && (
        <>
          <TargetDot cx={11} cy={14} r={5.2} color="green" />
          <TargetDot cx={25} cy={14} r={5.2} color="black" />
          <TargetDot cx={11} cy={34} r={5.2} color="black" />
          <TargetDot cx={25} cy={34} r={5.2} color="green" />
        </>
      )}

      {num === 5 && (
        <>
          <TargetDot cx={10} cy={12} r={5} color="green" />
          <TargetDot cx={26} cy={12} r={5} color="black" />
          <TargetDot cx={18} cy={24} r={5.6} color="red" />
          <TargetDot cx={10} cy={36} r={5} color="black" />
          <TargetDot cx={26} cy={36} r={5} color="green" />
        </>
      )}

      {num === 6 && (
        <>
          <TargetDot cx={12} cy={11} r={4.6} color="green" />
          <TargetDot cx={24} cy={11} r={4.6} color="green" />
          <TargetDot cx={12} cy={24} r={4.6} color="red" />
          <TargetDot cx={24} cy={24} r={4.6} color="red" />
          <TargetDot cx={12} cy={37} r={4.6} color="red" />
          <TargetDot cx={24} cy={37} r={4.6} color="red" />
        </>
      )}

      {num === 7 && (
        <>
          <TargetDot cx={9} cy={10} r={4} color="green" />
          <TargetDot cx={18} cy={15} r={4} color="green" />
          <TargetDot cx={27} cy={20} r={4} color="green" />
          <TargetDot cx={12} cy={30} r={4.2} color="red" />
          <TargetDot cx={24} cy={30} r={4.2} color="red" />
          <TargetDot cx={12} cy={40} r={4.2} color="red" />
          <TargetDot cx={24} cy={40} r={4.2} color="red" />
        </>
      )}

      {num === 8 && (
        <>
          <TargetDot cx={12} cy={9} r={3.8} color="black" />
          <TargetDot cx={24} cy={9} r={3.8} color="black" />
          <TargetDot cx={12} cy={19} r={3.8} color="black" />
          <TargetDot cx={24} cy={19} r={3.8} color="black" />
          <TargetDot cx={12} cy={29} r={3.8} color="black" />
          <TargetDot cx={24} cy={29} r={3.8} color="black" />
          <TargetDot cx={12} cy={39} r={3.8} color="black" />
          <TargetDot cx={24} cy={39} r={3.8} color="black" />
        </>
      )}

      {num === 9 && (
        <>
          <TargetDot cx={9} cy={10} r={3.8} color="green" />
          <TargetDot cx={18} cy={10} r={3.8} color="green" />
          <TargetDot cx={27} cy={10} r={3.8} color="green" />
          <TargetDot cx={9} cy={24} r={3.8} color="red" />
          <TargetDot cx={18} cy={24} r={3.8} color="red" />
          <TargetDot cx={27} cy={24} r={3.8} color="red" />
          <TargetDot cx={9} cy={38} r={3.8} color="green" />
          <TargetDot cx={18} cy={38} r={3.8} color="green" />
          <TargetDot cx={27} cy={38} r={3.8} color="green" />
        </>
      )}
    </svg>
  );
}

/* -------------------------------------------------------------------------
   2. TIAO (BAMBOO) - Traditional Bamboo Stalks & Iconic Sparrow
   ------------------------------------------------------------------------- */

const BambooStalk: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  color?: 'green' | 'red';
  rot?: number;
}> = ({ x, y, w, h, color = 'green', rot = 0 }) => {
  const stroke = color === 'red' ? '#dc2626' : '#15803d';
  const midY = y + h / 2;

  return (
    <g transform={rot ? `rotate(${rot} ${x + w / 2} ${y + h / 2})` : undefined}>
      {/* Top stalk node */}
      <rect x={x} y={y} width={w} height={h * 0.44} rx={w * 0.35} fill={stroke} />
      {/* Middle bamboo joint band */}
      <line
        x1={x - 0.8}
        y1={midY}
        x2={x + w + 0.8}
        y2={midY}
        stroke={stroke}
        strokeWidth={1.4}
        strokeLinecap="round"
      />
      <circle cx={x + w / 2} cy={midY} r={w * 0.22} fill="#ffffff" />
      {/* Bottom stalk node */}
      <rect x={x} y={y + h * 0.54} width={w} height={h * 0.44} rx={w * 0.35} fill={stroke} />
    </g>
  );
};

function renderTiaoGraphic(num: number): React.ReactNode {
  // 1 Tiao: Traditional Sparrow / Bird perched on bamboo branch
  if (num === 1) {
    return (
      <svg width="100%" height="100%" viewBox="0 0 36 48">
        {/* Bamboo perch branch */}
        <rect x="5" y="34" width="26" height="3" rx="1.5" fill="#15803d" />
        <path d="M7 34 C5 31 3 31 2 32" stroke="#15803d" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M29 34 C31 31 33 31 34 32" stroke="#15803d" strokeWidth="1.5" strokeLinecap="round" />

        {/* Tail feathers */}
        <path d="M16 35 C15 41 12 45 10 47 C13 44 16 41 17 36" fill="#dc2626" />
        <path d="M19 35 C20 41 22 45 24 47 C22 44 20 41 19 36" fill="#15803d" />

        {/* Body */}
        <ellipse cx="18" cy="23" rx="7.5" ry="11" fill="#15803d" />
        <ellipse cx="14" cy="24" rx="4.5" ry="7.5" fill="#dc2626" />

        {/* Wing detail */}
        <path d="M19 18 Q27 23 23 31 Q18 28 19 18 Z" fill="#ffffff" stroke="#15803d" strokeWidth="1.2" />

        {/* Head */}
        <circle cx="13" cy="11" r="5.5" fill="#15803d" />
        {/* Eye */}
        <circle cx="11.5" cy="10" r="1.5" fill="#ffffff" />
        <circle cx="11" cy="10" r="0.8" fill="#111827" />
        {/* Beak */}
        <polygon points="8,10 3,12 8,14" fill="#dc2626" />

        {/* Crest */}
        <path d="M15 6 C15 2 12 1 9 2" stroke="#dc2626" strokeWidth="1.5" strokeLinecap="round" fill="none" />
        <path d="M17 7 C18 3 16 1 13 1" stroke="#15803d" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      </svg>
    );
  }

  // 2 - 9 Tiao: Authentic bamboo arrangements
  const sw = 4;
  const sh = 17;

  return (
    <svg width="100%" height="100%" viewBox="0 0 36 48">
      {num === 2 && (
        <>
          <BambooStalk x={16} y={5} w={sw} h={sh} color="green" />
          <BambooStalk x={16} y={26} w={sw} h={sh} color="green" />
        </>
      )}

      {num === 3 && (
        <>
          <BambooStalk x={16} y={5} w={sw} h={sh} color="green" />
          <BambooStalk x={9} y={26} w={sw} h={sh} color="green" />
          <BambooStalk x={23} y={26} w={sw} h={sh} color="green" />
        </>
      )}

      {num === 4 && (
        <>
          <BambooStalk x={9} y={5} w={sw} h={sh} color="green" />
          <BambooStalk x={23} y={5} w={sw} h={sh} color="green" />
          <BambooStalk x={9} y={26} w={sw} h={sh} color="green" />
          <BambooStalk x={23} y={26} w={sw} h={sh} color="green" />
        </>
      )}

      {num === 5 && (
        <>
          <BambooStalk x={9} y={5} w={sw} h={sh} color="green" />
          <BambooStalk x={23} y={5} w={sw} h={sh} color="green" />
          <BambooStalk x={16} y={15.5} w={sw} h={sh} color="red" />
          <BambooStalk x={9} y={26} w={sw} h={sh} color="green" />
          <BambooStalk x={23} y={26} w={sw} h={sh} color="green" />
        </>
      )}

      {num === 6 && (
        <>
          <BambooStalk x={7} y={5} w={sw} h={sh} color="green" />
          <BambooStalk x={16} y={5} w={sw} h={sh} color="green" />
          <BambooStalk x={25} y={5} w={sw} h={sh} color="green" />
          <BambooStalk x={7} y={26} w={sw} h={sh} color="green" />
          <BambooStalk x={16} y={26} w={sw} h={sh} color="green" />
          <BambooStalk x={25} y={26} w={sw} h={sh} color="green" />
        </>
      )}

      {num === 7 && (
        <>
          <BambooStalk x={16} y={3} w={sw} h={13} color="red" />
          <BambooStalk x={7} y={18} w={sw} h={13} color="green" />
          <BambooStalk x={16} y={18} w={sw} h={13} color="green" />
          <BambooStalk x={25} y={18} w={sw} h={13} color="green" />
          <BambooStalk x={7} y={32} w={sw} h={13} color="green" />
          <BambooStalk x={16} y={32} w={sw} h={13} color="green" />
          <BambooStalk x={25} y={32} w={sw} h={13} color="green" />
        </>
      )}

      {num === 8 && (
        // Iconic interlocking "M" and "W" shape
        <>
          {/* Top M: 4 stalks */}
          <BambooStalk x={6} y={5} w={sw} h={15} color="green" rot={-18} />
          <BambooStalk x={12} y={5} w={sw} h={15} color="green" rot={18} />
          <BambooStalk x={20} y={5} w={sw} h={15} color="green" rot={-18} />
          <BambooStalk x={26} y={5} w={sw} h={15} color="green" rot={18} />

          {/* Bottom W: 4 stalks */}
          <BambooStalk x={6} y={27} w={sw} h={15} color="green" rot={18} />
          <BambooStalk x={12} y={27} w={sw} h={15} color="green" rot={-18} />
          <BambooStalk x={20} y={27} w={sw} h={15} color="green" rot={18} />
          <BambooStalk x={26} y={27} w={sw} h={15} color="green" rot={-18} />
        </>
      )}

      {num === 9 && (
        <>
          {/* 3 columns of 3 stalks, center column is RED */}
          <BambooStalk x={7} y={4} w={sw} h={12} color="green" />
          <BambooStalk x={7} y={18} w={sw} h={12} color="green" />
          <BambooStalk x={7} y={32} w={sw} h={12} color="green" />

          <BambooStalk x={16} y={4} w={sw} h={12} color="red" />
          <BambooStalk x={16} y={18} w={sw} h={12} color="red" />
          <BambooStalk x={16} y={32} w={sw} h={12} color="red" />

          <BambooStalk x={25} y={4} w={sw} h={12} color="green" />
          <BambooStalk x={25} y={18} w={sw} h={12} color="green" />
          <BambooStalk x={25} y={32} w={sw} h={12} color="green" />
        </>
      )}
    </svg>
  );
}

/* -------------------------------------------------------------------------
   3. WAN (CHARACTERS) - Top Number (Black) + Bottom 萬 (Red)
   ------------------------------------------------------------------------- */

function renderWanGraphic(num: number, fontSize: number): React.ReactNode {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        lineHeight: 1,
        width: '100%',
        height: '100%',
      }}
    >
      <span
        style={{
          fontSize: `${fontSize * 1.15}px`,
          fontWeight: 900,
          color: '#111827',
          fontFamily: '"KaiTi", "STKaiti", "BiauKai", "Noto Serif SC", serif',
          display: 'block',
          textAlign: 'center',
          lineHeight: 1,
        }}
      >
        {CHINESE_NUMBERS[num] || num}
      </span>
      <span
        style={{
          fontSize: `${fontSize * 1.05}px`,
          fontWeight: 900,
          color: '#dc2626',
          fontFamily: '"KaiTi", "STKaiti", "BiauKai", "Noto Serif SC", serif',
          display: 'block',
          textAlign: 'center',
          marginTop: '2px',
          lineHeight: 1,
        }}
      >
        萬
      </span>
    </div>
  );
}

/* -------------------------------------------------------------------------
   4. WINDS - Pure Bold Calligraphy
   ------------------------------------------------------------------------- */

function renderWindGraphic(wind: Wind, fontSize: number): React.ReactNode {
  const item = WIND_LABELS[wind];
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        height: '100%',
      }}
    >
      <span
        style={{
          fontSize: `${fontSize * 1.6}px`,
          fontWeight: 900,
          color: '#111827',
          fontFamily: '"KaiTi", "STKaiti", "BiauKai", "Noto Serif SC", serif',
          lineHeight: 1,
        }}
      >
        {item.kanji}
      </span>
    </div>
  );
}

/* -------------------------------------------------------------------------
   5. DRAGONS - Red 中, Green 發, White Dragon Rectangular Frame
   ------------------------------------------------------------------------- */

function renderDragonGraphic(dragon: Dragon, fontSize: number): React.ReactNode {
  // White Dragon: Double rectangular frame border with empty center
  if (dragon === 'white') {
    return (
      <svg width="100%" height="100%" viewBox="0 0 36 48">
        {/* Outer dark frame */}
        <rect
          x="4"
          y="5"
          width="28"
          height="38"
          rx="3.5"
          fill="none"
          stroke="#111827"
          strokeWidth="2.5"
        />
        {/* Inner red frame */}
        <rect
          x="8.5"
          y="9.5"
          width="19"
          height="29"
          rx="2"
          fill="none"
          stroke="#dc2626"
          strokeWidth="2"
        />
      </svg>
    );
  }

  const item = DRAGON_LABELS[dragon];
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        height: '100%',
      }}
    >
      <span
        style={{
          fontSize: `${fontSize * 1.7}px`,
          fontWeight: 900,
          color: item.color,
          fontFamily: '"KaiTi", "STKaiti", "BiauKai", "Noto Serif SC", serif',
          lineHeight: 1,
        }}
      >
        {item.kanji}
      </span>
    </div>
  );
}
