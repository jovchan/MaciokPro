import React from 'react';

export type GinkgoVariant = 'lobby' | 'table';

export interface GinkgoLeafConfig {
  id: string;
  leftPct: number;
  sizePx: number;
  fallDurationSec: number;
  fallDelaySec: number;
  swayDurationSec: number;
  swayDistancePx: number;
  opacity: number;
  color: '#eab308' | '#d97706' | '#f59e0b';
  initialRotateDeg: number;
  desktopOnly: boolean;
}

export const LOBBY_GINKGO_LEAVES: readonly GinkgoLeafConfig[] = [
  { id: 'lobby-1', leftPct: 5, sizePx: 26, fallDurationSec: 18, fallDelaySec: -3, swayDurationSec: 5.4, swayDistancePx: 26, opacity: 0.36, color: '#eab308', initialRotateDeg: -18, desktopOnly: false },
  { id: 'lobby-2', leftPct: 14, sizePx: 20, fallDurationSec: 23, fallDelaySec: -14, swayDurationSec: 6.2, swayDistancePx: 20, opacity: 0.28, color: '#d97706', initialRotateDeg: 24, desktopOnly: false },
  { id: 'lobby-3', leftPct: 22, sizePx: 32, fallDurationSec: 16, fallDelaySec: -9, swayDurationSec: 4.9, swayDistancePx: 34, opacity: 0.42, color: '#f59e0b', initialRotateDeg: -32, desktopOnly: true },
  { id: 'lobby-4', leftPct: 30, sizePx: 24, fallDurationSec: 21, fallDelaySec: -19, swayDurationSec: 5.8, swayDistancePx: 24, opacity: 0.34, color: '#eab308', initialRotateDeg: 12, desktopOnly: false },
  { id: 'lobby-5', leftPct: 38, sizePx: 28, fallDurationSec: 19, fallDelaySec: -6, swayDurationSec: 6.6, swayDistancePx: 30, opacity: 0.38, color: '#d97706', initialRotateDeg: -10, desktopOnly: true },
  { id: 'lobby-6', leftPct: 46, sizePx: 22, fallDurationSec: 25, fallDelaySec: -16, swayDurationSec: 7.1, swayDistancePx: 22, opacity: 0.30, color: '#f59e0b', initialRotateDeg: 35, desktopOnly: false },
  { id: 'lobby-7', leftPct: 54, sizePx: 34, fallDurationSec: 17, fallDelaySec: -11, swayDurationSec: 5.2, swayDistancePx: 36, opacity: 0.44, color: '#eab308', initialRotateDeg: -24, desktopOnly: true },
  { id: 'lobby-8', leftPct: 62, sizePx: 23, fallDurationSec: 22, fallDelaySec: -4, swayDurationSec: 6.0, swayDistancePx: 26, opacity: 0.32, color: '#d97706', initialRotateDeg: 18, desktopOnly: false },
  { id: 'lobby-9', leftPct: 70, sizePx: 30, fallDurationSec: 20, fallDelaySec: -17, swayDurationSec: 5.6, swayDistancePx: 32, opacity: 0.40, color: '#f59e0b', initialRotateDeg: -28, desktopOnly: true },
  { id: 'lobby-10', leftPct: 78, sizePx: 25, fallDurationSec: 18, fallDelaySec: -8, swayDurationSec: 6.4, swayDistancePx: 28, opacity: 0.35, color: '#eab308', initialRotateDeg: 28, desktopOnly: false },
  { id: 'lobby-11', leftPct: 84, sizePx: 21, fallDurationSec: 24, fallDelaySec: -21, swayDurationSec: 7.2, swayDistancePx: 20, opacity: 0.27, color: '#d97706', initialRotateDeg: -15, desktopOnly: true },
  { id: 'lobby-12', leftPct: 91, sizePx: 29, fallDurationSec: 17, fallDelaySec: -13, swayDurationSec: 5.0, swayDistancePx: 30, opacity: 0.41, color: '#f59e0b', initialRotateDeg: 22, desktopOnly: false },
  { id: 'lobby-13', leftPct: 10, sizePx: 35, fallDurationSec: 26, fallDelaySec: -20, swayDurationSec: 7.4, swayDistancePx: 38, opacity: 0.29, color: '#eab308', initialRotateDeg: -40, desktopOnly: true },
  { id: 'lobby-14', leftPct: 95, sizePx: 22, fallDurationSec: 21, fallDelaySec: -2, swayDurationSec: 5.9, swayDistancePx: 22, opacity: 0.33, color: '#d97706', initialRotateDeg: 15, desktopOnly: false },
];

