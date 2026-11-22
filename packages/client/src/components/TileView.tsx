import React from 'react';
import { Tile, Suit, Wind, Dragon } from '@mahcok/shared';

export interface TileViewProps {
  tile?: Tile | null;
  faceDown?: boolean;
  isSelected?: boolean;
  isLastDiscard?: boolean;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  asDiv?: boolean;
}

const CHINESE_NUMBERS: Record<number, string> = {
  1: '一',
  2: '二',
  3: '三',
  4: '四',
  5: '五',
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
  size = 'md',
  onClick,
  disabled = false,
  className = '',
  asDiv = false,
}) => {
  const ariaLabel = getTileAriaLabel(tile, faceDown);

  // Size styling maps
  const sizeStyles = {
    sm: { width: 32, height: 42, fontSize: 12, cornerSize: 8 },
    md: { width: 44, height: 60, fontSize: 16, cornerSize: 10 },
    lg: { width: 56, height: 76, fontSize: 20, cornerSize: 12 },
  }[size];

  if (faceDown || !tile) {
    if (asDiv) {
      return (
        <div
          role="img"
          aria-label={ariaLabel}
          className={`mahjong-tile tile-facedown ${className}`}
          style={{
            width: `${sizeStyles.width}px`,
            height: `${sizeStyles.height}px`,
            border: '1px solid rgba(0,0,0,0.3)',
          }}
        >
          <div
            style={{
              width: '75%',
              height: '75%',
              borderRadius: '4px',
              border: '1px dashed rgba(255,255,255,0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <span style={{ fontSize: `${sizeStyles.fontSize * 0.8}px`, opacity: 0.25, color: '#fff' }}>🀄</span>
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
          width: `${sizeStyles.width}px`,
          height: `${sizeStyles.height}px`,
          cursor: onClick && !disabled ? 'pointer' : 'default',
          border: '1px solid rgba(0,0,0,0.3)',
        }}
      >
        <div
          style={{
            width: '75%',
            height: '75%',
            borderRadius: '4px',
            border: '1px dashed rgba(255,255,255,0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span style={{ fontSize: `${sizeStyles.fontSize * 0.8}px`, opacity: 0.25, color: '#fff' }}>🀄</span>
        </div>
      </button>
    );
  }

  const { suit, value } = tile;
  const content = (
    <>
      {/* Corner Arabic number indicator for fast glance */}
      {typeof value === 'number' && (
        <span
          className="tile-arabic-corner"
          style={{
            position: 'absolute',
            top: 2,
            left: 3,
            fontSize: `${sizeStyles.cornerSize}px`,
            fontWeight: 800,
            color: '#4b5563',
            lineHeight: 1,
            pointerEvents: 'none',
          }}
        >
          {value}
        </span>
      )}

      {/* Main Tile Graphic */}
      <div
        className="tile-graphic"
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
        }}
      >
        {renderTileGraphic(suit, value, sizeStyles.fontSize)}
      </div>

      {/* Subtle bottom bevel bone accent */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: 3,
          backgroundColor: '#0d5f38',
          borderBottomLeftRadius: 5,
          borderBottomRightRadius: 5,
          opacity: 0.8,
        }}
      />
    </>
  );

  const tileClasses = `mahjong-tile ${isSelected ? 'tile-selected' : ''} ${
    isLastDiscard ? 'tile-last-discard' : ''
  } ${className}`;

  const tileStyle: React.CSSProperties = {
    width: `${sizeStyles.width}px`,
    height: `${sizeStyles.height}px`,
    cursor: onClick && !disabled ? 'pointer' : 'default',
    padding: '2px',
    userSelect: 'none',
    position: 'relative',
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

function renderTileGraphic(suit: Suit, value: any, fontSize: number): React.ReactNode {
  if (suit === 'tong') {
    return renderTongGraphic(value as number, fontSize);
  }
  if (suit === 'tiao') {
    return renderTiaoGraphic(value as number, fontSize);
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

// 1. Tong (Dots) - Crisp SVG circles
function renderTongGraphic(num: number, fontSize: number): React.ReactNode {
  if (num === 1) {
    return (
      <svg width={fontSize * 1.8} height={fontSize * 1.8} viewBox="0 0 36 36">
        <circle cx="18" cy="18" r="15" fill="#dc2626" stroke="#b91c1c" strokeWidth="1.5" />
        <circle cx="18" cy="18" r="10" fill="#2563eb" stroke="#1d4ed8" strokeWidth="1.5" />
        <circle cx="18" cy="18" r="5" fill="#facc15" />
      </svg>
    );
  }

  const dot = (color: string, key?: any) => (
    <span
      key={key}
      style={{
        display: 'inline-block',
        width: fontSize * 0.45,
        height: fontSize * 0.45,
        borderRadius: '50%',
        backgroundColor: color,
        boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.7), 0 1px 2px rgba(0,0,0,0.2)',
        margin: '1px',
      }}
    />
  );

  const colors = {
    blue: '#1d4ed8',
    green: '#15803d',
    red: '#dc2626',
  };

  switch (num) {
    case 2:
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {dot(colors.green)}
          {dot(colors.blue)}
        </div>
      );
    case 3:
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ transform: 'translateX(-6px)' }}>{dot(colors.blue)}</div>
          <div>{dot(colors.red)}</div>
          <div style={{ transform: 'translateX(6px)' }}>{dot(colors.green)}</div>
        </div>
      );
    case 4:
      return (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px' }}>
          {dot(colors.blue, 1)}
          {dot(colors.green, 2)}
          {dot(colors.green, 3)}
          {dot(colors.blue, 4)}
        </div>
      );
    case 5:
      return (
        <div style={{ position: 'relative', width: fontSize * 1.3, height: fontSize * 1.3 }}>
          <div style={{ position: 'absolute', top: 0, left: 0 }}>{dot(colors.blue)}</div>
          <div style={{ position: 'absolute', top: 0, right: 0 }}>{dot(colors.green)}</div>
          <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }}>
            {dot(colors.red)}
          </div>
          <div style={{ position: 'absolute', bottom: 0, left: 0 }}>{dot(colors.green)}</div>
          <div style={{ position: 'absolute', bottom: 0, right: 0 }}>{dot(colors.blue)}</div>
        </div>
      );
    case 6:
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div style={{ display: 'flex', gap: 2 }}>
            {dot(colors.green, 1)}
            {dot(colors.green, 2)}
          </div>
          <div style={{ display: 'flex', gap: 2 }}>
            {dot(colors.red, 3)}
            {dot(colors.red, 4)}
          </div>
          <div style={{ display: 'flex', gap: 2 }}>
            {dot(colors.red, 5)}
            {dot(colors.red, 6)}
          </div>
        </div>
      );
    case 7:
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 2, transform: 'rotate(-10deg)' }}>
            {dot(colors.green, 1)}
            {dot(colors.green, 2)}
            {dot(colors.green, 3)}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
            {dot(colors.red, 4)}
            {dot(colors.red, 5)}
            {dot(colors.red, 6)}
            {dot(colors.red, 7)}
          </div>
        </div>
      );
    case 8:
      return (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
          {dot(colors.blue, 1)}
          {dot(colors.blue, 2)}
          {dot(colors.blue, 3)}
          {dot(colors.blue, 4)}
          {dot(colors.blue, 5)}
          {dot(colors.blue, 6)}
          {dot(colors.blue, 7)}
          {dot(colors.blue, 8)}
        </div>
      );
    case 9:
      return (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2 }}>
          {dot(colors.green, 1)}
          {dot(colors.blue, 2)}
          {dot(colors.red, 3)}
          {dot(colors.green, 4)}
          {dot(colors.blue, 5)}
          {dot(colors.red, 6)}
          {dot(colors.green, 7)}
          {dot(colors.blue, 8)}
          {dot(colors.red, 9)}
        </div>
      );
    default:
      return <span>{num}</span>;
  }
}

