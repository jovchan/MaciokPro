import React from 'react';
import { createTile, Dragon, GameMode, Wind } from '@mahcok/shared';
import { TileView } from './TileView.js';
import { BookOpenIcon, CloseIcon } from './icons.js';
import { Language, t } from '../i18n/translations.js';

export interface TileGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  language?: Language;
  mode?: GameMode;
}

const NUMERIC_VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

const WIND_ITEMS: { value: Wind; key: 'wind.east' | 'wind.south' | 'wind.west' | 'wind.north' }[] = [
  { value: 'east', key: 'wind.east' },
  { value: 'south', key: 'wind.south' },
  { value: 'west', key: 'wind.west' },
  { value: 'north', key: 'wind.north' },
];

const DRAGON_ITEMS: { value: Dragon; key: 'dragon.red' | 'dragon.green' | 'dragon.white' }[] = [
  { value: 'red', key: 'dragon.red' },
  { value: 'green', key: 'dragon.green' },
  { value: 'white', key: 'dragon.white' },
];

const TONG_TILES = NUMERIC_VALUES.map((v) => createTile('tong', v, 0));
const TIAO_TILES = NUMERIC_VALUES.map((v) => createTile('tiao', v, 0));
const WAN_TILES = NUMERIC_VALUES.map((v) => createTile('wan', v, 0));
const WIND_TILES = WIND_ITEMS.map((w) => ({ ...w, tile: createTile('wind', w.value, 0) }));
const DRAGON_TILES = DRAGON_ITEMS.map((d) => ({ ...d, tile: createTile('dragon', d.value, 0) }));

const FORMULA_CHOW = [
  createTile('tiao', 2, 0),
  createTile('tiao', 3, 0),
  createTile('tiao', 4, 0),
];
const FORMULA_PONG = [
  createTile('tong', 5, 0),
  createTile('tong', 5, 1),
  createTile('tong', 5, 2),
];
const FORMULA_PAIR = [
  createTile('dragon', 'red', 0),
  createTile('dragon', 'red', 1),
];

export const TileReferenceContent: React.FC<{
  language?: Language;
  mode?: GameMode;
}> = ({ language = 'en', mode }) => {
  const is3P = mode === '3P';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div
        data-testid="tile-guide-suits"
        style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
      >
        {/* 1. Tong (Dots 1-9) */}
        <div
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: '8px',
            padding: '10px 12px',
          }}
        >
          <div style={{ fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '8px' }}>
            {t(language, 'tileGuide.suitTong')}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {TONG_TILES.map((tile) => (
              <TileView key={tile.id} tile={tile} size="sm" asDiv={true} />
            ))}
          </div>
        </div>

        {/* 2. Tiao (Bamboo 1-9) */}
        <div
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: '8px',
            padding: '10px 12px',
          }}
        >
          <div style={{ fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '8px' }}>
            {t(language, 'tileGuide.suitTiao')}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {TIAO_TILES.map((tile) => (
              <TileView key={tile.id} tile={tile} size="sm" asDiv={true} />
            ))}
          </div>
        </div>

        {/* 3. Wan (Characters 1-9 with explicit 1..9 labels) */}
        <div
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: '8px',
            padding: '10px 12px',
          }}
        >
          <div style={{ fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '8px' }}>
            {t(language, 'tileGuide.suitWan')}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {WAN_TILES.map((tile) => {
              const num = Number(tile.value);
              const excludedIn3P = is3P && num >= 2 && num <= 8;
              return (
                <div
                  key={tile.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '3px',
                    opacity: excludedIn3P ? 0.45 : 1,
                  }}
                >
                  <TileView tile={tile} size="sm" asDiv={true} />
                  <span
                    data-testid={`wan-num-label-${num}`}
                    style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      color: excludedIn3P ? '#64748b' : '#fbbf24',
                      lineHeight: 1,
                    }}
                  >
                    {num}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 4 & 5. Winds & Dragons */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '10px',
          }}
        >
          {/* Winds */}
          <div
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '8px',
              padding: '10px 12px',
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '8px' }}>
              {t(language, 'tileGuide.suitWinds')}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {WIND_TILES.map(({ value, key, tile }) => (
                <div
                  key={value}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}
                >
                  <TileView tile={tile} size="sm" asDiv={true} />
                  <span style={{ fontSize: '10px', fontWeight: 500, color: '#94a3b8', lineHeight: 1.1 }}>
                    {t(language, key)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Dragons */}
          <div
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '8px',
              padding: '10px 12px',
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '8px' }}>
              {t(language, 'tileGuide.suitDragons')}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {DRAGON_TILES.map(({ value, key, tile }) => (
                <div
                  key={value}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}
                >
                  <TileView tile={tile} size="sm" asDiv={true} />
                  <span style={{ fontSize: '10px', fontWeight: 500, color: '#94a3b8', lineHeight: 1.1 }}>
                    {t(language, key)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 3P Mode Callout */}
      <div
        data-testid="tile-guide-3p-note"
        data-highlighted={is3P ? 'true' : 'false'}
        style={{
          padding: '9px 12px',
          borderRadius: '8px',
          backgroundColor: is3P ? 'rgba(217, 119, 6, 0.16)' : 'rgba(255, 255, 255, 0.04)',
          border: is3P
            ? '1px solid rgba(245, 158, 11, 0.45)'
            : '1px solid rgba(255, 255, 255, 0.1)',
          color: is3P ? '#fcd34d' : '#cbd5e1',
          fontSize: '12px',
          fontWeight: is3P ? 600 : 400,
          lineHeight: 1.4,
        }}
      >
        {t(language, 'tileGuide.mode3pNote')}
      </div>
    </div>
  );
};

