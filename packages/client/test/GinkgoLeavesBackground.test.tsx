// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import {
  GinkgoLeavesBackground,
  LOBBY_GINKGO_LEAVES,
  TABLE_GINKGO_LEAVES,
} from '../src/components/GinkgoLeavesBackground';
import { LobbyView } from '../src/components/LobbyView';
import { AdminDashboard } from '../src/components/AdminDashboard';
import App from '../src/App';
import * as audioUtils from '../src/utils/audio';

const mockSocket = {
  id: 'socket-ginkgo-test',
  connected: true,
  on: vi.fn(),
  off: vi.fn(),
  emit: vi.fn(),
  disconnect: vi.fn(),
  connect: vi.fn(),
};

vi.mock('socket.io-client', () => ({
  io: vi.fn(() => mockSocket),
}));

describe('GinkgoLeavesBackground', () => {
  it('renders lobby variant with 14 deterministic SVG leaves (8 mobile-visible), strict opacity 0.25-0.45, and non-interactive behind-objects container', () => {
    const { container, rerender } = render(<GinkgoLeavesBackground variant="lobby" />);
    const backdrop = container.querySelector('[data-testid="ginkgo-backdrop"]') as HTMLElement;
    expect(backdrop).toBeTruthy();
    expect(backdrop.getAttribute('aria-hidden')).toBe('true');
    expect(backdrop.className).toContain('ginkgo-backdrop');
    expect(backdrop.className).toContain('ginkgo-backdrop-lobby');
    expect(backdrop.style.position).toBe('absolute');
    expect(backdrop.style.pointerEvents).toBe('none');
    expect(backdrop.style.overflow).toBe('hidden');
    expect(backdrop.style.zIndex).toBe('0');

    const leaves = backdrop.querySelectorAll('[data-testid="ginkgo-leaf"]');
    expect(leaves.length).toBe(14);
    expect(LOBBY_GINKGO_LEAVES.filter((l) => !l.desktopOnly).length).toBe(8);
    expect(backdrop.querySelectorAll('.ginkgo-leaf-desktop-only').length).toBe(6);

    for (const leaf of LOBBY_GINKGO_LEAVES) {
      expect(leaf.opacity).toBeGreaterThanOrEqual(0.25);
      expect(leaf.opacity).toBeLessThanOrEqual(0.45);
      expect(['#eab308', '#d97706', '#f59e0b']).toContain(leaf.color);
      expect(leaf.fallDelaySec).toBeLessThan(0);
    }

    // Custom vector SVG (fan leaf path + veins), zero emojis or text nodes
    const svgs = backdrop.querySelectorAll('svg');
    expect(svgs.length).toBe(14);
    expect(backdrop.querySelectorAll('svg path').length).toBeGreaterThanOrEqual(14 * 2);
    expect(backdrop.textContent?.trim()).toBe('');

    // Deterministic across re-renders
    const firstSnapshot = backdrop.innerHTML;
    rerender(<GinkgoLeavesBackground variant="lobby" />);
    expect(backdrop.innerHTML).toBe(firstSnapshot);
  });

  it('renders table variant with 7 ultra-subtle leaves (5 mobile-visible) and strict opacity 0.10-0.18', () => {
    const { container } = render(<GinkgoLeavesBackground variant="table" />);
    const backdrop = container.querySelector('[data-testid="ginkgo-backdrop"]') as HTMLElement;
    expect(backdrop.className).toContain('ginkgo-backdrop-table');

    const leaves = backdrop.querySelectorAll('[data-testid="ginkgo-leaf"]');
    expect(leaves.length).toBe(7);
    expect(TABLE_GINKGO_LEAVES.filter((l) => !l.desktopOnly).length).toBe(5);
    expect(backdrop.querySelectorAll('.ginkgo-leaf-desktop-only').length).toBe(2);

    for (const leaf of TABLE_GINKGO_LEAVES) {
      expect(leaf.opacity).toBeGreaterThanOrEqual(0.10);
      expect(leaf.opacity).toBeLessThanOrEqual(0.18);
      expect(['#eab308', '#d97706', '#f59e0b']).toContain(leaf.color);
      expect(leaf.fallDelaySec).toBeLessThan(0);
    }
  });

  it('defines GPU CSS keyframes, mobile reduction, and prefers-reduced-motion rules in index.css', () => {
    const css = fs.readFileSync(path.resolve(__dirname, '../src/index.css'), 'utf8');
    expect(css).toContain('@keyframes ginkgo-fall');
    expect(css).toContain('@keyframes ginkgo-sway');
    expect(css).toContain('translate3d(');
    expect(css).toContain('.ginkgo-leaf-desktop-only');
    expect(css).toMatch(/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/);
  });
});

