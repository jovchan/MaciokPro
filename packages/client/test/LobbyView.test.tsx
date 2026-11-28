// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { LobbyView } from '../src/components/LobbyView';

describe('LobbyView Component', () => {
  it('renders nickname and action buttons in main lobby state', () => {
    const onChangeNickname = vi.fn();
    const onStartSingleplayer = vi.fn();

    render(
      <LobbyView
        nickname="Jovia"
        onChangeNickname={onChangeNickname}
        onStartSingleplayer={onStartSingleplayer}
        onCreateRoom={() => {}}
        onJoinRoom={() => {}}
      />
    );

    expect(screen.getByText('Jovia')).toBeDefined();
    expect(screen.getByRole('button', { name: /change name|ganti nama/i })).toBeDefined();

    // Trigger Singleplayer modal / options
    const singleplayerBtn = screen.getByRole('button', { name: /singleplayer|main sendiri/i });
    fireEvent.click(singleplayerBtn);

    // Should offer 3P and 4P mode
    const mode4pBtn = screen.getByRole('button', { name: /4 players|4 pemain|4p/i });
    fireEvent.click(mode4pBtn);
    expect(onStartSingleplayer).toHaveBeenCalledWith('4P');
  });

  it('creates room with default tempo (casual)', () => {
    const onCreateRoom = vi.fn();
    render(
      <LobbyView
        nickname="Jovia"
        onChangeNickname={() => {}}
        onStartSingleplayer={() => {}}
        onCreateRoom={onCreateRoom}
        onJoinRoom={() => {}}
      />
    );

    const createRoomBtn = screen.getByRole('button', { name: /create room|buat room/i });
    fireEvent.click(createRoomBtn);

    const mode4pBtn = screen.getByRole('button', { name: /4 players|4 pemain|4p/i });
    fireEvent.click(mode4pBtn);

    expect(onCreateRoom).toHaveBeenCalledWith('4P', 'casual');
  });

  it('allows selecting Cepat (fast) tempo when creating room', () => {
    const onCreateRoom = vi.fn();
    render(
      <LobbyView
        nickname="Jovia"
        onChangeNickname={() => {}}
        onStartSingleplayer={() => {}}
        onCreateRoom={onCreateRoom}
        onJoinRoom={() => {}}
      />
    );

    const createRoomBtn = screen.getByRole('button', { name: /create room|buat room/i });
    fireEvent.click(createRoomBtn);

    const fastTempoBtn = screen.getByRole('button', { name: /^(fast|cepat)/i });
    fireEvent.click(fastTempoBtn);

    const mode3pBtn = screen.getByRole('button', { name: /3 players|3 pemain|3p/i });
    fireEvent.click(mode3pBtn);

    expect(onCreateRoom).toHaveBeenCalledWith('3P', 'fast');
  });

  it('allows joining room with entered room code', () => {
    const onJoinRoom = vi.fn();
    render(
      <LobbyView
        nickname="Jovia"
        onChangeNickname={() => {}}
        onStartSingleplayer={() => {}}
        onCreateRoom={() => {}}
        onJoinRoom={onJoinRoom}
      />
    );

    const input = screen.getByPlaceholderText(/room code|kode room/i) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'ABCD12' } });

    const joinBtn = screen.getByRole('button', { name: /join room|gabung room/i });
    fireEvent.click(joinBtn);

    expect(onJoinRoom).toHaveBeenCalledWith('ABCD12');
  });

  it('renders waiting room with seat list and bot fill button for host', () => {
    const onAddBot = vi.fn();
    const onStartGame = vi.fn();

    render(
      <LobbyView
        nickname="Jovia"
        onChangeNickname={() => {}}
        onStartSingleplayer={() => {}}
        onCreateRoom={() => {}}
        onJoinRoom={() => {}}
        waitingRoomState={{
          roomId: 'ROOM99',
          mode: '4P',
          players: [
            { seat: 0, nickname: 'Jovia', isBot: false, isHost: true },
            { seat: 1, nickname: 'Kawan1', isBot: false },
          ],
          isHost: true,
          canStart: false,
        }}
        onAddBot={onAddBot}
        onStartGame={onStartGame}
      />
    );

    expect(screen.getByText(/ROOM99/)).toBeDefined();
    expect(screen.getByText('Kawan1')).toBeDefined();

    const addBotBtn = screen.getByRole('button', { name: /add ai bot|tambah bot|bot ai/i });
    fireEvent.click(addBotBtn);
    expect(onAddBot).toHaveBeenCalled();

    // Start Game button should be disabled when canStart is false or seats not full
    const startBtn = screen.getByRole('button', { name: /start game|mulai game/i }) as HTMLButtonElement;
    expect(startBtn.disabled).toBe(true);
    expect(startBtn.className).toContain('cursor-not-allowed');
    fireEvent.click(startBtn);
    expect(onStartGame).not.toHaveBeenCalled();
  });

  it('enables Start Game button when all seats are full and canStart is true', () => {
    const onStartGame = vi.fn();

    render(
      <LobbyView
        nickname="Jovia"
        onChangeNickname={() => {}}
        onStartSingleplayer={() => {}}
        onCreateRoom={() => {}}
        onJoinRoom={() => {}}
        waitingRoomState={{
          roomId: 'ROOM4P',
          mode: '4P',
          players: [
            { seat: 0, nickname: 'Jovia', isBot: false, isHost: true },
            { seat: 1, nickname: 'Bot 1', isBot: true },
            { seat: 2, nickname: 'Bot 2', isBot: true },
            { seat: 3, nickname: 'Bot 3', isBot: true },
          ],
          isHost: true,
          canStart: true,
        }}
        onStartGame={onStartGame}
      />
    );

    const startBtn = screen.getByRole('button', { name: /start game|mulai game/i }) as HTMLButtonElement;
    expect(startBtn.disabled).toBe(false);
    expect(startBtn.className).not.toContain('cursor-not-allowed');

    fireEvent.click(startBtn);
    expect(onStartGame).toHaveBeenCalledTimes(1);
  });
});
