// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import App from '../src/App';

describe('App Integration', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('opens Nickname modal if first time, then transitions to Lobby', () => {
    render(<App />);
    expect(screen.getByText(/Masukkan Nama Panggilan/i)).toBeDefined();

    const input = screen.getByPlaceholderText(/Nama kamu/i);
    fireEvent.change(input, { target: { value: 'TestPlayer' } });
    fireEvent.click(screen.getByRole('button', { name: /Simpan/i }));

    expect(screen.getByText(/Main Sendiri/i)).toBeDefined();
    expect(screen.getByText(/Buat Room/i)).toBeDefined();
  });

  it('starts singleplayer game and renders game table components', () => {
    localStorage.setItem('mahcok_nickname', 'BudiPro');
    render(<App />);

    // In Lobby
    expect(screen.getByText(/Main Sendiri/i)).toBeDefined();
    fireEvent.click(screen.getByText(/Main Sendiri/i));

    // Mode selection modal
    expect(screen.getByText(/Pilih Mode Main Sendiri/i)).toBeDefined();
    const mode4pBtn = screen.getByRole('button', { name: /4 Pemain \(4P\)/i });
    fireEvent.click(mode4pBtn);

    // Now on game table
    expect(screen.getByText(/Keluar Meja/i)).toBeDefined();
    expect(screen.getByText(/Dinding:/i)).toBeDefined();
    // Opponents should be rendered
    expect(screen.getByText('Bot Alpha')).toBeDefined();

    // Leave game returns to lobby
    fireEvent.click(screen.getByRole('button', { name: /Keluar Meja/i }));
    expect(screen.getByText(/Main Sendiri/i)).toBeDefined();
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

    const changeNameBtns = screen.getAllByRole('button', { name: /Ganti Nama/i });
    fireEvent.click(changeNameBtns[0]);

    expect(screen.getByRole('dialog', { name: /Atur Nama Panggilan/i })).toBeDefined();
  });

  it('starts 3P singleplayer game and allows tile selection and discard', () => {
    localStorage.setItem('mahcok_nickname', 'BudiPro');
    render(<App />);

    fireEvent.click(screen.getByText(/Main Sendiri/i));
    const mode3pBtn = screen.getByRole('button', { name: /3 Pemain \(3P\)/i });
    fireEvent.click(mode3pBtn);

    // On table in 3P mode
    expect(screen.getByText(/Keluar Meja/i)).toBeDefined();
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
    const discardBtn = screen.getByRole('button', { name: /Buang:/i });
    expect(discardBtn).toBeDefined();
    fireEvent.click(discardBtn);
  });
});
