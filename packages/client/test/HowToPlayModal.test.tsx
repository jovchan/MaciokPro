// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { HowToPlayModal } from '../src/components/HowToPlayModal';
import { LobbyView } from '../src/components/LobbyView';

function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: width,
  });
}

describe('HowToPlayModal Component', () => {
  beforeEach(() => {
    setViewportWidth(1024);
  });

  it('returns null when isOpen is false', () => {
    const { container } = render(
      <HowToPlayModal isOpen={false} onClose={() => {}} />
    );
    expect(container.innerHTML).toBe('');
  });

  it('renders all 3 sections simultaneously on desktop (> 640px) with no mobile 1 / 3 pager', () => {
    setViewportWidth(1024);
    const onClose = vi.fn();
    render(<HowToPlayModal isOpen={true} onClose={onClose} />);

    const dialog = screen.getByRole('dialog', { name: /how to play maciokpro/i });
    expect(dialog).toBeDefined();

    // All 3 section headings visible at once
    expect(screen.getByText(/1\. Tile Reference/i)).toBeDefined();
    expect(screen.getByText(/2\. How to Win: 4 Sets \+ 1 Pair/i)).toBeDefined();
    expect(screen.getByText(/3\. Gameplay & Actions/i)).toBeDefined();

    // No mobile 1 / 3 pager
    expect(screen.queryByTestId('how-to-step-counter')).toBeNull();
    expect(screen.queryByRole('button', { name: /^next$/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /^previous$/i })).toBeNull();

    // Zero Flowers or Seasons
    expect(dialog.textContent).not.toMatch(/flower|season|bunga|musim/i);

    // Visual tile examples rendered
    expect(dialog.querySelectorAll('.mahjong-tile').length).toBeGreaterThanOrEqual(34);

    // Got It closes modal
    fireEvent.click(screen.getByRole('button', { name: /got it/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders 3-page wizard on mobile (<= 640px) with Next, Previous, and Got It navigation', () => {
    setViewportWidth(390);
    const onClose = vi.fn();
    render(<HowToPlayModal isOpen={true} onClose={onClose} />);

    // Page 1: Tile Reference only
    expect(screen.getByTestId('how-to-step-counter').textContent).toBe('1 / 3');
    expect(screen.getByText(/1\. Tile Reference/i)).toBeDefined();
    expect(screen.queryByText(/2\. How to Win/i)).toBeNull();
    expect(screen.queryByText(/3\. Gameplay & Actions/i)).toBeNull();

    const prevBtn = screen.getByRole('button', { name: /previous/i }) as HTMLButtonElement;
    expect(prevBtn.disabled).toBe(true);

    // Advance to Page 2: Goal / Sets
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    expect(screen.getByTestId('how-to-step-counter').textContent).toBe('2 / 3');
    expect(screen.queryByText(/1\. Tile Reference/i)).toBeNull();
    expect(screen.getByText(/2\. How to Win: 4 Sets \+ 1 Pair/i)).toBeDefined();
    expect(screen.queryByText(/3\. Gameplay & Actions/i)).toBeNull();

    // Advance to Page 3: Controls & Actions
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    expect(screen.getByTestId('how-to-step-counter').textContent).toBe('3 / 3');
    expect(screen.queryByText(/2\. How to Win/i)).toBeNull();
    expect(screen.getByText(/3\. Gameplay & Actions/i)).toBeDefined();

    // Go back to Page 2 via Previous
    fireEvent.click(screen.getByRole('button', { name: /previous/i }));
    expect(screen.getByTestId('how-to-step-counter').textContent).toBe('2 / 3');
    expect(screen.getByText(/2\. How to Win: 4 Sets \+ 1 Pair/i)).toBeDefined();

    // Jump directly to Page 3 via step indicator dot and close via Got It
    fireEvent.click(screen.getByRole('button', { name: /page 3/i }));
    expect(screen.getByTestId('how-to-step-counter').textContent).toBe('3 / 3');
    fireEvent.click(screen.getByRole('button', { name: /got it/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('adapts layout dynamically on window resize between desktop and mobile', () => {
    setViewportWidth(1024);
    render(<HowToPlayModal isOpen={true} onClose={() => {}} />);

    expect(screen.queryByTestId('how-to-step-counter')).toBeNull();

    act(() => {
      setViewportWidth(390);
      window.dispatchEvent(new Event('resize'));
    });

    expect(screen.getByTestId('how-to-step-counter').textContent).toBe('1 / 3');
  });

  it('translates cleanly when language="id"', () => {
    setViewportWidth(390);
    render(<HowToPlayModal isOpen={true} onClose={() => {}} language="id" />);

    expect(screen.getByRole('dialog', { name: /cara bermain maciokpro/i })).toBeDefined();
    expect(screen.getByText(/1\. Mengenal Batu/i)).toBeDefined();
    expect(screen.getByRole('button', { name: /sebelumnya/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /berikutnya/i })).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /berikutnya/i }));
    expect(screen.getByText(/2\. Cara Menang: 4 Set \+ 1 Pasang/i)).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /berikutnya/i }));
    expect(screen.getByText(/3\. Alur Permainan & Aksi/i)).toBeDefined();
    expect(screen.getByRole('button', { name: /mengerti/i })).toBeDefined();
  });

  it('triggers onOpenHowToPlay from LobbyView tile-logo How to button', () => {
    const onOpenHowToPlay = vi.fn();
    render(
      <LobbyView
        nickname="Jovia"
        onChangeNickname={() => {}}
        onStartSingleplayer={() => {}}
        onCreateRoom={() => {}}
        onJoinRoom={() => {}}
        onOpenHowToPlay={onOpenHowToPlay}
      />
    );

    const howToBtn = screen.getByTestId('lobby-how-to-btn');
    expect(howToBtn.textContent).toContain('How to');
    expect(howToBtn.querySelector('svg')).not.toBeNull();
    fireEvent.click(howToBtn);
    expect(onOpenHowToPlay).toHaveBeenCalledTimes(1);
  });
});