export const TABLE_GINKGO_LEAVES: readonly GinkgoLeafConfig[] = [
  { id: 'table-1', leftPct: 7, sizePx: 22, fallDurationSec: 24, fallDelaySec: -4, swayDurationSec: 6.4, swayDistancePx: 22, opacity: 0.14, color: '#eab308', initialRotateDeg: -20, desktopOnly: false },
  { id: 'table-2', leftPct: 21, sizePx: 19, fallDurationSec: 28, fallDelaySec: -15, swayDurationSec: 7.2, swayDistancePx: 18, opacity: 0.12, color: '#d97706', initialRotateDeg: 25, desktopOnly: false },
  { id: 'table-3', leftPct: 37, sizePx: 26, fallDurationSec: 22, fallDelaySec: -10, swayDurationSec: 6.0, swayDistancePx: 26, opacity: 0.16, color: '#f59e0b', initialRotateDeg: -14, desktopOnly: true },
  { id: 'table-4', leftPct: 52, sizePx: 21, fallDurationSec: 27, fallDelaySec: -21, swayDurationSec: 7.0, swayDistancePx: 20, opacity: 0.13, color: '#eab308', initialRotateDeg: 18, desktopOnly: false },
  { id: 'table-5', leftPct: 68, sizePx: 24, fallDurationSec: 25, fallDelaySec: -7, swayDurationSec: 6.6, swayDistancePx: 24, opacity: 0.15, color: '#d97706', initialRotateDeg: -28, desktopOnly: true },
  { id: 'table-6', leftPct: 82, sizePx: 20, fallDurationSec: 29, fallDelaySec: -18, swayDurationSec: 7.4, swayDistancePx: 20, opacity: 0.11, color: '#f59e0b', initialRotateDeg: 30, desktopOnly: false },
  { id: 'table-7', leftPct: 93, sizePx: 25, fallDurationSec: 23, fallDelaySec: -12, swayDurationSec: 6.2, swayDistancePx: 24, opacity: 0.17, color: '#eab308', initialRotateDeg: -12, desktopOnly: false },
];

export interface GinkgoLeavesBackgroundProps {
  variant: GinkgoVariant;
  className?: string;
}

const GinkgoLeafSvg: React.FC<{ sizePx: number; color: string }> = ({ sizePx, color }) => (
  <svg
    width={sizePx}
    height={sizePx}
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    focusable="false"
    style={{ display: 'block' }}
  >
    <path
      d="M 20 38 C 20 33 19.6 29.5 19.5 27 C 13.5 25.5 6 20.5 4.5 13 C 3.8 9.2 6.8 6.8 10.6 7.4 C 14.3 8 17.5 10.6 19.3 15.2 L 20 17.4 L 20.7 15.2 C 22.5 10.6 25.7 8 29.4 7.4 C 33.2 6.8 36.2 9.2 35.5 13 C 34 20.5 26.5 25.5 20.5 27 C 20.4 29.5 20.4 33 20.8 38 Z"
      fill={color}
    />
    <path
      d="M 20 26.5 C 17 22 13 17 8.5 12 M 20 26.5 C 18.2 21.5 15.8 16 13.5 10.5 M 20 26.5 C 21.8 21.5 24.2 16 26.5 10.5 M 20 26.5 C 23 22 27 17 31.5 12"
      stroke="#78350f"
      strokeOpacity="0.34"
      strokeWidth="0.75"
      strokeLinecap="round"
    />
  </svg>
);

export const GinkgoLeavesBackground: React.FC<GinkgoLeavesBackgroundProps> = React.memo(
  ({ variant, className = '' }) => {
    const leaves = variant === 'table' ? TABLE_GINKGO_LEAVES : LOBBY_GINKGO_LEAVES;

    return (
      <div
        data-testid="ginkgo-backdrop"
        aria-hidden="true"
        className={`ginkgo-backdrop ginkgo-backdrop-${variant} ${className}`.trim()}
        style={{
          position: 'absolute',
          inset: 0,
          overflow: 'hidden',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      >
        {leaves.map((leaf) => (
          <div
            key={leaf.id}
            data-testid="ginkgo-leaf"
            className={`ginkgo-leaf-track${leaf.desktopOnly ? ' ginkgo-leaf-desktop-only' : ''}`}
            style={
              {
                left: `${leaf.leftPct}%`,
                '--ginkgo-fall-duration': `${leaf.fallDurationSec}s`,
                '--ginkgo-fall-delay': `${leaf.fallDelaySec}s`,
              } as React.CSSProperties
            }
          >
            <div
              className="ginkgo-leaf-sway"
              style={
                {
                  opacity: leaf.opacity,
                  '--ginkgo-sway-duration': `${leaf.swayDurationSec}s`,
                  '--ginkgo-sway-distance': `${leaf.swayDistancePx}px`,
                  '--ginkgo-rotate-start': `${leaf.initialRotateDeg}deg`,
                } as React.CSSProperties
              }
            >
              <GinkgoLeafSvg sizePx={leaf.sizePx} color={leaf.color} />
            </div>
          </div>
        ))}
      </div>
    );
  }
);

GinkgoLeavesBackground.displayName = 'GinkgoLeavesBackground';
