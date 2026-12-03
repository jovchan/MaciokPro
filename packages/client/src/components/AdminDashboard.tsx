import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AdminRoomSummary, GameStatus } from '@mahcok/shared';
import { Language, t } from '../i18n/translations.js';
import { EyeIcon, UserIcon, BotIcon, LogOutIcon } from './icons.js';

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 1.4;
const ZOOM_STEP = 0.1;

function clampZoom(scale: number): number {
  const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, scale));
  return Math.round(clamped * 100) / 100;
}

export function formatActiveDuration(ms: number): string {
  const safeMs = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const totalSeconds = Math.floor(safeMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  if (hours >= 1) {
    return `${hours}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

function getStatusInfo(
  status: GameStatus,
  language: Language
): { label: string; bg: string; border: string; color: string } {
  switch (status) {
    case 'WAITING_LOBBY':
      return {
        label: t(language, 'admin.statusWaiting'),
        bg: 'rgba(148, 163, 184, 0.14)',
        border: 'rgba(148, 163, 184, 0.3)',
        color: '#cbd5e1',
      };
    case 'ROUND_OVER':
      return {
        label: t(language, 'admin.statusRoundOver'),
        bg: 'rgba(217, 119, 6, 0.16)',
        border: 'rgba(245, 158, 11, 0.35)',
        color: '#fbbf24',
      };
    case 'PLAYING':
    case 'CLAIM_PHASE':
    default:
      return {
        label: t(language, 'admin.statusPlaying'),
        bg: 'rgba(16, 185, 129, 0.14)',
        border: 'rgba(16, 185, 129, 0.35)',
        color: '#6ee7b7',
      };
  }
}

export interface AdminDashboardProps {
  isAuthenticated: boolean;
  rooms: AdminRoomSummary[];
  connected: boolean;
  language?: Language;
  onLogin: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onLogout: () => void | Promise<void>;
  onRefresh: () => void | Promise<unknown>;
  onWatchRoom: (roomId: string) => void | Promise<unknown>;
  onBackToLobby: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  isAuthenticated,
  rooms,
  connected,
  language = 'en',
  onLogin,
  onLogout,
  onRefresh,
  onWatchRoom,
  onBackToLobby,
}) => {
  const [username, setUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    scrollLeft: 0,
    scrollTop: 0,
  });
  const pinchRef = useRef<{ startDist: number; startScale: number }>({
    startDist: 0,
    startScale: 1,
  });

  // Live 1-second timer for Active Duration column
  useEffect(() => {
    if (!isAuthenticated) return;
    setNowMs(Date.now());
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [isAuthenticated]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setLoginError(null);
    try {
      const res = await onLogin(username.trim(), password);
      if (!res?.ok) {
        setLoginError(res?.error || t(language, 'admin.invalidCreds'));
      } else {
        setLoginError(null);
        setPassword('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Mouse drag-to-slide handlers
  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, textarea')) return;
    const el = viewportRef.current;
    if (!el) return;

    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: el.scrollLeft,
      scrollTop: el.scrollTop,
    };
    setIsDragging(true);
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || !viewportRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    viewportRef.current.scrollLeft = dragRef.current.scrollLeft - dx;
    viewportRef.current.scrollTop = dragRef.current.scrollTop - dy;
  }, []);

  const endMouseDrag = useCallback(() => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    setIsDragging(false);
  }, []);

  // 2-finger pinch-to-zoom handlers
  const handleTouchStart = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        if (dist > 0) {
          pinchRef.current = {
            startDist: dist,
            startScale: zoomScale,
          };
        }
      }
    },
    [zoomScale]
  );

  // Bind native non-passive touchmove listener so 2-finger pinch preventDefault works on Chrome & iOS Safari
  useEffect(() => {
    if (!isAuthenticated) return;
    const el = viewportRef.current;
    if (!el) return;

    const handleNativeTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchRef.current.startDist > 0) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const nextScale = clampZoom(
          pinchRef.current.startScale * (dist / pinchRef.current.startDist)
        );
        setZoomScale(nextScale);
        if (e.cancelable) {
          e.preventDefault();
        }
      }
    };

    el.addEventListener('touchmove', handleNativeTouchMove, { passive: false });
    return () => {
      el.removeEventListener('touchmove', handleNativeTouchMove);
    };
  }, [isAuthenticated]);

  const handleTouchEndOrCancel = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchRef.current.startDist = 0;
    }
  }, []);

  if (!isAuthenticated) {
    return (
      <section
        aria-label={t(language, 'admin.loginTitle')}
        style={{
          position: 'relative',
          flex: 1,
          minHeight: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px 16px',
          backgroundColor: 'transparent',
        }}
      >
        <form
          onSubmit={handleLoginSubmit}
          style={{
            width: '100%',
            maxWidth: '380px',
            backgroundColor: '#112018',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            borderRadius: '12px',
            boxShadow: '0 16px 32px rgba(0, 0, 0, 0.45)',
            padding: '24px',
            color: '#f8fafc',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <EyeIcon size={18} color="#f59e0b" />
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 600, color: '#f8fafc' }}>
                {t(language, 'admin.loginTitle')}
              </h2>
            </div>
            <p style={{ margin: 0, fontSize: '12px', fontWeight: 400, color: '#94a3b8', lineHeight: 1.45 }}>
              {t(language, 'admin.loginDesc')}
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label
              htmlFor="admin-username-input"
              style={{ fontSize: '12px', fontWeight: 500, color: '#cbd5e1' }}
            >
              {t(language, 'admin.usernameLabel')}
            </label>
            <input
              id="admin-username-input"
              data-testid="admin-username-input"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (loginError) setLoginError(null);
              }}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '9px 12px',
                borderRadius: '8px',
                backgroundColor: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                color: '#f8fafc',
                fontSize: '13px',
                fontWeight: 400,
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label
              htmlFor="admin-password-input"
              style={{ fontSize: '12px', fontWeight: 500, color: '#cbd5e1' }}
            >
              {t(language, 'admin.passwordLabel')}
            </label>
            <input
              id="admin-password-input"
              data-testid="admin-password-input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (loginError) setLoginError(null);
              }}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '9px 12px',
                borderRadius: '8px',
                backgroundColor: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                color: '#f8fafc',
                fontSize: '13px',
                fontWeight: 400,
              }}
            />
          </div>

          {loginError && (
            <div
              role="alert"
              style={{
                fontSize: '12px',
                fontWeight: 500,
                color: '#fca5a5',
                backgroundColor: 'rgba(220, 38, 38, 0.14)',
                border: '1px solid rgba(220, 38, 38, 0.35)',
                borderRadius: '8px',
                padding: '8px 10px',
              }}
            >
              {loginError}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
            <button
              type="submit"
              data-testid="admin-login-btn"
              disabled={submitting}
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: '8px',
                backgroundColor: '#d97706',
                border: '1px solid #f59e0b',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: 600,
                cursor: submitting ? 'wait' : 'pointer',
              }}
            >
              {t(language, 'admin.signInBtn')}
            </button>

            <button
              type="button"
              onClick={onBackToLobby}
              style={{
                width: '100%',
                padding: '9px 14px',
                borderRadius: '8px',
                backgroundColor: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                color: '#cbd5e1',
                fontSize: '12px',
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              {t(language, 'admin.backToLobby')}
            </button>
          </div>
        </form>
      </section>
    );
  }

  return (
    <section
      aria-label={t(language, 'admin.title')}
      style={{
        position: 'relative',
        flex: 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        padding: '12px 16px',
        gap: '10px',
        backgroundColor: 'transparent',
        overflow: 'hidden',
      }}
    >
      {/* Top Toolbar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          padding: '10px 14px',
          backgroundColor: '#112018',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: '10px',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 600, color: '#f8fafc' }}>
            {t(language, 'admin.title')}
          </h2>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '3px 9px',
              borderRadius: '999px',
              backgroundColor: 'rgba(245, 158, 11, 0.14)',
              border: '1px solid rgba(245, 158, 11, 0.32)',
              color: '#fbbf24',
              fontSize: '11px',
              fontWeight: 500,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                backgroundColor: connected ? '#10b981' : '#64748b',
                display: 'inline-block',
              }}
            />
            {t(language, 'admin.activeLobbies', { count: rooms.length })}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          {/* Zoom Controls */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              backgroundColor: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '8px',
              overflow: 'hidden',
            }}
          >
            <button
              type="button"
              data-testid="admin-zoom-out"
              aria-label="Zoom out"
              onClick={() => setZoomScale((z) => clampZoom(z - ZOOM_STEP))}
              style={{
                padding: '5px 9px',
                backgroundColor: 'transparent',
                border: 'none',
                borderRight: '1px solid rgba(255, 255, 255, 0.08)',
                color: '#e2e8f0',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              -
            </button>
            <button
              type="button"
              data-testid="admin-zoom-reset"
              onClick={() => setZoomScale(1)}
              style={{
                padding: '5px 8px',
                backgroundColor: 'transparent',
                border: 'none',
                color: '#cbd5e1',
                fontSize: '11px',
                fontWeight: 500,
                fontVariantNumeric: 'tabular-nums',
                cursor: 'pointer',
                minWidth: '46px',
              }}
            >
              {Math.round(zoomScale * 100)}%
            </button>
            <button
              type="button"
              data-testid="admin-zoom-in"
              aria-label="Zoom in"
              onClick={() => setZoomScale((z) => clampZoom(z + ZOOM_STEP))}
              style={{
                padding: '5px 9px',
                backgroundColor: 'transparent',
                border: 'none',
                borderLeft: '1px solid rgba(255, 255, 255, 0.08)',
                color: '#e2e8f0',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              +
            </button>
          </div>

          <button
            type="button"
            data-testid="admin-refresh-btn"
            onClick={() => void onRefresh()}
            style={{
              padding: '6px 10px',
              borderRadius: '8px',
              backgroundColor: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              color: '#e2e8f0',
              fontSize: '11px',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            {t(language, 'admin.refresh')}
          </button>

          <button
            type="button"
            data-testid="admin-logout-btn"
            onClick={() => void onLogout()}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '6px 10px',
              borderRadius: '8px',
              backgroundColor: 'rgba(220, 38, 38, 0.14)',
              border: '1px solid rgba(220, 38, 38, 0.35)',
              color: '#fca5a5',
              fontSize: '11px',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            <LogOutIcon size={12} />
            <span>{t(language, 'admin.logout')}</span>
          </button>

          <button
            type="button"
            onClick={onBackToLobby}
            style={{
              padding: '6px 10px',
              borderRadius: '8px',
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              color: '#cbd5e1',
              fontSize: '11px',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            {t(language, 'admin.backToLobby')}
          </button>
        </div>
      </div>

      {/* Mobile Gesture Hint */}
      <div
        style={{
          fontSize: '11px',
          fontWeight: 400,
          color: '#94a3b8',
          padding: '0 2px',
          flexShrink: 0,
        }}
      >
        {t(language, 'admin.mobileGestureHint')}
      </div>

      {/* Interactive Drag-to-Slide & 2-Finger Pinch-to-Zoom Viewport */}
      <div
        ref={viewportRef}
        data-testid="admin-table-viewport"
        className={`admin-table-viewport${isDragging ? ' is-dragging' : ''}`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={endMouseDrag}
        onMouseLeave={endMouseDrag}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEndOrCancel}
        onTouchCancel={handleTouchEndOrCancel}
        style={{
          overflow: 'auto',
          WebkitOverflowScrolling: 'touch',
          flex: 1,
          minHeight: 0,
          touchAction: 'pan-x pan-y',
          backgroundColor: '#112018',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: '10px',
          position: 'relative',
        }}
      >
        {rooms.length === 0 ? (
          <div
            style={{
              height: '100%',
              minHeight: '180px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '24px',
              color: '#94a3b8',
              fontSize: '13px',
              fontWeight: 400,
              textAlign: 'center',
            }}
          >
            {t(language, 'admin.emptyState')}
          </div>
        ) : (
          <div
            className="admin-table-zoom-wrapper"
            style={{
              transform: `scale(${zoomScale})`,
              transformOrigin: 'top left',
              minWidth: '760px',
              width: '100%',
            }}
          >
            <table className="admin-lobby-table">
              <thead>
                <tr>
                  <th style={{ width: '48px', textAlign: 'center' }}>{t(language, 'admin.colNo')}</th>
                  <th style={{ width: '165px' }}>{t(language, 'admin.colLobbyCode')}</th>
                  <th style={{ width: '118px' }}>{t(language, 'admin.colDuration')}</th>
                  <th style={{ width: '76px', textAlign: 'center' }}>{t(language, 'admin.colOnline')}</th>
                  <th>{t(language, 'admin.colPlayers')}</th>
                  <th>{t(language, 'admin.colSpectators')}</th>
                  <th style={{ width: '72px', textAlign: 'center' }}>{t(language, 'admin.colWatch')}</th>
                </tr>
              </thead>
              <tbody>
                {rooms.map((room, index) => {
                  const statusInfo = getStatusInfo(room.status, language);
                  return (
                    <tr key={room.roomId}>
                      <td
                        style={{
                          textAlign: 'center',
                          color: '#94a3b8',
                          fontVariantNumeric: 'tabular-nums',
                          fontWeight: 500,
                        }}
                      >
                        {index + 1}
                      </td>

                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                          <span
                            style={{
                              fontFamily:
                                'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                              fontSize: '13px',
                              fontWeight: 600,
                              letterSpacing: '0.06em',
                              color: '#fbbf24',
                            }}
                          >
                            {room.roomId}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                            <span
                              style={{
                                fontSize: '10px',
                                fontWeight: 600,
                                padding: '2px 6px',
                                borderRadius: '4px',
                                backgroundColor: 'rgba(255, 255, 255, 0.08)',
                                border: '1px solid rgba(255, 255, 255, 0.14)',
                                color: '#e2e8f0',
                              }}
                            >
                              {room.mode}
                            </span>
                            <span
                              style={{
                                fontSize: '10px',
                                fontWeight: 500,
                                padding: '2px 6px',
                                borderRadius: '4px',
                                backgroundColor: statusInfo.bg,
                                border: `1px solid ${statusInfo.border}`,
                                color: statusInfo.color,
                              }}
                            >
                              {statusInfo.label}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td
                        style={{
                          fontVariantNumeric: 'tabular-nums',
                          color: '#e2e8f0',
                          fontSize: '12px',
                          fontWeight: 500,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {formatActiveDuration(nowMs - room.createdAt)}
                      </td>

                      <td
                        style={{
                          textAlign: 'center',
                          fontVariantNumeric: 'tabular-nums',
                          color: '#f8fafc',
                          fontSize: '12px',
                          fontWeight: 600,
                        }}
                      >
                        {room.onlineHumanCount}/{room.capacity}
                      </td>

                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                          {room.players.map((p) => (
                            <span
                              key={`${room.roomId}-seat-${p.seat}`}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '3px 7px',
                                borderRadius: '6px',
                                backgroundColor: p.isBot
                                  ? 'rgba(148, 163, 184, 0.1)'
                                  : p.isConnected
                                    ? 'rgba(16, 185, 129, 0.1)'
                                    : 'rgba(248, 113, 113, 0.1)',
                                border: p.isBot
                                  ? '1px solid rgba(148, 163, 184, 0.22)'
                                  : p.isConnected
                                    ? '1px solid rgba(16, 185, 129, 0.25)'
                                    : '1px solid rgba(248, 113, 113, 0.28)',
                                color: p.isConnected || p.isBot ? '#e2e8f0' : '#fca5a5',
                                fontSize: '11px',
                                fontWeight: 500,
                              }}
                            >
                              {p.isBot ? (
                                <BotIcon size={12} color="#94a3b8" />
                              ) : (
                                <UserIcon size={12} color={p.isConnected ? '#6ee7b7' : '#f87171'} />
                              )}
                              <span>{p.nickname}</span>
                              {p.isBot && (
                                <span
                                  style={{
                                    fontSize: '9px',
                                    fontWeight: 500,
                                    color: '#94a3b8',
                                    paddingLeft: '2px',
                                  }}
                                >
                                  {t(language, 'admin.botTag')}
                                </span>
                              )}
                              {!p.isBot && !p.isConnected && (
                                <span
                                  style={{
                                    fontSize: '9px',
                                    fontWeight: 500,
                                    color: '#fca5a5',
                                    paddingLeft: '2px',
                                  }}
                                >
                                  {t(language, 'admin.offlineTag')}
                                </span>
                              )}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td>
                        {room.spectatorCount === 0 && room.spectators.length === 0 ? (
                          <span style={{ fontSize: '12px', color: '#64748b' }}>
                            {t(language, 'admin.noSpectators')}
                          </span>
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '5px' }}>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                minWidth: '20px',
                                height: '20px',
                                padding: '0 6px',
                                borderRadius: '999px',
                                backgroundColor: 'rgba(245, 158, 11, 0.16)',
                                border: '1px solid rgba(245, 158, 11, 0.35)',
                                color: '#fbbf24',
                                fontSize: '11px',
                                fontWeight: 600,
                                fontVariantNumeric: 'tabular-nums',
                              }}
                            >
                              {room.spectatorCount}
                            </span>
                            {room.spectators.map((s, sIdx) => (
                              <span
                                key={`${room.roomId}-spec-${sIdx}-${s.nickname}`}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  padding: '3px 7px',
                                  borderRadius: '6px',
                                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                                  border: '1px solid rgba(255, 255, 255, 0.12)',
                                  color: s.isConnected ? '#e2e8f0' : '#fca5a5',
                                  fontSize: '11px',
                                  fontWeight: 500,
                                }}
                              >
                                <EyeIcon size={11} color="#94a3b8" />
                                <span>{s.nickname}</span>
                                <span
                                  style={{
                                    fontSize: '9px',
                                    fontWeight: 600,
                                    color: s.isPureSpectator ? '#fbbf24' : '#93c5fd',
                                  }}
                                >
                                  {s.isPureSpectator
                                    ? t(language, 'admin.pureSpectatorTag')
                                    : t(language, 'admin.queueTag', { pos: s.queuePosition ?? 1 })}
                                </span>
                              </span>
                            ))}
                          </div>
                        )}
                      </td>

                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          className="admin-watch-btn"
                          data-testid={`admin-watch-${room.roomId}`}
                          aria-label={t(language, 'admin.watchRoomAria', { roomId: room.roomId })}
                          title={t(language, 'admin.watchRoomAria', { roomId: room.roomId })}
                          onClick={() => void onWatchRoom(room.roomId)}
                          style={{
                            minHeight: '36px',
                            minWidth: '36px',
                            padding: '6px 10px',
                            borderRadius: '8px',
                            backgroundColor: 'rgba(245, 158, 11, 0.14)',
                            border: '1px solid rgba(245, 158, 11, 0.4)',
                            color: '#fbbf24',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <EyeIcon size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
