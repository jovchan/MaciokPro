import React, { useState, useEffect } from 'react';
import { createTile } from '@mahcok/shared';
import { TileView } from './TileView.js';
import { TileReferenceContent } from './TileGuideModal.js';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  MahjongTileIcon,
} from './icons.js';
import { Language, t } from '../i18n/translations.js';

export interface HowToPlayModalProps {
  isOpen: boolean;
  onClose: () => void;
  language?: Language;
}

const MOBILE_BREAKPOINT = 640;
const TOTAL_PAGES = 3;

const EXAMPLE_CHOW = [
  createTile('tiao', 2, 0),
  createTile('tiao', 3, 0),
  createTile('tiao', 4, 0),
];
const EXAMPLE_PONG = [
  createTile('tong', 5, 0),
  createTile('tong', 5, 1),
  createTile('tong', 5, 2),
];
const EXAMPLE_KONG = [
  createTile('wan', 9, 0),
  createTile('wan', 9, 1),
  createTile('wan', 9, 2),
  createTile('wan', 9, 3),
];
const EXAMPLE_PAIR = [
  createTile('dragon', 'red', 0),
  createTile('dragon', 'red', 1),
];

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({
  isOpen,
  onClose,
  language = 'en',
}) => {
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth <= MOBILE_BREAKPOINT : false
  );
  const [page, setPage] = useState<number>(1);

  useEffect(() => {
    if (isOpen) {
      setPage(1);
      setIsMobile(typeof window !== 'undefined' ? window.innerWidth <= MOBILE_BREAKPOINT : false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      setIsMobile(window.innerWidth <= MOBILE_BREAKPOINT);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  if (!isOpen) {
    return null;
  }

  const renderSection1 = () => (
    <section
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
      }}
    >
      <div>
        <h3 style={{ fontSize: '14px', fontWeight: 600, margin: 0, color: '#fbbf24' }}>
          {t(language, 'howTo.section1Title')}
        </h3>
        <p style={{ fontSize: '12px', fontWeight: 400, margin: '4px 0 0 0', color: '#cbd5e1', lineHeight: 1.45 }}>
          {t(language, 'howTo.section1Desc')}
        </p>
      </div>
      <TileReferenceContent language={language} />
    </section>
  );

  const renderSection2 = () => (
    <section
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      <div>
        <h3 style={{ fontSize: '14px', fontWeight: 600, margin: 0, color: '#fbbf24' }}>
          {t(language, 'howTo.section2Title')}
        </h3>
        <p style={{ fontSize: '12px', fontWeight: 400, margin: '4px 0 0 0', color: '#cbd5e1', lineHeight: 1.45 }}>
          {t(language, 'howTo.section2Desc')}
        </p>
      </div>

      {/* Winning formula summary */}
      <div
        style={{
          padding: '10px 12px',
          borderRadius: '8px',
          backgroundColor: 'rgba(16, 185, 129, 0.1)',
          border: '1px solid rgba(16, 185, 129, 0.28)',
          fontSize: '13px',
          fontWeight: 600,
          color: '#6ee7b7',
          textAlign: 'center',
        }}
      >
        {t(language, 'tileGuide.formulaText')}
      </div>

      {/* Visual Set Examples */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '10px',
        }}
      >
        <div
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: '8px',
            padding: '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <span style={{ fontSize: '12px', fontWeight: 500, color: '#e2e8f0' }}>
            {t(language, 'howTo.exampleChow')}
          </span>
          <div style={{ display: 'flex', gap: '4px' }}>
            {EXAMPLE_CHOW.map((tile) => (
              <TileView key={`ex-chow-${tile.id}`} tile={tile} size="sm" asDiv={true} />
            ))}
          </div>
        </div>

        <div
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: '8px',
            padding: '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <span style={{ fontSize: '12px', fontWeight: 500, color: '#e2e8f0' }}>
            {t(language, 'howTo.examplePong')}
          </span>
          <div style={{ display: 'flex', gap: '4px' }}>
            {EXAMPLE_PONG.map((tile) => (
              <TileView key={`ex-pong-${tile.id}`} tile={tile} size="sm" asDiv={true} />
            ))}
          </div>
        </div>

        <div
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: '8px',
            padding: '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <span style={{ fontSize: '12px', fontWeight: 500, color: '#e2e8f0' }}>
            {t(language, 'howTo.exampleKong')}
          </span>
          <div style={{ display: 'flex', gap: '4px' }}>
            {EXAMPLE_KONG.map((tile) => (
              <TileView key={`ex-kong-${tile.id}`} tile={tile} size="sm" asDiv={true} />
            ))}
          </div>
        </div>

        <div
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: '8px',
            padding: '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <span style={{ fontSize: '12px', fontWeight: 500, color: '#e2e8f0' }}>
            {t(language, 'howTo.examplePair')}
          </span>
          <div style={{ display: 'flex', gap: '4px' }}>
            {EXAMPLE_PAIR.map((tile) => (
              <TileView key={`ex-pair-${tile.id}`} tile={tile} size="sm" asDiv={true} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );

  const renderSection3 = () => (
    <section
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      <div>
        <h3 style={{ fontSize: '14px', fontWeight: 600, margin: 0, color: '#fbbf24' }}>
          {t(language, 'howTo.section3Title')}
        </h3>
        <p style={{ fontSize: '12px', fontWeight: 400, margin: '4px 0 0 0', color: '#cbd5e1', lineHeight: 1.45 }}>
          {t(language, 'howTo.section3Desc')}
        </p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '10px',
        }}
      >
        {[
          { titleKey: 'howTo.controlTurnTitle' as const, descKey: 'howTo.controlTurnDesc' as const },
          { titleKey: 'howTo.controlDiscardTitle' as const, descKey: 'howTo.controlDiscardDesc' as const },
          { titleKey: 'howTo.controlClaimTitle' as const, descKey: 'howTo.controlClaimDesc' as const },
          { titleKey: 'howTo.controlModesTitle' as const, descKey: 'howTo.controlModesDesc' as const },
        ].map((item) => (
          <div
            key={item.titleKey}
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '8px',
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
            }}
          >
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#f8fafc' }}>
              {t(language, item.titleKey)}
            </span>
            <span style={{ fontSize: '12px', fontWeight: 400, color: '#94a3b8', lineHeight: 1.45 }}>
              {t(language, item.descKey)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(language, 'howTo.title')}
      onClick={onClose}
      className="animate-fade-in"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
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
          maxWidth: isMobile ? '460px' : '720px',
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
          gap: '16px',
          boxSizing: 'border-box',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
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
              <MahjongTileIcon size={18} />
            </div>
            <div style={{ minWidth: 0 }}>
              <h2 style={{ fontSize: '16px', fontWeight: 600, margin: 0, color: '#f8fafc' }}>
                {t(language, 'howTo.title')}
              </h2>
              {isMobile && (
                <span
                  data-testid="how-to-step-counter"
                  style={{
                    fontSize: '11px',
                    fontWeight: 500,
                    color: '#94a3b8',
                    display: 'inline-block',
                    marginTop: '2px',
                  }}
                >
                  {t(language, 'howTo.stepCounter', { current: page, total: TOTAL_PAGES })}
                </span>
              )}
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

        {/* Body Content */}
        {isMobile ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {page === 1 && renderSection1()}
            {page === 2 && renderSection2()}
            {page === 3 && renderSection3()}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {renderSection1()}
            <div style={{ height: '1px', backgroundColor: 'rgba(255, 255, 255, 0.08)' }} />
            {renderSection2()}
            <div style={{ height: '1px', backgroundColor: 'rgba(255, 255, 255, 0.08)' }} />
            {renderSection3()}
          </div>
        )}

        {/* Footer */}
        {isMobile ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              paddingTop: '8px',
              borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            }}
          >
            {/* Step Indicator Dots */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
            >
              {[1, 2, 3].map((step) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => setPage(step)}
                  aria-label={t(language, 'howTo.pageLabel', { num: step })}
                  aria-current={page === step ? 'step' : undefined}
                  style={{
                    width: page === step ? '22px' : '8px',
                    height: '8px',
                    borderRadius: '999px',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    backgroundColor: page === step ? '#f59e0b' : 'rgba(255, 255, 255, 0.22)',
                    transition: 'width 0.15s ease, background-color 0.15s ease',
                  }}
                />
              ))}
            </div>

            {/* Previous / Next or Got It */}
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                disabled={page === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                style={{
                  flex: 1,
                  minHeight: '44px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  color: page === 1 ? '#64748b' : '#e2e8f0',
                  fontSize: '13px',
                  fontWeight: 500,
                  cursor: page === 1 ? 'not-allowed' : 'pointer',
                  opacity: page === 1 ? 0.5 : 1,
                }}
              >
                <ChevronLeftIcon size={15} />
                <span>{t(language, 'common.previous')}</span>
              </button>

              {page < TOTAL_PAGES ? (
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(TOTAL_PAGES, p + 1))}
                  style={{
                    flex: 1,
                    minHeight: '44px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    borderRadius: '8px',
                    backgroundColor: '#d97706',
                    border: 'none',
                    color: '#ffffff',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <span>{t(language, 'common.next')}</span>
                  <ChevronRightIcon size={15} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  style={{
                    flex: 1,
                    minHeight: '44px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '8px',
                    backgroundColor: '#15803d',
                    border: 'none',
                    color: '#ffffff',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {t(language, 'common.gotIt')}
                </button>
              )}
            </div>
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              paddingTop: '8px',
              borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            }}
          >
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '9px 22px',
                borderRadius: '8px',
                backgroundColor: '#15803d',
                border: 'none',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {t(language, 'common.gotIt')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
