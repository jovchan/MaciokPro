// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { HandView } from '../src/components/HandView';
import { createTile, Meld } from '@mahcok/shared';

describe('HandView Component', () => {
  const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);

  beforeEach(() => {
    vi.restoreAllMocks();
  });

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

  it('selects tile on first click and does NOT discard on second click', () => {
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

    // Second click on the selected tile should NOT trigger discard
    fireEvent.click(tileBtn);
    expect(onDiscard).not.toHaveBeenCalled();
    expect(onSelect).toHaveBeenCalledWith(tiles[0]);
  });

  it('does not render duplicate discard button in the rack', () => {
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

    // HandView should not render an internal discard button (action bar owns it)
    const discardBtn = screen.queryByRole('button', { name: /^Discard/i });
    expect(discardBtn).toBeNull();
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

  it('tiles have draggable attribute when not disabled and false when disabled', () => {
    const tiles = [t('tong', 1)];
    const { rerender } = render(<HandView tiles={tiles} disabled={false} />);
    const wrapper = screen.getByTestId(`hand-tile-${tiles[0].id}`);
    expect(wrapper.getAttribute('draggable')).toBe('true');

    rerender(<HandView tiles={tiles} disabled={true} />);
    expect(wrapper.getAttribute('draggable')).toBe('false');
  });

  it('reorders tiles via drag and drop within hand rack', () => {
    const tiles = [t('tong', 1), t('tong', 2), t('tong', 3)];
    const onReorder = vi.fn();

    render(<HandView tiles={tiles} onReorderTiles={onReorder} />);

    const tile1 = screen.getByTestId(`hand-tile-${tiles[0].id}`);
    const tile3 = screen.getByTestId(`hand-tile-${tiles[2].id}`);

    // Drag tile 1 and drop on tile 3
    fireEvent.dragStart(tile1, {
      dataTransfer: {
        setData: vi.fn(),
        getData: () => tiles[0].id,
      },
    });

    fireEvent.dragOver(tile3);

    fireEvent.drop(tile3, {
      dataTransfer: {
        getData: (format: string) => (format === 'text/plain' ? tiles[0].id : ''),
      },
    });

    // Tile 1 should move to tile 3's position: [tong 2, tong 3, tong 1]
    expect(onReorder).toHaveBeenCalledWith([tiles[1], tiles[2], tiles[0]]);
  });

  it('triggers discard when dragging tile onto table drop zone', () => {
    const tiles = [t('tong', 1), t('tong', 2)];
    const onDiscard = vi.fn();

    render(
      <div>
        <div
          data-testid="table-drop-zone"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            const tileId = e.dataTransfer.getData('text/plain');
            const tile = tiles.find((t) => t.id === tileId);
            if (tile) onDiscard(tile);
          }}
        />
        <HandView tiles={tiles} onDiscardTile={onDiscard} isPlayerTurn={true} />
      </div>
    );

    const tile1 = screen.getByTestId(`hand-tile-${tiles[0].id}`);
    const dropZone = screen.getByTestId('table-drop-zone');

    fireEvent.dragStart(tile1, {
      dataTransfer: {
        setData: vi.fn(),
        getData: () => tiles[0].id,
      },
    });

    fireEvent.dragOver(dropZone);
    fireEvent.drop(dropZone, {
      dataTransfer: {
        getData: (format: string) => (format === 'text/plain' ? tiles[0].id : ''),
      },
    });

    expect(onDiscard).toHaveBeenCalledWith(tiles[0]);
  });

  it('does NOT trigger duplicate discard on dragEnd when drop was already handled', () => {
    const tiles = [t('tong', 1), t('tong', 2)];
    const onDiscard = vi.fn();

    render(
      <div>
        <div
          data-testid="table-drop-zone"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            const tileId = e.dataTransfer.getData('text/plain');
            const tile = tiles.find((t) => t.id === tileId);
            if (tile) onDiscard(tile);
          }}
        />
        <HandView tiles={tiles} onDiscardTile={onDiscard} isPlayerTurn={true} />
      </div>
    );

    const tile1 = screen.getByTestId(`hand-tile-${tiles[0].id}`);
    const dropZone = screen.getByTestId('table-drop-zone');

    fireEvent.dragStart(tile1, {
      dataTransfer: {
        setData: vi.fn(),
        getData: () => tiles[0].id,
      },
    });

    fireEvent.dragOver(dropZone);
    fireEvent.drop(dropZone, {
      dataTransfer: {
        getData: (format: string) => (format === 'text/plain' ? tiles[0].id : ''),
        dropEffect: 'move',
      },
    });

    expect(onDiscard).toHaveBeenCalledTimes(1);

    // Browser fires dragEnd on the tile with dropEffect = 'move' and outside client coordinates
    fireEvent.dragEnd(tile1, {
      clientX: 50,
      clientY: 10,
      dataTransfer: {
        dropEffect: 'move',
      },
    });

    // onDiscard should still only have been called once, guarding against duplicate discard
    expect(onDiscard).toHaveBeenCalledTimes(1);
  });

  it('supports touch drag reordering within hand rack', () => {
    const tiles = [t('tong', 1), t('tong', 2)];
    const onReorder = vi.fn();

    render(
      <HandView
        tiles={tiles}
        onReorderTiles={onReorder}
        isPlayerTurn={true}
      />
    );

    const tile1 = screen.getByTestId(`hand-tile-${tiles[0].id}`);
    const tile2 = screen.getByTestId(`hand-tile-${tiles[1].id}`);

    // Mock document.elementFromPoint to return tile2
    const origElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = vi.fn().mockReturnValue(tile2);

    // Touch drag > 10px onto tile2
    fireEvent.touchStart(tile1, { touches: [{ clientX: 10, clientY: 100 }] });
    fireEvent.touchMove(tile1, { touches: [{ clientX: 50, clientY: 100 }] });
    fireEvent.touchEnd(tile1, { changedTouches: [{ clientX: 50, clientY: 100 }] });

    expect(onReorder).toHaveBeenCalledWith([tiles[1], tiles[0]]);

    document.elementFromPoint = origElementFromPoint;
  });

  it('supports touch drag to discard when dropped outside hand rack', () => {
    const tiles = [t('tong', 1), t('tong', 2)];
    const onDiscard = vi.fn();

    render(
      <HandView
        tiles={tiles}
        onDiscardTile={onDiscard}
        isPlayerTurn={true}
      />
    );

    const tile1 = screen.getByTestId(`hand-tile-${tiles[0].id}`);

    // Mock document.elementFromPoint outside hand rack
    const origElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = vi.fn().mockReturnValue(document.body);

    fireEvent.touchStart(tile1, { touches: [{ clientX: 10, clientY: 100 }] });
    fireEvent.touchMove(tile1, { touches: [{ clientX: 10, clientY: 10 }] }); // Drag up towards table
    fireEvent.touchEnd(tile1, { changedTouches: [{ clientX: 10, clientY: 10 }] });

    expect(onDiscard).toHaveBeenCalledWith(tiles[0]);

    document.elementFromPoint = origElementFromPoint;
  });

  it('touch tap without drag does NOT discard, only calls onSelectTile', () => {
    const tiles = [t('tong', 1), t('tong', 2)];
    const onSelect = vi.fn();
    const onDiscard = vi.fn();

    render(
      <HandView
        tiles={tiles}
        onSelectTile={onSelect}
        onDiscardTile={onDiscard}
        isPlayerTurn={true}
      />
    );

    const tile1 = screen.getByTestId(`hand-tile-${tiles[0].id}`);

    // Small movement (< 10px) = tap
    fireEvent.touchStart(tile1, { touches: [{ clientX: 10, clientY: 100 }] });
    fireEvent.touchMove(tile1, { touches: [{ clientX: 12, clientY: 101 }] });
    fireEvent.touchEnd(tile1, { changedTouches: [{ clientX: 12, clientY: 101 }] });

    expect(onDiscard).not.toHaveBeenCalled();
  });

  describe('Arrange Hand Auto-Sort Button', () => {
    it('renders arrange button with aria-label "Arrange Hand"', () => {
      const tiles = [t('tong', 1), t('tong', 2)];
      render(<HandView tiles={tiles} />);

      const arrangeBtn = screen.getByRole('button', { name: /arrange hand/i });
      expect(arrangeBtn).toBeDefined();
      expect(arrangeBtn.getAttribute('aria-label')).toBe('Arrange Hand');
      expect(arrangeBtn.querySelector('svg')).toBeDefined();
    });

    it('clicking arrange button sorts hand tiles into standard order and calls callbacks', () => {
      const tiles = [
        t('wan', 5),
        t('tong', 9),
        t('tiao', 2),
        t('wind', 'east'),
        t('dragon', 'red'),
        t('tong', 1),
      ];
      const onReorder = vi.fn();
      const onArrange = vi.fn();

      render(
        <HandView
          tiles={tiles}
          onReorderTiles={onReorder}
          onArrangeHand={onArrange}
        />
      );

      const arrangeBtn = screen.getByRole('button', { name: /arrange hand/i });
      fireEvent.click(arrangeBtn);

      expect(onArrange).toHaveBeenCalledTimes(1);
      expect(onReorder).toHaveBeenCalledTimes(1);

      const reorderedTiles = onReorder.mock.calls[0][0];
      const reorderedIds = reorderedTiles.map((tile: any) => tile.id);
      expect(reorderedIds).toEqual([
        'tong-1-0',
        'tong-9-0',
        'tiao-2-0',
        'wan-5-0',
        'wind-east-0',
        'dragon-red-0',
      ]);

      // DOM elements reflect sorted order
      const renderedTileWrappers = document.querySelectorAll('.hand-tile-wrapper');
      const renderedIds = Array.from(renderedTileWrappers).map((el) => el.getAttribute('data-tile-id'));
      expect(renderedIds).toEqual([
        'tong-1-0',
        'tong-9-0',
        'tiao-2-0',
        'wan-5-0',
        'wind-east-0',
        'dragon-red-0',
      ]);
    });

    it('preserves drawn tile separated in drawn slot when arranging 14 tiles', () => {
      const drawn = t('tong', 3, 0);
      const tiles = [
        t('wan', 9),
        t('tong', 8),
        t('tiao', 1),
        drawn,
      ];
      const onReorder = vi.fn();

      render(
        <HandView
          tiles={tiles}
          drawnTileId={drawn.id}
          isPlayerTurn={true}
          onReorderTiles={onReorder}
        />
      );

      const arrangeBtn = screen.getByRole('button', { name: /arrange hand/i });
      fireEvent.click(arrangeBtn);

      // baseTiles [wan 9, tong 8, tiao 1] sorted to [tong 8, tiao 1, wan 9], plus drawn [tong 3]
      expect(onReorder).toHaveBeenCalledWith([
        tiles[1], // tong 8
        tiles[2], // tiao 1
        tiles[0], // wan 9
        drawn,    // tong 3
      ]);

      // Drawn tile remains in slot
      const drawnSlot = screen.getByTestId('drawn-tile-slot');
      expect(drawnSlot).toBeDefined();
      expect(drawnSlot.querySelector(`[data-tile-id="${drawn.id}"]`)).not.toBeNull();
    });

    it('arrange button is disabled when disabled prop is true', () => {
      const tiles = [t('tong', 2), t('tong', 1)];
      const onReorder = vi.fn();
      const onArrange = vi.fn();

      render(
        <HandView
          tiles={tiles}
          disabled={true}
          onReorderTiles={onReorder}
          onArrangeHand={onArrange}
        />
      );

      const arrangeBtn = screen.getByRole('button', { name: /arrange hand/i }) as HTMLButtonElement;
      expect(arrangeBtn.disabled).toBe(true);

      fireEvent.click(arrangeBtn);
      expect(onArrange).not.toHaveBeenCalled();
      expect(onReorder).not.toHaveBeenCalled();
    });
  });

  describe('Live Drag-and-Drop Ghost Placeholder & 14th Tile Universal Movement', () => {
    it('renders ghost placeholder with dashed golden border when dragging over hand rack', () => {
      const tiles = [t('tong', 1), t('tong', 2), t('tong', 3)];
      const onReorder = vi.fn();

      render(<HandView tiles={tiles} onReorderTiles={onReorder} />);

      const tile1 = screen.getByTestId(`hand-tile-${tiles[0].id}`);
      const tile3 = screen.getByTestId(`hand-tile-${tiles[2].id}`);

      // Start drag
      fireEvent.dragStart(tile1, {
        dataTransfer: { setData: vi.fn(), getData: () => tiles[0].id },
      });

      // Drag over tile 3
      fireEvent.dragOver(tile3);

      // Ghost placeholder should be rendered
      const placeholder = screen.getByTestId('hand-tile-placeholder');
      expect(placeholder).toBeDefined();
      expect(placeholder.className).toContain('hand-tile-placeholder');
      expect(placeholder.style.border).toMatch(/#facc15|rgb\(250,\s*204,\s*21\)/);

      // Drop on tile 3
      fireEvent.drop(tile3, {
        dataTransfer: { getData: () => tiles[0].id },
      });

      expect(onReorder).toHaveBeenCalledWith([tiles[1], tiles[2], tiles[0]]);
      expect(screen.queryByTestId('hand-tile-placeholder')).toBeNull();
    });

    it('allows 14th tile to be dragged to index 0 and reordered into the hand rack', () => {
      const tiles = [
        t('tong', 1), t('tong', 2), t('tong', 3),
        t('tong', 4), t('tong', 5), t('tong', 6),
        t('tong', 7), t('tong', 8), t('tong', 9),
        t('tiao', 1), t('tiao', 2), t('tiao', 3),
        t('wan', 1),
        t('wan', 2), // 14th drawn tile
      ];
      const onReorder = vi.fn();

      render(
        <HandView
          tiles={tiles}
          drawnTileId={tiles[13].id}
          isPlayerTurn={true}
          onReorderTiles={onReorder}
        />
      );

      // Initially 14th tile is in drawn slot
      const drawnSlot = screen.getByTestId('drawn-tile-slot');
      expect(drawnSlot).toBeDefined();
      expect(drawnSlot.querySelector(`[data-tile-id="${tiles[13].id}"]`)).not.toBeNull();

      const tile14 = screen.getByTestId(`hand-tile-${tiles[13].id}`);
      const tile0 = screen.getByTestId(`hand-tile-${tiles[0].id}`);

      // Drag tile 14 to index 0
      fireEvent.dragStart(tile14, {
        dataTransfer: { setData: vi.fn(), getData: () => tiles[13].id },
      });

      fireEvent.dragOver(tile0);

      // Placeholder rendered at index 0
      const placeholder = screen.getByTestId('hand-tile-placeholder');
      expect(placeholder).toBeDefined();

      // Drop at index 0
      fireEvent.drop(tile0, {
        dataTransfer: { getData: () => tiles[13].id },
      });

      // onReorder should be called with 14th tile at index 0
      expect(onReorder).toHaveBeenCalledWith([
        tiles[13],
        tiles[0], tiles[1], tiles[2],
        tiles[3], tiles[4], tiles[5],
        tiles[6], tiles[7], tiles[8],
        tiles[9], tiles[10], tiles[11],
        tiles[12],
      ]);

      // DOM now reflects 14th tile at index 0 and drawn-tile-slot is removed
      const allTileWrappers = document.querySelectorAll('.hand-tile-wrapper');
      expect(allTileWrappers[0].getAttribute('data-tile-id')).toBe(tiles[13].id);
      expect(screen.queryByTestId('drawn-tile-slot')).toBeNull();
    });

    it('supports touch drag with ghost placeholder and reorders tile after 10px dead-zone', () => {
      const tiles = [t('tong', 1), t('tong', 2), t('tong', 3)];
      const onReorder = vi.fn();

      render(<HandView tiles={tiles} onReorderTiles={onReorder} isPlayerTurn={true} />);

      const tile1 = screen.getByTestId(`hand-tile-${tiles[0].id}`);
      const tile3 = screen.getByTestId(`hand-tile-${tiles[2].id}`);

      const origElementFromPoint = document.elementFromPoint;
      document.elementFromPoint = vi.fn().mockReturnValue(tile3);

      // TouchStart
      fireEvent.touchStart(tile1, { touches: [{ clientX: 10, clientY: 100 }] });

      // Move < 10px -> dead zone, no drag
      fireEvent.touchMove(tile1, { touches: [{ clientX: 15, clientY: 100 }] });
      expect(screen.queryByTestId('hand-tile-placeholder')).toBeNull();

      // Move > 10px -> dragging begins, placeholder appears
      fireEvent.touchMove(tile1, { touches: [{ clientX: 60, clientY: 100 }] });
      const placeholder = screen.getByTestId('hand-tile-placeholder');
      expect(placeholder).toBeDefined();

      // TouchEnd on tile 3
      fireEvent.touchEnd(tile1, { changedTouches: [{ clientX: 60, clientY: 100 }] });

      expect(onReorder).toHaveBeenCalledWith([tiles[1], tiles[2], tiles[0]]);
      expect(screen.queryByTestId('hand-tile-placeholder')).toBeNull();

      document.elementFromPoint = origElementFromPoint;
    });

    it('removes placeholder when drag leaves hand rack or ends without drop', () => {
      const tiles = [t('tong', 1), t('tong', 2), t('tong', 3)];
      render(<HandView tiles={tiles} />);

      const tile1 = screen.getByTestId(`hand-tile-${tiles[0].id}`);
      const tile2 = screen.getByTestId(`hand-tile-${tiles[1].id}`);

      fireEvent.dragStart(tile1, {
        dataTransfer: { setData: vi.fn(), getData: () => tiles[0].id },
      });
      fireEvent.dragOver(tile2);

      expect(screen.getByTestId('hand-tile-placeholder')).toBeDefined();

      // Drag cancelled / ended
      fireEvent.dragEnd(tile1, {
        dataTransfer: { dropEffect: 'none' },
      });

      expect(screen.queryByTestId('hand-tile-placeholder')).toBeNull();
    });
  });

  describe('Visual Helper: Same-Suit & Matching Tile Highlights, and Turn Rack Glow', () => {
    it('highlights identical tiles with golden aura and same-suit tiles with blue aura when a tile is selected', () => {
      const tile5TongA = t('tong', 5, 0);
      const tile5TongB = t('tong', 5, 1);
      const tile2Tong = t('tong', 2, 0);
      const tile3Wan = t('wan', 3, 0);
      const tile7Tiao = t('tiao', 7, 0);

      const tiles = [tile5TongA, tile5TongB, tile2Tong, tile3Wan, tile7Tiao];

      render(
        <HandView
          tiles={tiles}
          selectedTileId={tile5TongA.id}
          isPlayerTurn={false}
        />
      );

      // Selected tile: tile5TongA has .tile-selected, not matching or same-suit
      const wrapper5A = screen.getByTestId(`hand-tile-${tile5TongA.id}`);
      const btn5A = wrapper5A.querySelector('.mahjong-tile')!;
      expect(btn5A.classList.contains('tile-selected')).toBe(true);
      expect(btn5A.classList.contains('tile-matching-highlight')).toBe(false);
      expect(btn5A.classList.contains('tile-suit-highlight')).toBe(false);

      // Identical tile: tile5TongB has .tile-matching-highlight, not suit-highlight or selected
      const wrapper5B = screen.getByTestId(`hand-tile-${tile5TongB.id}`);
      const btn5B = wrapper5B.querySelector('.mahjong-tile')!;
      expect(btn5B.classList.contains('tile-matching-highlight')).toBe(true);
      expect(btn5B.classList.contains('tile-suit-highlight')).toBe(false);
      expect(btn5B.classList.contains('tile-selected')).toBe(false);

      // Same-suit tile: tile2Tong has .tile-suit-highlight, not matching or selected
      const wrapper2Tong = screen.getByTestId(`hand-tile-${tile2Tong.id}`);
      const btn2Tong = wrapper2Tong.querySelector('.mahjong-tile')!;
      expect(btn2Tong.classList.contains('tile-suit-highlight')).toBe(true);
      expect(btn2Tong.classList.contains('tile-matching-highlight')).toBe(false);
      expect(btn2Tong.classList.contains('tile-selected')).toBe(false);

      // Different suit tiles: no highlight
      const wrapper3Wan = screen.getByTestId(`hand-tile-${tile3Wan.id}`);
      const btn3Wan = wrapper3Wan.querySelector('.mahjong-tile')!;
      expect(btn3Wan.classList.contains('tile-matching-highlight')).toBe(false);
      expect(btn3Wan.classList.contains('tile-suit-highlight')).toBe(false);

      const wrapper7Tiao = screen.getByTestId(`hand-tile-${tile7Tiao.id}`);
      const btn7Tiao = wrapper7Tiao.querySelector('.mahjong-tile')!;
      expect(btn7Tiao.classList.contains('tile-matching-highlight')).toBe(false);
      expect(btn7Tiao.classList.contains('tile-suit-highlight')).toBe(false);
    });

    it('clears all tile relationship highlights when no tile is selected', () => {
      const tiles = [t('tong', 5, 0), t('tong', 5, 1), t('tong', 2, 0)];
      render(<HandView tiles={tiles} selectedTileId={null} />);

      const allBtns = screen.getAllByRole('button');
      const tileBtns = allBtns.filter(
        (btn) =>
          btn.getAttribute('data-testid')?.startsWith('arrange') === false &&
          btn.classList.contains('mahjong-tile')
      );
      for (const btn of tileBtns) {
        expect(btn.classList.contains('tile-matching-highlight')).toBe(false);
        expect(btn.classList.contains('tile-suit-highlight')).toBe(false);
      }
    });

    it('adds .hand-rack-turn-glow to .hand-rack-wrapper when isPlayerTurn is true', () => {
      const tiles = [t('tong', 1)];
      const { container, rerender } = render(<HandView tiles={tiles} isPlayerTurn={true} />);

      const rack = container.querySelector('.hand-rack-wrapper');
      expect(rack).not.toBeNull();
      expect(rack?.classList.contains('hand-rack-turn-glow')).toBe(true);

      rerender(<HandView tiles={tiles} isPlayerTurn={false} />);
      expect(rack?.classList.contains('hand-rack-turn-glow')).toBe(false);
    });

    it('applies touch-action none style on tile button for mobile drag isolation', () => {
      const tiles = [t('tong', 1)];
      render(<HandView tiles={tiles} isPlayerTurn={true} />);
      const tileBtn = screen.getByRole('button', { name: /tong 1/i });
      expect(tileBtn.style.touchAction).toBe('none');
    });
  });

  it('renders floating touch avatar following pointer coordinates during mobile touch drag', () => {
    const tiles = [t('tong', 1), t('tong', 2)];
    render(<HandView tiles={tiles} isPlayerTurn={true} />);
    const tile1 = screen.getByTestId(`hand-tile-${tiles[0].id}`);

    // TouchStart
    fireEvent.touchStart(tile1, { touches: [{ clientX: 50, clientY: 200 }] });
    // TouchMove past 10px deadzone
    fireEvent.touchMove(tile1, { touches: [{ clientX: 70, clientY: 180 }] });

    const avatar = screen.getByTestId('hand-touch-avatar');
    expect(avatar).toBeDefined();
    expect(avatar.style.left).toBe('70px');
    expect(avatar.style.top).toBe('180px');

    // TouchEnd cleans up avatar
    fireEvent.touchEnd(tile1, { changedTouches: [{ clientX: 70, clientY: 180 }] });
    expect(screen.queryByTestId('hand-touch-avatar')).toBeNull();
  });

  it('cleanly resets drag state on touchcancel without discarding or reordering', () => {
    const tiles = [t('tong', 1), t('tong', 2)];
    const onDiscard = vi.fn();
    const onReorder = vi.fn();
    render(
      <HandView
        tiles={tiles}
        onDiscardTile={onDiscard}
        onReorderTiles={onReorder}
        isPlayerTurn={true}
      />
    );
    const tile1 = screen.getByTestId(`hand-tile-${tiles[0].id}`);

    fireEvent.touchStart(tile1, { touches: [{ clientX: 50, clientY: 200 }] });
    fireEvent.touchMove(tile1, { touches: [{ clientX: 70, clientY: 180 }] });
    expect(screen.getByTestId('hand-touch-avatar')).toBeDefined();

    // OS interrupts gesture
    fireEvent.touchCancel(tile1, {});

    expect(screen.queryByTestId('hand-touch-avatar')).toBeNull();
    expect(onDiscard).not.toHaveBeenCalled();
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('discards tile when dragged upward past rack top even if touchmove previously hovered another tile', () => {
    const tiles = [t('tong', 1), t('tong', 2), t('tong', 3)];
    const onDiscard = vi.fn();
    const onReorder = vi.fn();

    render(
      <HandView
        tiles={tiles}
        onDiscardTile={onDiscard}
        onReorderTiles={onReorder}
        isPlayerTurn={true}
      />
    );

    const tile1 = screen.getByTestId(`hand-tile-${tiles[0].id}`);
    const tile2 = screen.getByTestId(`hand-tile-${tiles[1].id}`);

    const origElementFromPoint = document.elementFromPoint;
    try {
      // First touchMove hovers tile2 inside rack
      document.elementFromPoint = vi.fn().mockReturnValue(tile2);
      fireEvent.touchStart(tile1, { touches: [{ clientX: 20, clientY: 200 }] });
      fireEvent.touchMove(tile1, { touches: [{ clientX: 60, clientY: 200 }] });
      expect(screen.getByTestId('hand-tile-placeholder')).toBeDefined();

      // Second touchMove moves upward into table outside rack
      document.elementFromPoint = vi.fn().mockReturnValue(document.body);
      fireEvent.touchMove(tile1, { touches: [{ clientX: 60, clientY: 40 }] });

      const avatar = screen.getByTestId('hand-touch-avatar');
      expect(avatar.classList.contains('avatar-discard-ready')).toBe(true);
      expect(screen.queryByTestId('hand-tile-placeholder')).toBeNull();

      // Release in table -> discard, NOT reorder
      fireEvent.touchEnd(tile1, { changedTouches: [{ clientX: 60, clientY: 40 }] });
      expect(onDiscard).toHaveBeenCalledWith(tiles[0]);
      expect(onReorder).not.toHaveBeenCalled();
    } finally {
      document.elementFromPoint = origElementFromPoint;
    }
  });

  it('detects discard zone using hand rack bounding rect on real mobile viewports', () => {
    const tiles = [
      t('tong', 1), t('tong', 2), t('tong', 3), t('tong', 4), t('tong', 5),
      t('tong', 6), t('tong', 7), t('tong', 8), t('tong', 9),
      t('tiao', 1), t('tiao', 2), t('tiao', 3), t('wan', 1), t('wan', 2),
    ];
    const onDiscard = vi.fn();
    const onReorder = vi.fn();

    const { container } = render(
      <HandView
        tiles={tiles}
        onDiscardTile={onDiscard}
        onReorderTiles={onReorder}
        isPlayerTurn={true}
      />
    );

    const handRack = container.querySelector('.hand-rack-wrapper') as HTMLElement;
    expect(handRack).not.toBeNull();
    vi.spyOn(handRack, 'getBoundingClientRect').mockReturnValue({
      top: 500,
      bottom: 640,
      left: 0,
      right: 390,
      width: 390,
      height: 140,
      x: 0,
      y: 500,
      toJSON: () => {},
    });

    const row2Tile = screen.getByTestId(`hand-tile-${tiles[9].id}`);
    const row1Tile = screen.getByTestId(`hand-tile-${tiles[2].id}`);

    const origElementFromPoint = document.elementFromPoint;
    try {
      // Start dragging Row 2 tile at (200, 600)
      fireEvent.touchStart(row2Tile, { touches: [{ clientX: 200, clientY: 600 }] });

      // Move across Row 1 at (200, 520) -> inside rack, hovers tiles[2]
      document.elementFromPoint = vi.fn().mockReturnValue(row1Tile);
      fireEvent.touchMove(row2Tile, { touches: [{ clientX: 200, clientY: 520 }] });

      expect(screen.getByTestId('hand-tile-placeholder')).toBeDefined();
      const avatarInRack = screen.getByTestId('hand-touch-avatar');
      expect(avatarInRack.classList.contains('avatar-discard-ready')).toBe(false);

      // Move upward above rack top at (200, 450) -> discard ready via rack bounding rect even when elementFromPoint returns null
      document.elementFromPoint = vi.fn().mockReturnValue(null);
      fireEvent.touchMove(row2Tile, { touches: [{ clientX: 200, clientY: 450 }] });

      expect(screen.queryByTestId('hand-tile-placeholder')).toBeNull();
      const avatarAboveRack = screen.getByTestId('hand-touch-avatar');
      expect(avatarAboveRack.classList.contains('avatar-discard-ready')).toBe(true);

      // Release at (200, 450) -> discard tiles[9], no reorder
      fireEvent.touchEnd(row2Tile, { changedTouches: [{ clientX: 200, clientY: 450 }] });
      expect(onDiscard).toHaveBeenCalledWith(tiles[9]);
      expect(onReorder).not.toHaveBeenCalled();
    } finally {
      document.elementFromPoint = origElementFromPoint;
    }
  });

  it('reorders accurately back and forth across 2-row hands using visual display index', () => {
    const tiles = [
      t('tong', 1), t('tong', 2), t('tong', 3), t('tong', 4), t('tong', 5),
      t('tong', 6), t('tong', 7), t('tong', 8), t('tong', 9),
      t('tiao', 1), t('tiao', 2), t('tiao', 3), t('wan', 1),
    ];
    const onReorder = vi.fn();

    render(
      <HandView
        tiles={tiles}
        onReorderTiles={onReorder}
        isPlayerTurn={true}
      />
    );

    const tile0 = screen.getByTestId(`hand-tile-${tiles[0].id}`);
    const tile8 = screen.getByTestId(`hand-tile-${tiles[8].id}`);
    expect(tile8.getAttribute('data-display-index')).toBe('8');

    const origElementFromPoint = document.elementFromPoint;
    try {
      // Drag tiles[0] onto tiles[8] (Row 2, display index 8)
      fireEvent.touchStart(tile0, { touches: [{ clientX: 20, clientY: 520 }] });
      document.elementFromPoint = vi.fn().mockReturnValue(tile8);
      fireEvent.touchMove(tile0, { touches: [{ clientX: 120, clientY: 600 }] });

      const wrappersAfterFirstMove = document.querySelectorAll('.hand-tile-wrapper');
      expect(wrappersAfterFirstMove[8].getAttribute('data-tile-id')).toBe(tiles[0].id);
      expect(wrappersAfterFirstMove[8].querySelector('[data-testid="hand-tile-placeholder"]')).not.toBeNull();

      // tiles[2] has now shifted left to visual index 1 in displayTiles
      const tile2 = screen.getByTestId(`hand-tile-${tiles[2].id}`);
      expect(tile2.getAttribute('data-display-index')).toBe('1');

      // Drag back onto tiles[2] and release
      document.elementFromPoint = vi.fn().mockReturnValue(tile2);
      fireEvent.touchMove(tile0, { touches: [{ clientX: 60, clientY: 520 }] });
      fireEvent.touchEnd(tile0, { changedTouches: [{ clientX: 60, clientY: 520 }] });

      expect(onReorder).toHaveBeenCalledWith([
        tiles[1],
        tiles[0],
        tiles[2],
        ...tiles.slice(3),
      ]);
    } finally {
      document.elementFromPoint = origElementFromPoint;
    }
  });

  it('continues touch drag when touchstart hits inner tile button that unmounts into placeholder', () => {
    const tiles = [t('tong', 1), t('tong', 2), t('tong', 3)];
    const onReorder = vi.fn();

    render(
      <HandView
        tiles={tiles}
        onReorderTiles={onReorder}
        isPlayerTurn={true}
      />
    );

    const tile1Btn = screen.getByRole('button', { name: /tong 1/i });
    const tile2 = screen.getByTestId(`hand-tile-${tiles[1].id}`);
    const tile3 = screen.getByTestId(`hand-tile-${tiles[2].id}`);

    const origElementFromPoint = document.elementFromPoint;
    try {
      // Real touchscreens dispatch touchstart on the inner tile <button> (e.target)
      fireEvent.touchStart(tile1Btn, { touches: [{ clientX: 20, clientY: 200 }] });

      // First move onto tile2 triggers placeholder slot, unmounting the original <button>
      document.elementFromPoint = vi.fn().mockReturnValue(tile2);
      fireEvent.touchMove(tile1Btn, { touches: [{ clientX: 60, clientY: 200 }] });

      expect(screen.getByTestId('hand-tile-placeholder')).toBeDefined();
      expect(tile1Btn.isConnected).toBe(false);

      // Subsequent touchmove & touchend still fire on the detached touchstart target (tile1Btn)
      document.elementFromPoint = vi.fn().mockReturnValue(tile3);
      fireEvent.touchMove(tile1Btn, { touches: [{ clientX: 100, clientY: 200 }] });
      expect(screen.getByTestId('hand-touch-avatar').style.left).toBe('100px');

      fireEvent.touchEnd(tile1Btn, { changedTouches: [{ clientX: 100, clientY: 200 }] });

      expect(onReorder).toHaveBeenCalledWith([tiles[1], tiles[2], tiles[0]]);
      expect(screen.queryByTestId('hand-touch-avatar')).toBeNull();
      expect(screen.queryByTestId('hand-tile-placeholder')).toBeNull();
    } finally {
      document.elementFromPoint = origElementFromPoint;
    }
  });

  describe('Non-Blocking Beginner Hints UI', () => {
    it('renders arrange-hint-tooltip when showArrangeHint is true and omits it when false', () => {
      const tiles = [t('tong', 3), t('tong', 1), t('tong', 2)];
      const { rerender } = render(
        <HandView tiles={tiles} showArrangeHint={true} language="en" />
      );

      const tooltip = screen.getByTestId('arrange-hint-tooltip');
      expect(tooltip).toBeDefined();
      expect(tooltip.style.pointerEvents).toBe('none');
      expect(tooltip.textContent).toMatch(/arrange/i);

      rerender(<HandView tiles={tiles} showArrangeHint={false} language="en" />);
      expect(screen.queryByTestId('arrange-hint-tooltip')).toBeNull();
    });

    it('marks recommendedDiscardTileId wrapper with data-recommended-discard="true" and renders hand-guide-banner', () => {
      const tiles = [t('tong', 1), t('tong', 2), t('dragon', 'red')];
      const { rerender } = render(
        <HandView
          tiles={tiles}
          recommendedDiscardTileId={tiles[2].id}
          hintBannerText="Suggested first discard: isolated Wind/Dragon tile."
          language="en"
        />
      );

      const recommendedWrapper = screen.getByTestId(`hand-tile-${tiles[2].id}`);
      const otherWrapper = screen.getByTestId(`hand-tile-${tiles[0].id}`);
      expect(recommendedWrapper.getAttribute('data-recommended-discard')).toBe('true');
      expect(otherWrapper.getAttribute('data-recommended-discard')).toBeNull();

      const discardBadge = screen.getByTestId('recommended-discard-badge');
      expect(discardBadge).toBeDefined();
      expect(discardBadge.style.pointerEvents).toBe('none');
      expect(discardBadge.textContent).toBe('Discard?');

      const banner = screen.getByTestId('hand-guide-banner');
      expect(banner).toBeDefined();
      expect(banner.style.pointerEvents).toBe('none');
      expect(banner.textContent).toContain('Suggested first discard');

      rerender(
        <HandView
          tiles={tiles}
          recommendedDiscardTileId={null}
          hintBannerText={null}
          language="en"
        />
      );
      expect(recommendedWrapper.getAttribute('data-recommended-discard')).toBeNull();
      expect(screen.queryByTestId('recommended-discard-badge')).toBeNull();
      expect(screen.queryByTestId('hand-guide-banner')).toBeNull();
    });
  });
});