// 2. Tiao (Bamboo)
function renderTiaoGraphic(num: number, fontSize: number): React.ReactNode {
  if (num === 1) {
    // Sparrow / Bird for 1 Tiao
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <span style={{ fontSize: `${fontSize * 1.5}px`, color: '#15803d', lineHeight: 1 }}>🦚</span>
      </div>
    );
  }

  const stick = (color: string, key?: any) => (
    <span
      key={key}
      style={{
        display: 'inline-block',
        width: fontSize * 0.22,
        height: fontSize * 0.7,
        borderRadius: '2px',
        backgroundColor: color,
        boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.7), 0 1px 1px rgba(0,0,0,0.2)',
        margin: '1px',
      }}
    />
  );

  const colors = {
    green: '#15803d',
    red: '#dc2626',
    blue: '#1d4ed8',
  };

  switch (num) {
    case 2:
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {stick(colors.green)}
          {stick(colors.blue)}
        </div>
      );
    case 3:
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'center' }}>
          <div>{stick(colors.blue)}</div>
          <div style={{ display: 'flex', gap: 2 }}>
            {stick(colors.green, 1)}
            {stick(colors.green, 2)}
          </div>
        </div>
      );
    case 4:
      return (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3px 6px' }}>
          {stick(colors.green, 1)}
          {stick(colors.red, 2)}
          {stick(colors.red, 3)}
          {stick(colors.green, 4)}
        </div>
      );
    case 5:
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 1, alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 6 }}>
            {stick(colors.green, 1)}
            {stick(colors.blue, 2)}
          </div>
          <div>{stick(colors.red, 3)}</div>
          <div style={{ display: 'flex', gap: 6 }}>
            {stick(colors.blue, 4)}
            {stick(colors.green, 5)}
          </div>
        </div>
      );
    case 6:
      return (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '2px 4px' }}>
          {stick(colors.green, 1)}
          {stick(colors.green, 2)}
          {stick(colors.green, 3)}
          {stick(colors.blue, 4)}
          {stick(colors.blue, 5)}
          {stick(colors.blue, 6)}
        </div>
      );
    case 7:
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 1, alignItems: 'center' }}>
          <div>{stick(colors.red, 1)}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '2px 4px' }}>
            {stick(colors.green, 2)}
            {stick(colors.blue, 3)}
            {stick(colors.green, 4)}
            {stick(colors.green, 5)}
            {stick(colors.blue, 6)}
            {stick(colors.green, 7)}
          </div>
        </div>
      );
    case 8:
      return (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '2px 3px' }}>
          {stick(colors.green, 1)}
          {stick(colors.blue, 2)}
          {stick(colors.blue, 3)}
          {stick(colors.green, 4)}
          {stick(colors.green, 5)}
          {stick(colors.blue, 6)}
          {stick(colors.blue, 7)}
          {stick(colors.green, 8)}
        </div>
      );
    case 9:
      return (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '2px 3px' }}>
          {stick(colors.green, 1)}
          {stick(colors.blue, 2)}
          {stick(colors.red, 3)}
          {stick(colors.green, 4)}
          {stick(colors.blue, 5)}
          {stick(colors.red, 6)}
          {stick(colors.green, 7)}
          {stick(colors.blue, 8)}
          {stick(colors.red, 9)}
        </div>
      );
    default:
      return <span>{num}</span>;
  }
}

