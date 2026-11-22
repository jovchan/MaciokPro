// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { HandView } from '../src/components/HandView';
import { createTile, Meld } from '@mahcok/shared';

describe('HandView Component', () => {
  const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);

  it('renders concealed hand tiles and exposed melds', () => {
    const tiles = [t('tong', 1), t('tong', 2), t('tong', 3), t('tiao', 5)];
    const meld: Meld = {
      type: 'pong',
      tiles: [t('wan', 8, 0), t('wan', 8, 1), t('wan', 8, 2)],
    };

    render(<HandView tiles={tiles} melds={[meld]} />);
    expect(screen.getByText(/PONG/i)).toBeDefined();
    expect(screen.getByRole('button', { name: /tong 1/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /tiao 5/i })).toBeDefined();
  });

  it('selects tile on first click and discards on second click when it is player turn', () => {
    const tiles = [t('tong', 1), t('tong', 2)];
    const onSelect = vi.fn();
    const onDiscard = vi.fn();

    const { rerender } = render(
      <HandView
        tiles={tiles}
        selectedTileId={null}
        onSelectTile={onSelect}
        onDiscardTile={onDiscard}
        isPlayerTurn={true}
      />
    );

    const tileBtn = screen.getByRole('button', { name: /tong 1/i });
    fireEvent.click(tileBtn);
    expect(onSelect).toHaveBeenCalledWith(tiles[0]);
    expect(onDiscard).not.toHaveBeenCalled();

    // Rerender with selectedTileId set
    rerender(
      <HandView
        tiles={tiles}
        selectedTileId={tiles[0].id}
        onSelectTile={onSelect}
        onDiscardTile={onDiscard}
        isPlayerTurn={true}
      />
    );

    // Second click on the selected tile should trigger discard
    fireEvent.click(tileBtn);
    expect(onDiscard).toHaveBeenCalledWith(tiles[0]);
  });

  it('renders Discard button when a tile is selected on player turn', () => {
    const tiles = [t('tong', 1), t('tong', 2)];
    const onDiscard = vi.fn();

    render(
      <HandView
        tiles={tiles}
        selectedTileId={tiles[0].id}
        onDiscardTile={onDiscard}
        isPlayerTurn={true}
      />
    );

    const discardBtn = screen.getByRole('button', { name: /discard|buang/i });
    expect(discardBtn).toBeDefined();

    fireEvent.click(discardBtn);
    expect(onDiscard).toHaveBeenCalledWith(tiles[0]);
  });

  it('separates newly drawn tile with a visual gap', () => {
    // 14 tiles
    const tiles = [
      t('tong', 1), t('tong', 2), t('tong', 3),
      t('tong', 4), t('tong', 5), t('tong', 6),
      t('tong', 7), t('tong', 8), t('tong', 9),
      t('tiao', 1), t('tiao', 2), t('tiao', 3),
      t('wan', 1),
      t('wan', 2), // drawn tile
    ];

    render(<HandView tiles={tiles} isPlayerTurn={true} drawnTileId={tiles[13].id} />);
    const drawnTileWrapper = screen.getByTestId('drawn-tile-slot');
    expect(drawnTileWrapper).toBeDefined();
  });
});
