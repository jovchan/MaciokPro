// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { AdminRoomSummary } from '@mahcok/shared';
import { AdminDashboard, formatActiveDuration } from '../src/components/AdminDashboard';

const sampleRooms: AdminRoomSummary[] = [
  {
    roomId: 'ROOM1',
    mode: '4P',
    status: 'PLAYING',
    createdAt: Date.now() - 125_000, // 02m 05s ago
    capacity: 4,
    onlineHumanCount: 2,
    seatedCount: 4,
    players: [
      { seat: 0, nickname: 'Alice', isBot: false, isConnected: true, isHost: true },
      { seat: 1, nickname: 'Bob', isBot: false, isConnected: true, isHost: false },
      { seat: 2, nickname: 'Bot Alpha', isBot: true, isConnected: true, isHost: false },
      { seat: 3, nickname: 'Charlie', isBot: false, isConnected: false, isHost: false },
    ],
    spectatorCount: 2,
    spectators: [
      { nickname: 'WatcherOne', isPureSpectator: true, isConnected: true },
      { nickname: 'QueuedTwo', isPureSpectator: false, isConnected: true, queuePosition: 1 },
    ],
  },
];

describe('AdminDashboard Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('formats active duration cleanly for negative, sub-hour, and multi-hour values', () => {
    expect(formatActiveDuration(-5000)).toBe('00m 00s');
    expect(formatActiveDuration(0)).toBe('00m 00s');
    expect(formatActiveDuration(125_000)).toBe('02m 05s');
    expect(formatActiveDuration(3_723_000)).toBe('1h 02m 03s');
  });

  it('renders login form when not authenticated, submits credentials to onLogin, and displays inline error on failure', async () => {
    const onLogin = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, error: 'Invalid username or password' })
      .mockResolvedValueOnce({ ok: true });
    const onBackToLobby = vi.fn();

    render(
      <AdminDashboard
        isAuthenticated={false}
        rooms={[]}
        connected={true}
        language="en"
        onLogin={onLogin}
        onLogout={vi.fn()}
        onRefresh={vi.fn()}
        onWatchRoom={vi.fn()}
        onBackToLobby={onBackToLobby}
      />
    );

    const usernameInput = screen.getByTestId('admin-username-input');
    const passwordInput = screen.getByTestId('admin-password-input');
    const submitBtn = screen.getByTestId('admin-login-btn');

    fireEvent.change(usernameInput, { target: { value: 'wrong' } });
    fireEvent.change(passwordInput, { target: { value: 'creds' } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(onLogin).toHaveBeenCalledWith('wrong', 'creds');
    });

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/invalid username or password/i);

    // Retry with valid credentials clears error
    fireEvent.change(usernameInput, { target: { value: 'admin' } });
    fireEvent.change(passwordInput, { target: { value: 'admin' } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(onLogin).toHaveBeenCalledWith('admin', 'admin');
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('renders all 7 columns, player/spectator details, online ratio, and invokes onWatchRoom when Watch button is clicked', () => {
    const onWatchRoom = vi.fn();
    const onRefresh = vi.fn();
    const onLogout = vi.fn();

    render(
      <AdminDashboard
        isAuthenticated={true}
        rooms={sampleRooms}
        connected={true}
        language="en"
        onLogin={vi.fn()}
        onLogout={onLogout}
        onRefresh={onRefresh}
        onWatchRoom={onWatchRoom}
        onBackToLobby={vi.fn()}
      />
    );

    // 7 table column headers
    const headers = screen.getAllByRole('columnheader');
    expect(headers).toHaveLength(7);
    expect(headers.map((h) => h.textContent?.trim())).toEqual([
      'No.',
      'Lobby Code',
      'Active Duration',
      'Online',
      'Players',
      'Spectators',
      'Watch',
    ]);

    // Room row content
    expect(screen.getByText('ROOM1')).toBeDefined();
    expect(screen.getByText('2/4')).toBeDefined();
    expect(screen.getByText(/\d{2}m \d{2}s/)).toBeDefined();

    // All players
    expect(screen.getByText('Alice')).toBeDefined();
    expect(screen.getByText('Bob')).toBeDefined();
    expect(screen.getByText('Bot Alpha')).toBeDefined();
    expect(screen.getByText('Charlie')).toBeDefined();

    // Spectator count & names
    expect(screen.getByText('2')).toBeDefined();
    expect(screen.getByText('WatcherOne')).toBeDefined();
    expect(screen.getByText('QueuedTwo')).toBeDefined();

    // Watch button
    const watchBtn = screen.getByTestId('admin-watch-ROOM1');
    expect(watchBtn.querySelector('svg')).not.toBeNull();
    fireEvent.click(watchBtn);
    expect(onWatchRoom).toHaveBeenCalledWith('ROOM1');

    // Refresh & Logout buttons
    fireEvent.click(screen.getByTestId('admin-refresh-btn'));
    expect(onRefresh).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('admin-logout-btn'));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('supports zoom buttons and 2-finger pinch-to-zoom on admin-table-viewport', () => {
    render(
      <AdminDashboard
        isAuthenticated={true}
        rooms={sampleRooms}
        connected={true}
        language="en"
        onLogin={vi.fn()}
        onLogout={vi.fn()}
        onRefresh={vi.fn()}
        onWatchRoom={vi.fn()}
        onBackToLobby={vi.fn()}
      />
    );

    const zoomOut = screen.getByTestId('admin-zoom-out');
    const zoomReset = screen.getByTestId('admin-zoom-reset');
    const zoomIn = screen.getByTestId('admin-zoom-in');
    const viewport = screen.getByTestId('admin-table-viewport');

    expect(zoomReset.textContent).toBe('100%');

    fireEvent.click(zoomOut);
    expect(zoomReset.textContent).toBe('90%');

    fireEvent.click(zoomIn);
    fireEvent.click(zoomIn);
    expect(zoomReset.textContent).toBe('110%');

    fireEvent.click(zoomReset);
    expect(zoomReset.textContent).toBe('100%');

    // 2-finger pinch from 200px down to 120px -> 60%
    fireEvent.touchStart(viewport, {
      touches: [
        { clientX: 0, clientY: 0 },
        { clientX: 200, clientY: 0 },
      ],
    });
    fireEvent.touchMove(viewport, {
      touches: [
        { clientX: 0, clientY: 0 },
        { clientX: 120, clientY: 0 },
      ],
    });
    fireEvent.touchEnd(viewport, { touches: [] });

    expect(zoomReset.textContent).toBe('60%');
  });
});
