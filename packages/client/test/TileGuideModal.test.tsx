// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import { TileGuideModal } from '../src/components/TileGuideModal';
import App from '../src/App';

vi.mock('socket.io-client', () => ({
  io: vi.fn(() => ({
    id: 'mock-socket-tile-guide',
    connected: false,
    on: vi.fn(),
    off: vi.fn(),
    emit: vi.fn(),
    disconnect: vi.fn(),
    connect: vi.fn(),
  })),
}));

describe('TileGuideModal Component', () => {
  it('returns null when isOpen is false', () => {
    const { container } = render(
      <TileGuideModal isOpen={false} onClose={() => {}} />
    );
    expect(container.innerHTML).toBe('');
  });

  it('renders all 5 authentic suits (34 unique tiles), Wan 1-9 labels, 3P note, and winning formula with zero Flowers or Seasons', () => {
    render(<TileGuideModal isOpen={true} onClose={() => {}} />);

    const dialog = screen.getByRole('dialog', { name: /tile reference/i });
    expect(dialog).toBeDefined();

    // 5 suit headings
    expect(screen.getByText(/Tong \(Dots 1–9\)/i)).toBeDefined();
    expect(screen.getByText(/Tiao \(Bamboo 1–9\)/i)).toBeDefined();
    expect(screen.getByText(/Wan \(Characters 1–9\)/i)).toBeDefined();
    expect(screen.getByText(/Winds/i)).toBeDefined();
    expect(screen.getByText(/Dragons/i)).toBeDefined();

    // Exactly 34 unique suit tiles rendered via real TileView components
    const suitsContainer = screen.getByTestId('tile-guide-suits');
    const suitTiles = suitsContainer.querySelectorAll('.mahjong-tile');
    expect(suitTiles.length).toBe(34);

    // Explicit numeric 1-9 labels for Wan tiles so beginners can read Chinese numerals
    for (let n = 1; n <= 9; n++) {
      expect(screen.getByTestId(`wan-num-label-${n}`).textContent).toBe(String(n));
    }

    // Wind & Dragon labels
    expect(within(suitsContainer).getByText('East')).toBeDefined();
    expect(within(suitsContainer).getByText('South')).toBeDefined();
    expect(within(suitsContainer).getByText('West')).toBeDefined();
    expect(within(suitsContainer).getByText('North')).toBeDefined();
    expect(within(suitsContainer).getByText('Red')).toBeDefined();
    expect(within(suitsContainer).getByText('Green')).toBeDefined();
    expect(within(suitsContainer).getByText('White')).toBeDefined();

    // Zero Flowers or Seasons anywhere
    expect(dialog.textContent).not.toMatch(/flower|season|bunga|musim/i);

    // 3P Wan 1–9 excluded & Chow disabled callout
    const mode3pNote = screen.getByTestId('tile-guide-3p-note');
    expect(mode3pNote.textContent).toMatch(/3P Mode Note/i);
    expect(mode3pNote.textContent).toMatch(/Wan 1–9/i);
    expect(mode3pNote.textContent).toMatch(/100 tiles/i);
    expect(mode3pNote.textContent).toMatch(/Chow is disabled/i);
    expect(mode3pNote.getAttribute('data-highlighted')).toBe('false');

    // Winning formula box
    expect(screen.getByText(/Winning Formula/i)).toBeDefined();
    expect(screen.getByText(/4 Sets.*1 Pair = HU/i)).toBeDefined();
  });

  it('prominently highlights the 3P callout and dims all Wan 1-9 tiles when mode is 3P', () => {
    render(<TileGuideModal isOpen={true} onClose={() => {}} mode="3P" />);

    const mode3pNote = screen.getByTestId('tile-guide-3p-note');
    expect(mode3pNote.getAttribute('data-highlighted')).toBe('true');

    // All Wan 1-9 tiles should be dimmed in 3P mode (entire Wan suit excluded)
    for (let n = 1; n <= 9; n++) {
      const label = screen.getByTestId(`wan-num-label-${n}`);
      expect(label.parentElement?.style.opacity).toBe('0.45');
    }
  });

  it('translates cleanly into Indonesian when language="id"', () => {
    render(<TileGuideModal isOpen={true} onClose={() => {}} language="id" />);

    const dialog = screen.getByRole('dialog', { name: /panduan batu/i });
    expect(dialog).toBeDefined();
    expect(screen.getByText(/Tong \(Bulatan 1–9\)/i)).toBeDefined();
    expect(screen.getByText(/Tiao \(Bambu 1–9\)/i)).toBeDefined();
    expect(screen.getByText(/Wan \(Huruf 1–9\)/i)).toBeDefined();
    expect(screen.getByText(/Catatan Mode 3P/i)).toBeDefined();
    expect(screen.getByText(/Rumus Menang/i)).toBeDefined();
    expect(screen.getByText(/4 Set.*1 Pasang = HU/i)).toBeDefined();

    const suitsContainer = screen.getByTestId('tile-guide-suits');
    expect(within(suitsContainer).getByText('Timur')).toBeDefined();
    expect(within(suitsContainer).getByText('Merah')).toBeDefined();
    expect(dialog.textContent).not.toMatch(/flower|season|bunga|musim/i);
  });

  it('calls onClose when Close button is clicked', () => {
    const onClose = vi.fn();
    render(<TileGuideModal isOpen={true} onClose={onClose} />);

    const closeBtn = screen.getByRole('button', { name: /^close$/i });
    fireEvent.click(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('opens TileGuideModal from in-game header button without leaving the match', () => {
    localStorage.clear();
    localStorage.setItem('mahcok_nickname', 'GuideTester');
    render(<App />);

    // Header tile guide button is hidden in lobby
    expect(screen.queryByTestId('header-tile-guide-btn')).toBeNull();

    // Open HowToPlayModal from Lobby button and close it
    fireEvent.click(screen.getByTestId('lobby-how-to-btn'));
    expect(screen.getByRole('dialog', { name: /how to play maciokpro/i })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /got it/i }));
    expect(screen.queryByRole('dialog', { name: /how to play maciokpro/i })).toBeNull();

    // Start 3P singleplayer game
    fireEvent.click(screen.getByText(/Singleplayer/i));
    fireEvent.click(screen.getByRole('button', { name: /3 players/i }));

    // In-game header Tile Guide SVG button appears and opens TileGuideModal with 3P highlight
    const tileGuideBtn = screen.getByTestId('header-tile-guide-btn');
    expect(tileGuideBtn.querySelector('svg')).not.toBeNull();
    fireEvent.click(tileGuideBtn);

    const dialog = screen.getByRole('dialog', { name: /tile reference/i });
    expect(dialog).toBeDefined();
    expect(screen.getByTestId('tile-guide-3p-note').getAttribute('data-highlighted')).toBe('true');

    // Closing TileGuideModal keeps the player in the active game
    fireEvent.click(screen.getByRole('button', { name: /^close$/i }));
    expect(screen.queryByRole('dialog', { name: /tile reference/i })).toBeNull();
    expect(screen.getByText(/Leave Table/i)).toBeDefined();
  });
});
