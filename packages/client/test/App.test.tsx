// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react';
import React from 'react';
import { createTile, PublicTableState } from '@mahcok/shared';
import App from '../src/App';
import * as audioUtils from '../src/utils/audio';

const socketHandlers: Record<string, Function> = {};
const mockSocket = {
  id: 'socket-test-123',
  connected: true,
  on: vi.fn((event: string, handler: Function) => {
    socketHandlers[event] = handler;
  }),
  off: vi.fn((event: string) => {
    delete socketHandlers[event];
  }),
  emit: vi.fn(),
  disconnect: vi.fn(),
  connect: vi.fn(),
};

vi.mock('socket.io-client', () => {
  return {
    io: vi.fn(() => mockSocket),
  };
});

describe('App Integration', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    window.history.pushState({}, '', '/');
    audioUtils.__resetAudioForTests?.();
    vi.clearAllMocks();
  });

  it('opens Nickname modal if first time, then transitions to Lobby', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /enter nickname|masukkan nama panggilan/i })).toBeDefined();

    const input = screen.getByPlaceholderText(/nickname|nama kamu/i);
    fireEvent.change(input, { target: { value: 'TestPlayer' } });
    fireEvent.click(screen.getByRole('button', { name: /^save/i }));

    expect(screen.getByText(/Singleplayer|Main Sendiri/i)).toBeDefined();
    expect(screen.getByText(/Create Room|Buat Room/i)).toBeDefined();
  });

  it('starts singleplayer game and renders game table components', () => {
    localStorage.setItem('mahcok_nickname', 'BudiPro');
    render(<App />);

    // In Lobby
    expect(screen.getByText(/Singleplayer|Main Sendiri/i)).toBeDefined();
    fireEvent.click(screen.getByText(/Singleplayer|Main Sendiri/i));

    // Mode selection modal
    expect(screen.getByText(/Select Singleplayer Mode|Pilih Mode Main Sendiri/i)).toBeDefined();
    const mode4pBtn = screen.getByRole('button', { name: /4 players|4 pemain/i });
    fireEvent.click(mode4pBtn);

    // Now on game table
    expect(screen.getByText(/Leave Table|Keluar Meja/i)).toBeDefined();
    expect(screen.getByText(/Wall:|Dinding:/i)).toBeDefined();
    // Opponents should be rendered
    expect(screen.getByText('Bot Alpha')).toBeDefined();

    // Leave game returns to lobby
    fireEvent.click(screen.getByRole('button', { name: /Leave Table|Keluar Meja/i }));
    expect(screen.getByText(/Singleplayer|Main Sendiri/i)).toBeDefined();
  });

  it('allows toggling audio mute in header', () => {
    localStorage.setItem('mahcok_nickname', 'BudiPro');
    render(<App />);

    const muteBtn = screen.getByRole('button', { name: /Audio|Suara|Mute/i });
    expect(muteBtn).toBeDefined();
    fireEvent.click(muteBtn);
  });

  it('allows opening nickname modal to change name from header', () => {
    localStorage.setItem('mahcok_nickname', 'BudiPro');
    render(<App />);

    const changeNameBtns = screen.getAllByRole('button', { name: /Change Name|Ganti Nama/i });
    fireEvent.click(changeNameBtns[0]);

    expect(screen.getByRole('dialog', { name: /Set Nickname|Atur Nama Panggilan/i })).toBeDefined();
  });

  it('starts 3P singleplayer game and allows tile selection and discard', () => {
    localStorage.setItem('mahcok_nickname', 'BudiPro');
    render(<App />);

    fireEvent.click(screen.getByText(/Singleplayer|Main Sendiri/i));
    const mode3pBtn = screen.getByRole('button', { name: /3 players|3 pemain/i });
    fireEvent.click(mode3pBtn);

    // On table in 3P mode
    expect(screen.getByText(/Leave Table|Keluar Meja/i)).toBeDefined();
    expect(screen.getByText('Bot Alpha')).toBeDefined();
    expect(screen.getByText('Bot Beta')).toBeDefined();
    // Bot Gamma shouldn't exist in 3P
    expect(screen.queryByText('Bot Gamma')).toBeNull();

    // Player starts with 14 tiles (dealer seat 0)
    const tileButtons = screen.getAllByRole('button').filter((b) => b.className.includes('mahjong-tile'));
    expect(tileButtons.length).toBeGreaterThan(0);

    // Select the first tile
    fireEvent.click(tileButtons[0]);

    // Discard button should appear
    const discardBtn = screen.getByRole('button', { name: /Discard:|Buang:/i });
    expect(discardBtn).toBeDefined();
    fireEvent.click(discardBtn);
  });

  it('displays host left modal when hostLeft is received and returns to lobby on Exit to Lobby click', () => {
    localStorage.setItem('mahcok_nickname', 'RemainingPlayer');
    render(<App />);

    expect(socketHandlers['HOST_LEFT']).toBeDefined();

    // Trigger HOST_LEFT
    act(() => {
      socketHandlers['HOST_LEFT']({ message: 'Host has left the table. The game session has ended.' });
    });

    // Check modal appears with exact text
    expect(
      screen.getByText('Host has left the table. The game session has ended.')
    ).toBeDefined();

    // ONLY an Exit to Lobby button
    const exitBtn = screen.getByRole('button', { name: /^Exit to Lobby$/i });
    expect(exitBtn).toBeDefined();

    // Click Exit to Lobby
    fireEvent.click(exitBtn);

    // Modal is dismissed and user is in lobby
    expect(
      screen.queryByText('Host has left the table. The game session has ended.')
    ).toBeNull();
    expect(screen.getByText(/Singleplayer|Main Sendiri/i)).toBeDefined();
  });

  describe('Spectator God-Eye UI', () => {
    it('renders spectator God-Eye view with queue banner and all open hands in 4P mode', () => {
      localStorage.setItem('mahcok_nickname', 'SpectatorUser');
      render(<App />);

      const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);

      const spectatorState: PublicTableState = {
        roomId: 'SPEC4P',
        mode: '4P',
        status: 'PLAYING',
        dealerSeat: 0,
        currentTurnSeat: 1,
        tableWind: 'east',
        wallCount: 68,
        lastDiscard: null,
        lastDiscardSeat: null,
        isSpectator: true,
        spectatorQueuePosition: 2,
        openHands: {
          0: [t('wan', 1, 0), t('wan', 2, 0)],
          1: [t('tong', 3, 0), t('tong', 4, 0)],
          2: [t('tiao', 5, 0), t('tiao', 6, 0)],
          3: [t('wind', 'east', 0), t('wind', 'south', 0)],
        },
        opponents: [
          { seat: 0, nickname: 'PlayerBottom', isBot: false, tileCount: 2, melds: [], discards: [], winCount: 1, isConnected: true },
          { seat: 1, nickname: 'PlayerRight', isBot: true, tileCount: 2, melds: [], discards: [], winCount: 0, isConnected: true },
          { seat: 2, nickname: 'PlayerTop', isBot: true, tileCount: 2, melds: [], discards: [], winCount: 0, isConnected: true },
          { seat: 3, nickname: 'PlayerLeft', isBot: true, tileCount: 2, melds: [], discards: [], winCount: 0, isConnected: true },
        ],
      };

      act(() => {
        socketHandlers['ROOM_STATE'](spectatorState);
      });

      // 1. Spectator status banner
      const banner = screen.getByTestId('spectator-banner');
      expect(banner).toBeDefined();
      expect(screen.getByText(/Spectating Game \(Queue: #2\)|Menonton Game \(Antrean Masuk: #2\)/i)).toBeDefined();

      // 2. Open hands for all 4 seats are rendered
      expect(screen.getByTestId('open-hand-0')).toBeDefined();
      expect(screen.getByTestId('open-hand-1')).toBeDefined();
      expect(screen.getByTestId('open-hand-2')).toBeDefined();
      expect(screen.getByTestId('open-hand-3')).toBeDefined();

      // 3. Seat anchoring in 4P mode:
      // Seat 0 is Bottom
      expect(screen.getByTestId('open-hand-0').closest('.opponent-bottom')).not.toBeNull();
      // Seat 1 is Right
      expect(screen.getByTestId('open-hand-1').closest('.opponent-right')).not.toBeNull();
      // Seat 2 is Top
      expect(screen.getByTestId('open-hand-2').closest('.opponent-top')).not.toBeNull();
      // Seat 3 is Left
      expect(screen.getByTestId('open-hand-3').closest('.opponent-left')).not.toBeNull();

      // 4. Read-only: No gameplay controls
      expect(screen.queryByRole('button', { name: /Discard:|Buang:/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /HU! \(WIN\)/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /Concealed Kong/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /Promoted Kong/i })).toBeNull();
      expect(screen.queryByTestId('arrange-hand-btn')).toBeNull();

      // 5. Header "Leave Table" button works cleanly
      const leaveBtn = screen.getByRole('button', { name: /Leave Table|Keluar Meja/i });
      expect(leaveBtn).toBeDefined();
      fireEvent.click(leaveBtn);

      expect(mockSocket.emit).toHaveBeenCalledWith('LEAVE_ROOM', { roomId: 'SPEC4P' }, expect.any(Function));
      expect(screen.getByText(/Singleplayer|Main Sendiri/i)).toBeDefined();
    });

    it('renders spectator God-Eye view with 3P seat anchoring (Top omitted, Seats 0, 1, 2) and default queue position', () => {
      localStorage.setItem('mahcok_nickname', 'SpectatorUser');
      render(<App />);

      const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);

      const spectator3PState: PublicTableState = {
        roomId: 'SPEC3P',
        mode: '3P',
        status: 'PLAYING',
        dealerSeat: 0,
        currentTurnSeat: 0,
        tableWind: 'east',
        wallCount: 50,
        lastDiscard: null,
        lastDiscardSeat: null,
        isSpectator: true,
        // spectatorQueuePosition omitted -> defaults to #1
        openHands: {
          0: [t('wan', 1, 0)],
          1: [t('tong', 2, 0)],
          2: [t('tiao', 3, 0)],
        },
        opponents: [
          { seat: 0, nickname: 'P0', isBot: false, tileCount: 1, melds: [], discards: [], winCount: 0, isConnected: true },
          { seat: 1, nickname: 'P1', isBot: true, tileCount: 1, melds: [], discards: [], winCount: 0, isConnected: true },
          { seat: 2, nickname: 'P2', isBot: true, tileCount: 1, melds: [], discards: [], winCount: 0, isConnected: true },
        ],
      };

      act(() => {
        socketHandlers['ROOM_STATE'](spectator3PState);
      });

      // Default queue position #1
      expect(screen.getByText(/Spectating Game \(Queue: #1\)|Menonton Game \(Antrean Masuk: #1\)/i)).toBeDefined();

      // Top is omitted in 3P mode
      expect(document.querySelector('.opponent-top')).toBeNull();

      // Anchoring in 3P: Seat 0 Bottom, Seat 1 Right, Seat 2 Left
      expect(screen.getByTestId('open-hand-0').closest('.opponent-bottom')).not.toBeNull();
      expect(screen.getByTestId('open-hand-1').closest('.opponent-right')).not.toBeNull();
      expect(screen.getByTestId('open-hand-2').closest('.opponent-left')).not.toBeNull();
    });
  });

  describe('Mobile Haptic Alerts', () => {
    let vibrateSpy: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      vibrateSpy = vi.fn();
      Object.defineProperty(navigator, 'vibrate', {
        value: vibrateSpy,
        writable: true,
        configurable: true,
      });
    });

    it('triggers turn haptic when entering player turn and click haptic on tile selection', () => {
      localStorage.setItem('mahcok_nickname', 'HapticPlayer');
      render(<App />);

      fireEvent.click(screen.getByText(/Singleplayer|Main Sendiri/i));
      const mode4pBtn = screen.getByRole('button', { name: /4 players|4 pemain/i });
      fireEvent.click(mode4pBtn);

      // Player 0 is dealer in singleplayer, so isPlayerTurn became true -> turn haptic [40, 60, 40]
      expect(vibrateSpy).toHaveBeenCalledWith([40, 60, 40]);

      // Click on player tile -> click haptic [20]
      const tileButtons = screen.getAllByRole('button').filter((b) => b.className.includes('mahjong-tile'));
      expect(tileButtons.length).toBeGreaterThan(0);
      fireEvent.click(tileButtons[0]);

      expect(vibrateSpy).toHaveBeenCalledWith([20]);
    });

    it('triggers claim haptic when claim overlay becomes visible', () => {
      localStorage.setItem('mahcok_nickname', 'ClaimPlayer');
      render(<App />);

      const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);

      const playingStateWithClaims: PublicTableState = {
        roomId: 'CLAIM123',
        mode: '4P',
        status: 'CLAIM_PHASE',
        dealerSeat: 1,
        currentTurnSeat: 1,
        tableWind: 'east',
        wallCount: 60,
        lastDiscard: t('tong', 2, 0),
        lastDiscardSeat: 1,
        isSpectator: false,
        mySeat: 0,
        myHand: [t('tong', 2, 1), t('tong', 2, 2)],
        claimOptions: {
          canPong: true,
          canKong: false,
          canChow: false,
          canHu: false,
          targetTile: t('tong', 2, 0),
        },
        claimSecondsLeft: 10,
        maxClaimSeconds: 15,
        opponents: [
          { seat: 1, nickname: 'Opp1', isBot: true, tileCount: 13, melds: [], discards: [t('tong', 2, 0)], winCount: 0, isConnected: true },
        ],
      };

      act(() => {
        socketHandlers['ROOM_STATE'](playingStateWithClaims);
      });

      // Claim overlay should have triggered claim haptic [80, 50, 80]
      expect(vibrateSpy).toHaveBeenCalledWith([80, 50, 80]);
    });
  });

  describe('Game Hints Toggle & SVG-Only Header Button', () => {
    it('renders neutral lobby hints toggle and SVG-only header hints toggle in active game without Beginner text', () => {
      localStorage.setItem('mahcok_nickname', 'HintTester');
      render(<App />);

      // Lobby toggle is visible and uses neutral copy (never "Beginner")
      const lobbyToggle = screen.getByTestId('lobby-hints-toggle');
      expect(lobbyToggle).toBeDefined();
      expect(lobbyToggle.getAttribute('aria-pressed')).toBe('true');
      expect(lobbyToggle.textContent).not.toMatch(/beginner/i);

      // Start singleplayer 4P game
      fireEvent.click(screen.getByText(/Singleplayer|Main Sendiri/i));
      fireEvent.click(screen.getByRole('button', { name: /4 players|4 pemain/i }));

      // Header SVG-only toggle button
      const headerToggle = screen.getByTestId('header-hints-toggle');
      expect(headerToggle).toBeDefined();
      expect(headerToggle.querySelector('svg')).not.toBeNull();
      expect(headerToggle.textContent?.trim()).toBe('');
      expect(headerToggle.getAttribute('aria-pressed')).toBe('true');
      expect(screen.getByRole('banner').textContent).not.toMatch(/beginner/i);

      // Clicking toggles aria-pressed cleanly
      fireEvent.click(headerToggle);
      expect(headerToggle.getAttribute('aria-pressed')).toBe('false');

      fireEvent.click(headerToggle);
      expect(headerToggle.getAttribute('aria-pressed')).toBe('true');
    });
  });

  describe('Secret 15-Tap Logo Cheat Code', () => {
    it('opens cheat confirmation modal on 15th tap of header logo, reveals opponent open hands in Singleplayer, and deactivates on next 15 taps', () => {
      localStorage.setItem('mahcok_nickname', 'CheatTester');
      render(<App />);

      // Start Singleplayer 4P
      fireEvent.click(screen.getByText(/Singleplayer|Main Sendiri/i));
      fireEvent.click(screen.getByRole('button', { name: /4 players|4 pemain/i }));

      // Before cheats: no open hands and no cheat class
      expect(screen.queryByTestId('open-hand-1')).toBeNull();
      expect(screen.queryByTestId('open-hand-2')).toBeNull();
      expect(screen.queryByTestId('open-hand-3')).toBeNull();
      expect(document.querySelector('.table-cheat-open-hands')).toBeNull();

      const headerLogo = screen.getByTestId('header-brand-logo');

      // 14 taps must NOT open the cheat modal
      for (let i = 0; i < 14; i++) {
        fireEvent.click(headerLogo);
      }
      expect(screen.queryByTestId('cheat-confirm-modal')).toBeNull();

      // 15th tap opens the cheat modal with "Activate cheats?"
      fireEvent.click(headerLogo);
      const modal = screen.getByTestId('cheat-confirm-modal');
      expect(modal).toBeDefined();
      expect(screen.getByText('Activate cheats?')).toBeDefined();

      // Clicking Yes activates cheats and reveals all 3 opponents' open hands
      fireEvent.click(screen.getByRole('button', { name: /^Yes$/i }));
      expect(screen.queryByTestId('cheat-confirm-modal')).toBeNull();

      expect(screen.getByTestId('open-hand-1')).toBeDefined();
      expect(screen.getByTestId('open-hand-2')).toBeDefined();
      expect(screen.getByTestId('open-hand-3')).toBeDefined();
      expect(document.querySelector('.opponent-open-grid-2row')).not.toBeNull();
      expect(document.querySelector('.opponent-open-tile-left')).not.toBeNull();
      expect(document.querySelector('.opponent-open-tile-right')).not.toBeNull();
      expect(document.querySelector('.mahjong-table.table-cheat-open-hands')).not.toBeNull();

      // Tap 15 times again -> offers "Deactivate cheats?"
      for (let i = 0; i < 15; i++) {
        fireEvent.click(headerLogo);
      }
      expect(screen.getByTestId('cheat-confirm-modal')).toBeDefined();
      expect(screen.getByText('Deactivate cheats?')).toBeDefined();

      // Clicking Yes hides opponent open hands again
      fireEvent.click(screen.getByRole('button', { name: /^Yes$/i }));
      expect(screen.queryByTestId('cheat-confirm-modal')).toBeNull();
      expect(screen.queryByTestId('open-hand-1')).toBeNull();
      expect(screen.queryByTestId('open-hand-2')).toBeNull();
      expect(screen.queryByTestId('open-hand-3')).toBeNull();
      expect(document.querySelector('.table-cheat-open-hands')).toBeNull();
    });

    it('resets logo tap counter after 3 seconds of inactivity', () => {
      vi.useFakeTimers();
      try {
        localStorage.setItem('mahcok_nickname', 'TimerTester');
        render(<App />);

        const lobbyLogo = screen.getByTestId('lobby-brand-logo');

        // Tap 10 times, then wait > 3 seconds
        for (let i = 0; i < 10; i++) {
          fireEvent.click(lobbyLogo);
        }
        expect(screen.queryByTestId('cheat-confirm-modal')).toBeNull();

        act(() => {
          vi.advanceTimersByTime(3100);
        });

        // Tap 14 more times -> must still NOT trigger because counter was reset
        for (let i = 0; i < 14; i++) {
          fireEvent.click(lobbyLogo);
        }
        expect(screen.queryByTestId('cheat-confirm-modal')).toBeNull();

        // 15th tap in the fresh window opens modal
        fireEvent.click(lobbyLogo);
        expect(screen.getByTestId('cheat-confirm-modal')).toBeDefined();
        expect(screen.getByText('Activate cheats?')).toBeDefined();

        // Clicking No closes without activating
        fireEvent.click(screen.getByRole('button', { name: /^No$/i }));
        expect(screen.queryByTestId('cheat-confirm-modal')).toBeNull();
      } finally {
        vi.useRealTimers();
      }
    });

    it('emits TOGGLE_CHEAT_VIEW in multiplayer when cheat is activated in Lobby and game starts', () => {
      localStorage.setItem('mahcok_nickname', 'MPCheatTester');
      render(<App />);

      const lobbyLogo = screen.getByTestId('lobby-brand-logo');
      for (let i = 0; i < 15; i++) {
        fireEvent.click(lobbyLogo);
      }
      fireEvent.click(screen.getByRole('button', { name: /^Yes$/i }));

      const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
      const mpState: PublicTableState = {
        roomId: 'CHEAT99',
        mode: '4P',
        status: 'PLAYING',
        dealerSeat: 0,
        currentTurnSeat: 0,
        tableWind: 'east',
        wallCount: 68,
        lastDiscard: null,
        lastDiscardSeat: null,
        isSpectator: false,
        mySeat: 0,
        myHand: [t('wan', 1, 0), t('wan', 2, 0)],
        opponents: [
          { seat: 1, nickname: 'Opp1', isBot: false, tileCount: 13, melds: [], discards: [], winCount: 0, isConnected: true },
          { seat: 2, nickname: 'Opp2', isBot: false, tileCount: 13, melds: [], discards: [], winCount: 0, isConnected: true },
          { seat: 3, nickname: 'Opp3', isBot: false, tileCount: 13, melds: [], discards: [], winCount: 0, isConnected: true },
        ],
      };

      act(() => {
        socketHandlers['ROOM_STATE'](mpState);
      });

      expect(mockSocket.emit).toHaveBeenCalledWith(
        'TOGGLE_CHEAT_VIEW',
        { roomId: 'CHEAT99', enabled: true },
        expect.any(Function)
      );
    });

    it('renders cheat-peek-badge on mobile viewport (390px) without inline open hands and opens 13-tile popover on opponent tap', () => {
      const originalInnerWidth = window.innerWidth;
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 390,
      });

      try {
        localStorage.setItem('mahcok_nickname', 'MobileCheatTester');
        render(<App />);

        // Start Singleplayer 4P
        fireEvent.click(screen.getByText(/Singleplayer|Main Sendiri/i));
        fireEvent.click(screen.getByRole('button', { name: /4 players|4 pemain/i }));

        // Activate cheat via 15 taps on header brand logo
        const headerLogo = screen.getByTestId('header-brand-logo');
        for (let i = 0; i < 15; i++) {
          fireEvent.click(headerLogo);
        }
        fireEvent.click(screen.getByRole('button', { name: /^Yes$/i }));

        // Mobile vertical uses tap-to-popup instead of cramped inline open hands
        expect(screen.queryByTestId('open-hand-1')).toBeNull();
        expect(screen.queryByTestId('open-hand-2')).toBeNull();
        expect(screen.queryByTestId('open-hand-3')).toBeNull();
        expect(document.querySelector('.table-cheat-open-hands')).toBeNull();

        expect(screen.getByTestId('cheat-peek-badge-1')).toBeDefined();
        expect(screen.getByTestId('cheat-peek-badge-2')).toBeDefined();
        expect(screen.getByTestId('cheat-peek-badge-3')).toBeDefined();

        // Tap opponent 1 (Bot Alpha) to open 13-tile popover
        fireEvent.click(screen.getByText('Bot Alpha'));

        const popover = screen.getByTestId('cheat-hand-popover');
        expect(popover).toBeDefined();
        expect(within(popover).getAllByRole('img')).toHaveLength(13);

        // Close popover
        fireEvent.click(within(popover).getByRole('button', { name: /close/i }));
        expect(screen.queryByTestId('cheat-hand-popover')).toBeNull();
      } finally {
        Object.defineProperty(window, 'innerWidth', {
          writable: true,
          configurable: true,
          value: originalInnerWidth,
        });
      }
    });

    it('re-syncs TOGGLE_CHEAT_VIEW after socket disconnect/reconnect and retries if initial ack fails', async () => {
      localStorage.setItem('mahcok_nickname', 'MPReconnectCheat');
      let cheatAckOk = false;
      mockSocket.emit.mockImplementation((event: string, _data: any, cb?: Function) => {
        if (event === 'TOGGLE_CHEAT_VIEW' && typeof cb === 'function') {
          cb({ ok: cheatAckOk, enabled: true });
        }
      });

      render(<App />);

      act(() => {
        socketHandlers['connect']?.();
      });

      const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
      const mpState: PublicTableState = {
        roomId: 'SYNC77',
        mode: '4P',
        status: 'PLAYING',
        dealerSeat: 0,
        currentTurnSeat: 0,
        tableWind: 'east',
        wallCount: 68,
        lastDiscard: null,
        lastDiscardSeat: null,
        isSpectator: false,
        mySeat: 0,
        myHand: [t('wan', 1, 0), t('wan', 2, 0)],
        opponents: [
          { seat: 1, nickname: 'Opp1', isBot: false, tileCount: 13, melds: [], discards: [], winCount: 0, isConnected: true },
        ],
      };

      act(() => {
        socketHandlers['ROOM_STATE'](mpState);
      });

      // Enable cheat while in room; first ack returns ok: false
      const headerLogo = screen.getByTestId('header-brand-logo');
      for (let i = 0; i < 15; i++) {
        fireEvent.click(headerLogo);
      }
      fireEvent.click(screen.getByRole('button', { name: /^Yes$/i }));

      await waitFor(() => {
        expect(mockSocket.emit).toHaveBeenCalledWith(
          'TOGGLE_CHEAT_VIEW',
          { roomId: 'SYNC77', enabled: true },
          expect.any(Function)
        );
      });

      const callsAfterFirst = mockSocket.emit.mock.calls.filter(
        ([ev]: any[]) => ev === 'TOGGLE_CHEAT_VIEW'
      ).length;
      expect(callsAfterFirst).toBe(1);

      // Now ack succeeds; subsequent ROOM_STATE without openHands must retry because first ack failed
      cheatAckOk = true;
      act(() => {
        socketHandlers['ROOM_STATE']({ ...mpState, wallCount: 67 });
      });

      await waitFor(() => {
        const cheatCalls = mockSocket.emit.mock.calls.filter(
          ([ev]: any[]) => ev === 'TOGGLE_CHEAT_VIEW'
        );
        expect(cheatCalls.length).toBe(2);
      });

      // Disconnect and reconnect -> cheat vision must automatically re-sync
      act(() => {
        socketHandlers['disconnect']?.();
      });
      act(() => {
        socketHandlers['connect']?.();
      });

      await waitFor(() => {
        const cheatCalls = mockSocket.emit.mock.calls.filter(
          ([ev]: any[]) => ev === 'TOGGLE_CHEAT_VIEW'
        );
        expect(cheatCalls.length).toBe(3);
      });
    });
  });

  describe('Lobby Pure Spectator Eye Button & Top-Right Room Activity Notices', () => {
    it('renders header-spectate-btn in Lobby, opens spectate-room-modal, and emits JOIN_ROOM with asSpectator: true', async () => {
      localStorage.setItem('mahcok_nickname', 'WatchTester');
      mockSocket.emit.mockImplementation((event: string, _data: any, cb?: Function) => {
        if (event === 'JOIN_ROOM' && typeof cb === 'function') {
          cb({ ok: true, roomId: 'ROOM9', isSpectator: true, isPureSpectator: true, queuePosition: 0 });
        }
      });

      render(<App />);

      const eyeBtn = screen.getByTestId('header-spectate-btn');
      expect(eyeBtn).toBeDefined();
      expect(eyeBtn.querySelector('svg')).not.toBeNull();

      fireEvent.click(eyeBtn);

      const modal = screen.getByTestId('spectate-room-modal');
      expect(modal).toBeDefined();
      expect(modal.getAttribute('role')).toBe('dialog');

      const input = screen.getByLabelText(/Room Code|Kode Room/i);
      fireEvent.change(input, { target: { value: 'room9' } });

      const watchBtn = screen.getByRole('button', { name: /Watch Room|Tonton Room/i });
      fireEvent.click(watchBtn);

      await waitFor(() => {
        expect(mockSocket.emit).toHaveBeenCalledWith(
          'JOIN_ROOM',
          { roomId: 'ROOM9', nickname: 'WatchTester', asSpectator: true, clientId: expect.any(String) },
          expect.any(Function)
        );
      });
      expect(screen.queryByTestId('spectate-room-modal')).toBeNull();
    });

    it('renders Watch-Only banner for pure spectator and displays ROOM_NOTICE pills in room-notices-stack', () => {
      localStorage.setItem('mahcok_nickname', 'PureSpecUser');
      render(<App />);

      const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);

      const pureSpectatorState: PublicTableState = {
        roomId: 'PURE1',
        mode: '4P',
        status: 'PLAYING',
        dealerSeat: 0,
        currentTurnSeat: 0,
        tableWind: 'east',
        wallCount: 64,
        lastDiscard: null,
        lastDiscardSeat: null,
        isSpectator: true,
        isPureSpectator: true,
        openHands: {
          0: [t('wan', 1, 0)],
          1: [t('tong', 2, 0)],
          2: [t('tiao', 3, 0)],
          3: [t('wind', 'east', 0)],
        },
        opponents: [
          { seat: 0, nickname: 'P0', isBot: false, tileCount: 1, melds: [], discards: [], winCount: 0, isConnected: true },
          { seat: 1, nickname: 'P1', isBot: true, tileCount: 1, melds: [], discards: [], winCount: 0, isConnected: true },
          { seat: 2, nickname: 'P2', isBot: true, tileCount: 1, melds: [], discards: [], winCount: 0, isConnected: true },
          { seat: 3, nickname: 'P3', isBot: true, tileCount: 1, melds: [], discards: [], winCount: 0, isConnected: true },
        ],
      };

      act(() => {
        socketHandlers['ROOM_STATE'](pureSpectatorState);
      });

      const banner = screen.getByTestId('spectator-banner');
      expect(banner.textContent).toMatch(/Spectating \(Watch Only\)|Menonton \(Khusus Tonton\)/i);
      expect(banner.textContent).not.toMatch(/Queue:|Antrean/i);

      // Emit ROOM_NOTICE events and verify room-notices-stack renders them
      act(() => {
        socketHandlers['ROOM_NOTICE']({
          id: 'notice-1',
          type: 'player_joined',
          nickname: 'Alice',
          timestamp: Date.now(),
        });
        socketHandlers['ROOM_NOTICE']({
          id: 'notice-2',
          type: 'spectator_joined',
          nickname: 'Bob',
          timestamp: Date.now(),
        });
      });

      const stack = screen.getByTestId('room-notices-stack');
      expect(stack).toBeDefined();
      expect(stack.textContent).toMatch(/Alice joined the room|Alice bergabung ke room/i);
      expect(stack.textContent).toMatch(/Bob is watching|Bob mulai menonton/i);
    });
  });

  describe('Turn Nudge Emote', () => {
    it('triggers turn-nudge-toast on turn-nudge-btn click in active Singleplayer match and disables button during cooldown', () => {
      vi.useFakeTimers();
      try {
        localStorage.setItem('mahcok_nickname', 'NudgePlayer');
        render(<App />);

        // Not visible in Lobby
        expect(screen.queryByTestId('turn-nudge-btn')).toBeNull();

        // Start Singleplayer 4P match
        fireEvent.click(screen.getByText(/Singleplayer|Main Sendiri/i));
        fireEvent.click(screen.getByRole('button', { name: /4 players|4 pemain/i }));

        const nudgeBtn = screen.getByTestId('turn-nudge-btn') as HTMLButtonElement;
        expect(nudgeBtn).toBeDefined();
        expect(nudgeBtn.querySelector('svg')).not.toBeNull();
        expect(nudgeBtn.disabled).toBe(false);

        // Click nudge button (seat 0 is dealer so it is player's turn)
        fireEvent.click(nudgeBtn);

        const toast = screen.getByTestId('turn-nudge-toast');
        expect(toast).toBeDefined();
        expect(toast.getAttribute('role')).toBe('status');
        expect(toast.textContent).toMatch(/Your turn to play!|Giliranmu jalan!|NudgePlayer/i);

        // Button temporarily disabled during 2500ms cooldown
        expect(nudgeBtn.disabled).toBe(true);

        // Re-enabled after 2500ms cooldown
        act(() => {
          vi.advanceTimersByTime(2600);
        });
        expect(nudgeBtn.disabled).toBe(false);

        // Toast auto-clears after 3000ms
        act(() => {
          vi.advanceTimersByTime(500);
        });
        expect(screen.queryByTestId('turn-nudge-toast')).toBeNull();
      } finally {
        vi.useRealTimers();
      }
    });

    it('highlights nudged opponent and displays target player name on multiplayer TURN_NUDGE', () => {
      localStorage.setItem('mahcok_nickname', 'Alice');
      render(<App />);

      const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
      const mpState: PublicTableState = {
        roomId: 'NUDGEMP',
        mode: '4P',
        status: 'PLAYING',
        dealerSeat: 0,
        currentTurnSeat: 1,
        tableWind: 'east',
        wallCount: 68,
        lastDiscard: null,
        lastDiscardSeat: null,
        isSpectator: false,
        mySeat: 0,
        myHand: [t('wan', 1, 0), t('wan', 2, 0)],
        opponents: [
          { seat: 1, nickname: 'Bob', isBot: false, tileCount: 13, melds: [], discards: [], winCount: 0, isConnected: true },
          { seat: 2, nickname: 'Carol', isBot: true, tileCount: 13, melds: [], discards: [], winCount: 0, isConnected: true },
          { seat: 3, nickname: 'Dave', isBot: true, tileCount: 13, melds: [], discards: [], winCount: 0, isConnected: true },
        ],
      };

      act(() => {
        socketHandlers['ROOM_STATE'](mpState);
      });

      act(() => {
        socketHandlers['TURN_NUDGE']({
          id: 'mp-nudge-1',
          fromNickname: 'Alice',
          targetSeat: 1,
          targetNickname: 'Bob',
          timestamp: Date.now(),
        });
      });

      const toast = screen.getByTestId('turn-nudge-toast');
      expect(toast.textContent).toMatch(/Alice: It's Bob's turn!|Alice: Giliran Bob jalan!/i);

      const bobRegion = screen.getByRole('region', { name: 'Opponent Bob' });
      expect(bobRegion.getAttribute('data-nudged')).toBe('true');

      const carolRegion = screen.getByRole('region', { name: 'Opponent Carol' });
      expect(carolRegion.getAttribute('data-nudged')).toBeNull();
    });
  });

  describe('Header Audio Popover, BGM Volume & Your-Turn Chime', () => {
    it('opens audio-control-popover from header-audio-btn in Lobby and In-Game with 30% default music slider and SFX toggle', () => {
      localStorage.setItem('mahcok_nickname', 'AudioTester');
      render(<App />);

      // 1. In Lobby
      const audioBtn = screen.getByTestId('header-audio-btn');
      expect(audioBtn.getAttribute('aria-expanded')).toBe('false');
      expect(screen.queryByTestId('audio-control-popover')).toBeNull();

      fireEvent.click(audioBtn);
      expect(audioBtn.getAttribute('aria-expanded')).toBe('true');

      const popover = screen.getByTestId('audio-control-popover');
      expect(popover).toBeDefined();

      const slider = screen.getByTestId('music-volume-slider') as HTMLInputElement;
      expect(slider.value).toBe('30');
      expect(audioUtils.getMusicVolume()).toBe(0.3);

      // Change music slider to 60%
      fireEvent.change(slider, { target: { value: '60' } });
      expect(slider.value).toBe('60');
      expect(audioUtils.getMusicVolume()).toBe(0.6);

      // Toggle SFX mute
      const sfxToggle = screen.getByTestId('sfx-mute-toggle');
      expect(sfxToggle.getAttribute('aria-pressed')).toBe('true');
      fireEvent.click(sfxToggle);
      expect(sfxToggle.getAttribute('aria-pressed')).toBe('false');
      expect(audioUtils.isMuted()).toBe(true);

      // Close via Escape
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.queryByTestId('audio-control-popover')).toBeNull();

      // 2. Start Singleplayer 4P game and verify popover works identically in-game
      fireEvent.click(screen.getByText(/Singleplayer|Main Sendiri/i));
      fireEvent.click(screen.getByRole('button', { name: /4 players|4 pemain/i }));

      const inGameAudioBtn = screen.getByTestId('header-audio-btn');
      fireEvent.click(inGameAudioBtn);
      expect(screen.getByTestId('audio-control-popover')).toBeDefined();
      const inGameSlider = screen.getByTestId('music-volume-slider') as HTMLInputElement;
      expect(inGameSlider.value).toBe('60');

      // Toggle music mute button
      const musicMuteToggle = screen.getByTestId('music-mute-toggle');
      fireEvent.click(musicMuteToggle);
      expect(audioUtils.isMusicMuted()).toBe(true);
      expect(inGameSlider.value).toBe('0');
    });

    it('invokes playYourTurn when entering player turn and when receiving a nudge targeting mySeat', () => {
      const turnSpy = vi.spyOn(audioUtils, 'playYourTurn');
      localStorage.setItem('mahcok_nickname', 'TurnChimePlayer');
      render(<App />);

      // Start Singleplayer 4P -> player is dealer seat 0 so isPlayerTurn becomes true
      fireEvent.click(screen.getByText(/Singleplayer|Main Sendiri/i));
      fireEvent.click(screen.getByRole('button', { name: /4 players|4 pemain/i }));

      expect(turnSpy).toHaveBeenCalledTimes(1);

      // Nudge targeting player's own seat also calls playYourTurn
      fireEvent.click(screen.getByTestId('turn-nudge-btn'));
      expect(turnSpy).toHaveBeenCalledTimes(2);

      turnSpy.mockRestore();
    });

    it('attempts BGM autoplay immediately on mount and retries on pointerdown only when blocked', async () => {
      const bgmSpy = vi
        .spyOn(audioUtils, 'startBackgroundMusicIfAllowed')
        .mockResolvedValueOnce(false)
        .mockResolvedValueOnce(true);

      try {
        localStorage.setItem('mahcok_nickname', 'AutoplayBlockedUser');
        render(<App />);

        expect(bgmSpy).toHaveBeenCalledTimes(1);

        await act(async () => {
          await Promise.resolve();
        });

        fireEvent.pointerDown(window);
        expect(bgmSpy).toHaveBeenCalledTimes(2);

        // Fallback listeners should be detached after first unlock attempt
        fireEvent.pointerDown(window);
        fireEvent.keyDown(window, { key: 'Enter' });
        expect(bgmSpy).toHaveBeenCalledTimes(2);
      } finally {
        bgmSpy.mockRestore();
      }
    });

    it('does not redundantly re-invoke BGM autoplay on pointerdown when immediate mount autoplay succeeds', async () => {
      const bgmSpy = vi
        .spyOn(audioUtils, 'startBackgroundMusicIfAllowed')
        .mockResolvedValue(true);

      try {
        localStorage.setItem('mahcok_nickname', 'AutoplayAllowedUser');
        render(<App />);

        expect(bgmSpy).toHaveBeenCalledTimes(1);

        await act(async () => {
          await Promise.resolve();
        });

        fireEvent.pointerDown(window);
        fireEvent.touchStart(window);
        fireEvent.keyDown(window, { key: ' ' });
        expect(bgmSpy).toHaveBeenCalledTimes(1);
      } finally {
        bgmSpy.mockRestore();
      }
    });
  });

  describe('/admin Route, Login UI & Eye Watch (Opsi A)', () => {
    it('renders AdminDashboard login at /admin without NicknameModal, watches a room as pure spectator, and returns directly to authenticated /admin on Leave', async () => {
      window.history.pushState({}, '', '/admin');

      const adminRooms = [
        {
          roomId: 'ROOM1',
          mode: '4P' as const,
          status: 'PLAYING' as const,
          createdAt: Date.now() - 65_000,
          capacity: 4,
          onlineHumanCount: 2,
          seatedCount: 4,
          players: [
            { seat: 0, nickname: 'Alice', isBot: false, isConnected: true, isHost: true },
            { seat: 1, nickname: 'Bob', isBot: false, isConnected: true, isHost: false },
            { seat: 2, nickname: 'Bot Alpha', isBot: true, isConnected: true, isHost: false },
            { seat: 3, nickname: 'Bot Beta', isBot: true, isConnected: true, isHost: false },
          ],
          spectatorCount: 1,
          spectators: [{ nickname: 'Watcher', isPureSpectator: true, isConnected: true }],
        },
      ];

      const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
      const spectatedState: PublicTableState = {
        roomId: 'ROOM1',
        mode: '4P',
        status: 'PLAYING',
        dealerSeat: 0,
        currentTurnSeat: 0,
        tableWind: 'east',
        wallCount: 64,
        lastDiscard: null,
        lastDiscardSeat: null,
        isSpectator: true,
        isPureSpectator: true,
        openHands: {
          0: [t('wan', 1, 0)],
          1: [t('tong', 2, 0)],
          2: [t('tiao', 3, 0)],
          3: [t('wind', 'east', 0)],
        },
        opponents: [
          { seat: 0, nickname: 'Alice', isBot: false, tileCount: 1, melds: [], discards: [], winCount: 0, isConnected: true },
          { seat: 1, nickname: 'Bob', isBot: false, tileCount: 1, melds: [], discards: [], winCount: 0, isConnected: true },
          { seat: 2, nickname: 'Bot Alpha', isBot: true, tileCount: 1, melds: [], discards: [], winCount: 0, isConnected: true },
          { seat: 3, nickname: 'Bot Beta', isBot: true, tileCount: 1, melds: [], discards: [], winCount: 0, isConnected: true },
        ],
      };

      mockSocket.emit.mockImplementation((event: string, data: any, cb?: Function) => {
        if (event === 'ADMIN_LOGIN' && typeof cb === 'function') {
          if (data?.username === 'admin' && data?.password === 'admin') {
            cb({ ok: true, rooms: adminRooms });
          } else {
            cb({ ok: false, error: 'Invalid username or password' });
          }
        } else if (event === 'ADMIN_GET_ROOMS' && typeof cb === 'function') {
          cb({ ok: true, rooms: adminRooms });
        } else if (event === 'JOIN_ROOM' && typeof cb === 'function') {
          cb({ ok: true, roomId: data.roomId, isSpectator: true, isPureSpectator: true, queuePosition: 0 });
          socketHandlers['ROOM_STATE']?.(spectatedState);
        } else if (event === 'LEAVE_ROOM' && typeof cb === 'function') {
          cb({ ok: true });
        }
      });

      render(<App />);

      // NicknameModal must NOT block /admin
      expect(screen.queryByRole('heading', { name: /enter nickname|masukkan nama panggilan/i })).toBeNull();
      expect(screen.getByTestId('admin-username-input')).toBeDefined();
      expect(screen.getByTestId('admin-password-input')).toBeDefined();

      // Login as admin/admin
      fireEvent.change(screen.getByTestId('admin-username-input'), { target: { value: 'admin' } });
      fireEvent.change(screen.getByTestId('admin-password-input'), { target: { value: 'admin' } });
      fireEvent.click(screen.getByTestId('admin-login-btn'));

      // Live dashboard table renders ROOM1
      const watchBtn = await screen.findByTestId('admin-watch-ROOM1');
      expect(screen.getByText('ROOM1')).toBeDefined();
      expect(screen.getByText('2/4')).toBeDefined();

      // Click Eye Watch -> calls spectateRoom('ROOM1', ...) and enters Pure Spectator view
      fireEvent.click(watchBtn);

      await waitFor(() => {
        expect(mockSocket.emit).toHaveBeenCalledWith(
          'JOIN_ROOM',
          { roomId: 'ROOM1', nickname: 'Admin', asSpectator: true, clientId: expect.any(String) },
          expect.any(Function)
        );
      });

      const banner = await screen.findByTestId('spectator-banner');
      expect(banner.textContent).toMatch(/Spectating \(Watch Only\)|Menonton \(Khusus Tonton\)/i);
      // NicknameModal still must NOT block spectated view when coming from /admin
      expect(screen.queryByRole('heading', { name: /enter nickname|masukkan nama panggilan/i })).toBeNull();

      // Click Leave / Back to Admin -> returns directly to authenticated /admin dashboard (Opsi A)
      const leaveBtn = screen.getByRole('button', { name: /Back to Admin|Kembali ke Admin|Leave Table|Keluar Meja/i });
      fireEvent.click(leaveBtn);

      expect(mockSocket.emit).toHaveBeenCalledWith('LEAVE_ROOM', { roomId: 'ROOM1' }, expect.any(Function));
      expect(await screen.findByTestId('admin-table-viewport')).toBeDefined();
      expect(screen.getByTestId('admin-watch-ROOM1')).toBeDefined();
      expect(window.location.pathname).toBe('/admin');
    });
  });
});