export const TileGuideModal: React.FC<TileGuideModalProps> = ({
  isOpen,
  onClose,
  language = 'en',
  mode,
}) => {
  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(language, 'tileGuide.title')}
      onClick={onClose}
      className="animate-fade-in"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.72)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 110,
        padding: '16px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '580px',
          maxHeight: '90dvh',
          overflowY: 'auto',
          backgroundColor: '#112018',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          borderRadius: '12px',
          boxShadow: '0 20px 36px rgba(0, 0, 0, 0.6)',
          padding: '20px',
          color: '#f8fafc',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
          boxSizing: 'border-box',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: '8px',
                backgroundColor: 'rgba(217, 119, 6, 0.14)',
                border: '1px solid rgba(245, 158, 11, 0.3)',
                color: '#f59e0b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <BookOpenIcon size={17} />
            </div>
            <div>
              <h2 style={{ fontSize: '16px', fontWeight: 600, margin: 0, color: '#f8fafc' }}>
                {t(language, 'tileGuide.title')}
              </h2>
              <p style={{ fontSize: '12px', fontWeight: 400, margin: '2px 0 0 0', color: '#94a3b8' }}>
                {t(language, 'tileGuide.subtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t(language, 'common.close')}
            style={{
              width: 32,
              height: 32,
              borderRadius: '6px',
              backgroundColor: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              color: '#cbd5e1',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <CloseIcon size={16} />
          </button>
        </div>

        {/* 5 Authentic Suits + 3P Callout */}
        <TileReferenceContent language={language} mode={mode} />

        {/* Compact Winning Formula Box */}
        <div
          style={{
            backgroundColor: 'rgba(16, 185, 129, 0.08)',
            border: '1px solid rgba(16, 185, 129, 0.25)',
            borderRadius: '8px',
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: '6px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#6ee7b7' }}>
              {t(language, 'tileGuide.formulaTitle')}
            </span>
            <span style={{ fontSize: '12px', fontWeight: 500, color: '#f8fafc' }}>
              {t(language, 'tileGuide.formulaText')}
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <div style={{ display: 'inline-flex', gap: '2px' }}>
              {FORMULA_CHOW.map((tile) => (
                <TileView key={`f-chow-${tile.id}`} tile={tile} size="sm" asDiv={true} />
              ))}
            </div>
            <div style={{ display: 'inline-flex', gap: '2px' }}>
              {FORMULA_PONG.map((tile) => (
                <TileView key={`f-pong-${tile.id}`} tile={tile} size="sm" asDiv={true} />
              ))}
            </div>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#94a3b8' }}>+</span>
            <div style={{ display: 'inline-flex', gap: '2px' }}>
              {FORMULA_PAIR.map((tile) => (
                <TileView key={`f-pair-${tile.id}`} tile={tile} size="sm" asDiv={true} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
