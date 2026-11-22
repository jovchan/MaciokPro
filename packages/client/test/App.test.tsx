// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import React from 'react';
import App from '../src/App';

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
});
