// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import { OpponentView, getMeldRepresentativeTile } from '../src/components/OpponentView';
import { PublicPlayerState, createTile, Meld } from '@mahcok/shared';

describe('OpponentView Component', () => {
  const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);

  const mockOpponent: PublicPlayerState = {
    seat: 1,
    nickname: 'BudiBot',
    isBot: true,
    tileCount: 13,
    melds: [
      {
        type: 'pong',
        tiles: [t('wind', 'east', 0), t('wind', 'east', 1), t('wind', 'east', 2)],
      },
    ],
    discards: [],
    winCount: 2,
    isConnected: true,
  };

  it('renders opponent name, avatar, win count, and tile count', () => {
    render(<OpponentView opponent={mockOpponent} position="top" />);

    expect(screen.getByText('BudiBot')).toBeDefined();
    expect(screen.getByText(/2 Wins|2 Win|2 Menang/i)).toBeDefined();
    expect(screen.getByText(/13 Tiles|13 Batu/i)).toBeDefined();
    expect(screen.getAllByText(/PONG/i)[0]).toBeDefined();
  });

  it('highlights border/badge when opponent is the active turn', () => {
    const { container } = render(
      <OpponentView opponent={mockOpponent} position="left" isCurrentTurn={true} />
    );
    expect(screen.getByText(/Turn|Giliran/i)).toBeDefined();
  });

  it('getMeldRepresentativeTile returns lowest starting tile for Chow and first tile for Pong/Kong', () => {
    const chowMeld: Meld = {
      type: 'chow',
      tiles: [t('wan', 3, 0), t('wan', 1, 0), t('wan', 2, 0)],
    };
    const chowRep = getMeldRepresentativeTile(chowMeld);
    expect(chowRep.value).toBe(1);

    const pongMeld: Meld = {
      type: 'pong',
      tiles: [t('wind', 'south', 0), t('wind', 'south', 1), t('wind', 'south', 2)],
    };
    const pongRep = getMeldRepresentativeTile(pongMeld);
    expect(pongRep.value).toBe('south');
  });

  it('renders compact meld badge with accessible label and micro-tile', () => {
    render(<OpponentView opponent={mockOpponent} position="top" />);

    const badge = screen.getByRole('button', { name: /preview pong meld/i });
    expect(badge).toBeDefined();
    expect(badge.querySelector('.micro-tile')).not.toBeNull();
  });

  it('opens preview popover on meld badge tap and reveals all meld tiles, then closes on close button tap', () => {
    const opponentWithChow: PublicPlayerState = {
      ...mockOpponent,
      melds: [
        {
          type: 'chow',
          tiles: [t('tong', 4, 0), t('tong', 5, 0), t('tong', 6, 0)],
        },
      ],
    };

    render(<OpponentView opponent={opponentWithChow} position="top" />);

    expect(screen.queryByRole('dialog', { name: /meld preview/i })).toBeNull();

    const badge = screen.getByRole('button', { name: /preview chow meld/i });
    fireEvent.click(badge);

    const popover = screen.getByRole('dialog', { name: /meld preview/i });
    expect(popover).toBeDefined();

    const tilesInPopover = within(popover).getAllByRole('img');
    expect(tilesInPopover).toHaveLength(3);
    expect(within(popover).getByLabelText(/dots 4/i)).toBeDefined();
    expect(within(popover).getByLabelText(/dots 5/i)).toBeDefined();
    expect(within(popover).getByLabelText(/dots 6/i)).toBeDefined();

    const closeButton = within(popover).getByRole('button', { name: /close/i });
    fireEvent.click(closeButton);

    expect(screen.queryByRole('dialog', { name: /meld preview/i })).toBeNull();
  });

  describe('Spectator God-Eye Mode (Open Hands)', () => {
    const openHandTiles = [
      t('tong', 1, 0),
      t('tong', 2, 0),
      t('tong', 3, 0),
      t('wan', 4, 0),
      t('wan', 5, 0),
      t('wan', 6, 0),
      t('tiao', 7, 0),
      t('tiao', 8, 0),
      t('tiao', 9, 0),
      t('wind', 'east', 0),
      t('wind', 'south', 0),
      t('dragon', 'red', 0),
      t('dragon', 'green', 0),
    ];

    it('renders open hand tiles in 2-row grid layout for top and bottom player, without face-down tiles', () => {
      const { rerender } = render(
        <OpponentView opponent={mockOpponent} position="top" openHand={openHandTiles} />
      );

      const openHandContainer = screen.getByTestId('open-hand-1');
      expect(openHandContainer).toBeDefined();
      expect(openHandContainer.className).toContain('opponent-open-grid-2row');
      expect(screen.queryByClassName ? screen.queryByClassName('opponent-facedown-strip') : document.querySelector('.opponent-facedown-strip')).toBeNull();

      // Check tile values are visible
      expect(screen.getByLabelText(/dots 1/i)).toBeDefined();
      expect(screen.getByLabelText(/dragon red/i)).toBeDefined();

      // Rerender for bottom position
      rerender(<OpponentView opponent={mockOpponent} position="bottom" openHand={openHandTiles} />);
      const bottomContainer = screen.getByTestId('open-hand-1');
      expect(bottomContainer.className).toContain('opponent-open-grid-2row');
    });

    it('renders open hand tiles in column rotated 90deg clockwise for left player', () => {
      render(<OpponentView opponent={mockOpponent} position="left" openHand={openHandTiles} />);

      const openHandContainer = screen.getByTestId('open-hand-1');
      expect(openHandContainer.className).toContain('opponent-open-col');

      const firstTile = screen.getByLabelText(/dots 1/i);
      expect(firstTile.className).toContain('opponent-open-tile-left');
      expect(firstTile.style.transform).toBe('rotate(90deg)');
    });

    it('renders open hand tiles in column rotated 90deg counter-clockwise for right player', () => {
      render(<OpponentView opponent={mockOpponent} position="right" openHand={openHandTiles} />);

      const openHandContainer = screen.getByTestId('open-hand-1');
      expect(openHandContainer.className).toContain('opponent-open-col');

      const firstTile = screen.getByLabelText(/dots 1/i);
      expect(firstTile.className).toContain('opponent-open-tile-right');
      expect(firstTile.style.transform).toBe('rotate(-90deg)');
    });
  });
});
