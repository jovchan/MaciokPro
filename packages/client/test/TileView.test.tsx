// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { TileView } from '../src/components/TileView';
import { createTile } from '@mahcok/shared';

describe('TileView Component', () => {
  it('renders tile with appropriate accessible labels and suit icons', () => {
    const tile = createTile('tong', 3, 0);
    render(<TileView tile={tile} isSelected={false} onClick={() => {}} />);
    expect(screen.getByRole('button', { name: /dots 3|tong 3/i })).toBeDefined();
  });

  it('renders face-down tile properly', () => {
    render(<TileView faceDown={true} />);
    expect(screen.getByLabelText(/tutup|face-down/i)).toBeDefined();
  });

  it('reflects selected state visually with lifted transform / aria-pressed', () => {
    const tile = createTile('wan', 8, 0);
    const { rerender } = render(<TileView tile={tile} isSelected={false} />);
    const btn = screen.getByRole('button', { name: /characters 8|wan 8/i });
    expect(btn.getAttribute('aria-pressed')).toBe('false');

    rerender(<TileView tile={tile} isSelected={true} />);
    expect(btn.getAttribute('aria-pressed')).toBe('true');
  });

  it('renders dragons and winds with distinct typography', () => {
    const redDragon = createTile('dragon', 'red', 0);
    render(<TileView tile={redDragon} />);
    expect(screen.getByRole('button', { name: /dragon red|naga merah/i })).toBeDefined();

    const eastWind = createTile('wind', 'east', 0);
    render(<TileView tile={eastWind} />);
    expect(screen.getByRole('button', { name: /wind east|angin timur/i })).toBeDefined();
  });

  it('applies tile-matching-highlight when isMatching is true', () => {
    const tile = createTile('tong', 5, 0);
    render(<TileView tile={tile} isMatching={true} />);
    const btn = screen.getByRole('button', { name: /dots 5|tong 5/i });
    expect(btn.classList.contains('tile-matching-highlight')).toBe(true);
  });

  it('applies tile-suit-highlight when isSameSuit is true', () => {
    const tile = createTile('tong', 5, 0);
    render(<TileView tile={tile} isSameSuit={true} />);
    const btn = screen.getByRole('button', { name: /dots 5|tong 5/i });
    expect(btn.classList.contains('tile-suit-highlight')).toBe(true);
  });
});