describe('GinkgoLeavesBackground Behind-All-Objects Layering Integration', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    window.history.pushState({}, '', '/');
    audioUtils.__resetAudioForTests?.();
    vi.clearAllMocks();
  });

  it('positions LobbyView above backdrop with position: relative and non-trapping z-index', () => {
    const { container } = render(
      <LobbyView
        nickname="BudiPro"
        onChangeNickname={vi.fn()}
        onStartSingleplayer={vi.fn()}
        onCreateRoom={vi.fn()}
        onJoinRoom={vi.fn()}
      />
    );
    const lobbyRoot = container.querySelector('.lobby-container') as HTMLElement;
    expect(lobbyRoot).toBeTruthy();
    expect(lobbyRoot.style.position).toBe('relative');
    expect(lobbyRoot.style.zIndex).toBe('');
  });

  it('uses transparent background and position: relative on AdminDashboard login and authenticated views', () => {
    const { container, rerender } = render(
      <AdminDashboard
        isAuthenticated={false}
        rooms={[]}
        connected={true}
        language="en"
        onLogin={vi.fn()}
        onLogout={vi.fn()}
        onRefresh={vi.fn()}
        onWatchRoom={vi.fn()}
        onBackToLobby={vi.fn()}
      />
    );
    const loginSection = container.querySelector('section') as HTMLElement;
    expect(loginSection).toBeTruthy();
    expect(loginSection.style.backgroundColor).toBe('transparent');
    expect(loginSection.style.position).toBe('relative');
    expect(loginSection.style.zIndex).toBe('');

    rerender(
      <AdminDashboard
        isAuthenticated={true}
        rooms={[]}
        connected={true}
        language="en"
        onLogin={vi.fn()}
        onLogout={vi.fn()}
        onRefresh={vi.fn()}
        onWatchRoom={vi.fn()}
        onBackToLobby={vi.fn()}
      />
    );
    const dashSection = container.querySelector('section') as HTMLElement;
    expect(dashSection).toBeTruthy();
    expect(dashSection.style.backgroundColor).toBe('transparent');
    expect(dashSection.style.position).toBe('relative');
    expect(dashSection.style.zIndex).toBe('');
  });

  it('mounts lobby backdrop first inside <main> behind LobbyView and AdminDashboard without duplicating', () => {
    localStorage.setItem('mahcok_nickname', 'BudiPro');
    const { container } = render(<App />);

    const mainEl = container.querySelector('main') as HTMLElement;
    expect(mainEl).toBeTruthy();
    expect(mainEl.style.position).toBe('relative');
    expect(mainEl.style.zIndex).toBe('');

    const backdrops = container.querySelectorAll('[data-testid="ginkgo-backdrop"]');
    expect(backdrops.length).toBe(1);
    const backdrop = backdrops[0] as HTMLElement;
    expect(backdrop.className).toContain('ginkgo-backdrop-lobby');
    expect(mainEl.firstElementChild).toBe(backdrop);

    const lobbyRoot = container.querySelector('.lobby-container') as HTMLElement;
    expect(lobbyRoot).toBeTruthy();
    expect(backdrop.compareDocumentPosition(lobbyRoot) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('mounts lobby backdrop first inside <main> behind /admin view without duplicating', () => {
    window.history.pushState({}, '', '/admin');
    const { container } = render(<App />);

    const mainEl = container.querySelector('main') as HTMLElement;
    const backdrops = container.querySelectorAll('[data-testid="ginkgo-backdrop"]');
    expect(backdrops.length).toBe(1);
    const backdrop = backdrops[0] as HTMLElement;
    expect(backdrop.className).toContain('ginkgo-backdrop-lobby');
    expect(mainEl.firstElementChild).toBe(backdrop);

    const adminSection = container.querySelector('section') as HTMLElement;
    expect(adminSection).toBeTruthy();
    expect(adminSection.style.backgroundColor).toBe('transparent');
    expect(adminSection.style.position).toBe('relative');
    expect(backdrop.compareDocumentPosition(adminSection) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('switches to a single table backdrop first inside .mahjong-table behind all table rows when in-game', () => {
    localStorage.setItem('mahcok_nickname', 'BudiPro');
    const { container } = render(<App />);

    fireEvent.click(screen.getByText(/Singleplayer|Main Sendiri/i));
    fireEvent.click(screen.getByRole('button', { name: /4 players|4 pemain/i }));

    const table = container.querySelector('.mahjong-table') as HTMLElement;
    expect(table).toBeTruthy();

    const backdrops = container.querySelectorAll('[data-testid="ginkgo-backdrop"]');
    expect(backdrops.length).toBe(1);
    const backdrop = backdrops[0] as HTMLElement;
    expect(backdrop.className).toContain('ginkgo-backdrop-table');
    expect(table.firstElementChild).toBe(backdrop);

    // Table layout rows paint above the backdrop (following in DOM + position: relative) without numeric z-index trapping
    const middleRow = container.querySelector('.table-middle-row') as HTMLElement;
    expect(middleRow).toBeTruthy();
    expect(middleRow.style.position).toBe('relative');
    expect(middleRow.style.zIndex).toBe('');
    expect(backdrop.compareDocumentPosition(middleRow) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const topRow = middleRow.previousElementSibling as HTMLElement;
    expect(topRow).toBeTruthy();
    expect(topRow.style.position).toBe('relative');
    expect(topRow.style.zIndex).toBe('');

    const bottomRow = middleRow.nextElementSibling as HTMLElement;
    expect(bottomRow).toBeTruthy();
    expect(bottomRow.style.position).toBe('relative');
    expect(bottomRow.style.zIndex).toBe('');
  });
});
