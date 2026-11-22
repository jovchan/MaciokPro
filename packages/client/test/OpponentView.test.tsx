// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { OpponentView } from '../src/components/OpponentView';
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
});