// 3. Wan (Characters)
function renderWanGraphic(num: number, fontSize: number): React.ReactNode {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        lineHeight: 1,
      }}
    >
      <span
        style={{
          fontSize: `${fontSize * 1.1}px`,
          fontWeight: 900,
          color: '#1e3a8a',
          fontFamily: 'serif, "Noto Serif SC", STSong',
        }}
      >
        {CHINESE_NUMBERS[num] || num}
      </span>
      <span
        style={{
          fontSize: `${fontSize * 0.95}px`,
          fontWeight: 900,
          color: '#dc2626',
          fontFamily: 'serif, "Noto Serif SC", STSong',
          marginTop: '1px',
        }}
      >
        萬
      </span>
    </div>
  );
}

// 4. Winds
function renderWindGraphic(wind: Wind, fontSize: number): React.ReactNode {
  const item = WIND_LABELS[wind] || { kanji: wind, indonesian: wind };
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        lineHeight: 1,
      }}
    >
      <span
        style={{
          fontSize: `${fontSize * 1.4}px`,
          fontWeight: 900,
          color: '#111827',
          fontFamily: 'serif, "Noto Serif SC", STSong',
        }}
      >
        {item.kanji}
      </span>
      <span
        style={{
          fontSize: `${fontSize * 0.55}px`,
          fontWeight: 700,
          color: '#6b7280',
          textTransform: 'uppercase',
          marginTop: 2,
        }}
      >
        {(item.english || item.indonesian || '').substring(0, 3)}
      </span>
    </div>
  );
}

// 5. Dragons
function renderDragonGraphic(dragon: Dragon, fontSize: number): React.ReactNode {
  const item = DRAGON_LABELS[dragon];
  if (dragon === 'white') {
    return (
      <div
        style={{
          width: fontSize * 1.3,
          height: fontSize * 1.5,
          border: '2px solid #2563eb',
          borderRadius: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#f8fafc',
        }}
      >
        <span
          style={{
            fontSize: `${fontSize * 0.9}px`,
            fontWeight: 800,
            color: '#2563eb',
            fontFamily: 'serif, "Noto Serif SC", STSong',
          }}
        >
          白
        </span>
      </div>
    );
  }

  return (
    <span
      style={{
        fontSize: `${fontSize * 1.6}px`,
        fontWeight: 900,
        color: item.color,
        fontFamily: 'serif, "Noto Serif SC", STSong',
        lineHeight: 1,
      }}
    >
      {item.kanji}
    </span>
  );
}
