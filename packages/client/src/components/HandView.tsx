import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Tile, Meld, sortTiles } from '@mahcok/shared';
import { TileView } from './TileView.js';

export interface HandViewProps {
  tiles: Tile[];
  melds?: Meld[];
  selectedTileId?: string | null;
  onSelectTile?: (tile: Tile) => void;
  onDiscardTile?: (tile: Tile) => void;
  onReorderTiles?: (newTiles: Tile[]) => void;
  onArrangeHand?: () => void;
  isPlayerTurn?: boolean;
  disabled?: boolean;
  drawnTileId?: string | null;
  className?: string;
  isSpectator?: boolean;
}

/**
 * Circular Swap SVG Icon: Two curved arrows forming a circle with squares at their tails
 */
const ArrangeIcon: React.FC<{ size?: number; className?: string }> = ({ size = 18, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 800 800"
    fill="currentColor"
    className={className}
    aria-hidden="true"
    style={{ display: 'block' }}
  >
    <path
      fillRule="evenodd"
      d="M 726 463 L 719 456 L 712 452 L 703 450 L 529 450 L 513 456 L 505 465 L 500 478 L 500 656 L 503 665 L 513 676 L 498 683 L 473 691 L 430 699 L 384 700 L 363 698 L 334 693 L 291 680 L 264 668 L 229 647 L 201 625 L 176 600 L 254 599 L 270 592 L 278 583 L 281 577 L 283 564 L 281 555 L 276 546 L 269 539 L 261 535 L 252 533 L 98 533 L 88 535 L 79 540 L 74 545 L 69 553 L 67 560 L 68 726 L 74 737 L 79 742 L 93 749 L 106 749 L 122 741 L 127 735 L 132 723 L 133 651 L 160 677 L 188 699 L 214 716 L 247 733 L 276 745 L 318 757 L 351 763 L 388 766 L 429 765 L 447 763 L 480 757 L 527 743 L 553 732 L 587 714 L 614 696 L 631 682 L 706 682 L 712 680 L 723 673 L 727 668 L 732 656 L 732 476 Z M 567 516 L 667 517 L 666 617 L 566 616 Z"
    />
    <path
      fillRule="evenodd"
      d="M 731 73 L 725 62 L 720 57 L 706 50 L 689 51 L 677 58 L 672 64 L 667 76 L 666 148 L 639 122 L 623 109 L 581 81 L 556 68 L 525 55 L 476 41 L 428 34 L 389 33 L 360 35 L 338 38 L 299 47 L 254 63 L 218 81 L 188 100 L 160 122 L 131 150 L 96 150 L 87 152 L 80 156 L 71 166 L 67 176 L 68 360 L 76 373 L 81 377 L 93 382 L 273 382 L 286 376 L 296 364 L 299 354 L 299 178 L 297 171 L 291 161 L 286 156 L 278 152 L 270 150 L 235 149 L 259 134 L 291 119 L 322 109 L 355 102 L 385 99 L 415 99 L 450 103 L 484 111 L 520 124 L 546 137 L 570 152 L 598 174 L 623 199 L 545 200 L 529 207 L 521 216 L 516 230 L 518 244 L 523 253 L 530 260 L 538 264 L 547 266 L 702 266 L 711 264 L 720 259 L 725 254 L 732 240 Z M 133 216 L 233 217 L 232 317 L 132 316 Z"
    />
  </svg>
);

export const HandView: React.FC<HandViewProps> = ({
  tiles = [],
  melds = [],
  selectedTileId = null,
  onSelectTile,
  onDiscardTile,
  onReorderTiles,
  onArrangeHand,
  isPlayerTurn = false,
  disabled = false,
  drawnTileId = null,
  className = '',
  isSpectator = false,
}) => {
  const isEffectiveDisabled = disabled || isSpectator;
  const [orderedTiles, setOrderedTiles] = useState<Tile[]>(tiles);
  const [draggedTileId, setDraggedTileId] = useState<string | null>(null);
  const prevPropTilesRef = useRef<Tile[]>(tiles);
  const handRackRef = useRef<HTMLDivElement | null>(null);
  const dragDropHandledRef = useRef(false);

  // Sync orderedTiles when tiles prop changes (e.g. tile drawn, discarded, or external reorder)
  useEffect(() => {
    const prevPropTiles = prevPropTilesRef.current;
    if (tiles === prevPropTiles) return;
    prevPropTilesRef.current = tiles;

    setOrderedTiles((prev) => {
      const prevIds = prev.map((t) => t.id);
      const newIds = tiles.map((t) => t.id);

      // If lengths and IDs are completely identical to prev, check if parent deliberately passed a new order
      if (prevIds.length === newIds.length && prevIds.every((id) => newIds.includes(id))) {
        const prevPropIds = prevPropTiles.map((t) => t.id);
        const parentChangedOrder = newIds.some((id, idx) => prevPropIds[idx] !== id);
        if (parentChangedOrder) {
          return tiles;
        }
        const tileMap = new Map(tiles.map((t) => [t.id, t]));
        return prev.map((t) => tileMap.get(t.id) || t);
      }

      // Reconcile additions and removals
      const tileMap = new Map(tiles.map((t) => [t.id, t]));
      const next: Tile[] = [];
      const handled = new Set<string>();

      for (const t of prev) {
        const fresh = tileMap.get(t.id);
        if (fresh) {
          next.push(fresh);
          handled.add(t.id);
        }
      }

      for (const t of tiles) {
        if (!handled.has(t.id)) {
          next.push(t);
        }
      }

      return next;
    });
  }, [tiles]);

  const reorderTiles = useCallback(
    (sourceId: string, targetId: string) => {
      if (sourceId === targetId) return;

      const sourceIdx = orderedTiles.findIndex((t) => t.id === sourceId);
      const targetIdx = orderedTiles.findIndex((t) => t.id === targetId);
      if (sourceIdx === -1 || targetIdx === -1) return;

      const next = [...orderedTiles];
      const [moved] = next.splice(sourceIdx, 1);
      next.splice(targetIdx, 0, moved);

      setOrderedTiles(next);
      onReorderTiles?.(next);
    },
    [orderedTiles, onReorderTiles]
  );

  // Tile click handler: clicking selected tile toggles or keeps selection, NEVER discards
  const handleTileClick = (tile: Tile) => {
    if (isEffectiveDisabled) return;
    onSelectTile?.(tile);
  };

  // HTML5 Drag and drop handlers
  const handleDragStart = (e: React.DragEvent, tile: Tile) => {
    if (isEffectiveDisabled) return;
    dragDropHandledRef.current = false;
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', tile.id);
      e.dataTransfer.setData('application/json', JSON.stringify({ tileId: tile.id }));
    }
    setDraggedTileId(tile.id);
  };

  const handleDragOver = (e: React.DragEvent, tile: Tile) => {
    if (isEffectiveDisabled) return;
    e.preventDefault();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'move';
    }
  };

  const handleDrop = (e: React.DragEvent, targetTile: Tile) => {
    e.preventDefault();
    e.stopPropagation();
    dragDropHandledRef.current = true;
    const sourceId = e.dataTransfer?.getData('text/plain') || draggedTileId;
    if (sourceId && sourceId !== targetTile.id) {
      reorderTiles(sourceId, targetTile.id);
    }
    setDraggedTileId(null);
  };

  const handleDragEnd = (e: React.DragEvent, tile: Tile) => {
    setDraggedTileId(null);
    if (isEffectiveDisabled) return;

    // Guard against duplicate discard: if a drop target (like table center dropzone or tile) already handled it
    // In HTML5, when a drop zone handles the drop, dropEffect is 'move' (or not 'none')
    if (dragDropHandledRef.current) return;
    if (e.dataTransfer && e.dataTransfer.dropEffect !== 'none') return;

    // Check drag-end discard: if dropped outside the hand rack bounding box
    if (isPlayerTurn && onDiscardTile) {
      const rackEl = handRackRef.current;
      if (rackEl) {
        const rect = rackEl.getBoundingClientRect();
        if (
          e.clientY !== 0 &&
          (e.clientY < rect.top - 10 ||
            e.clientY > rect.bottom + 10 ||
            e.clientX < rect.left - 10 ||
            e.clientX > rect.right + 10)
        ) {
          dragDropHandledRef.current = true;
          onDiscardTile(tile);
        }
      }
    }
  };

  // Touch handlers for mobile drag-and-drop
  const touchStartPos = useRef<{ x: number; y: number } | null>(null);
  const touchTileRef = useRef<Tile | null>(null);
  const isTouchDraggingRef = useRef(false);

  const handleTouchStart = (e: React.TouchEvent, tile: Tile) => {
    if (isEffectiveDisabled) return;
    const touch = e.touches[0];
    touchStartPos.current = { x: touch.clientX, y: touch.clientY };
    touchTileRef.current = tile;
    isTouchDraggingRef.current = false;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartPos.current || !touchTileRef.current || isEffectiveDisabled) return;
    const touch = e.touches[0];
    const dx = touch.clientX - touchStartPos.current.x;
    const dy = touch.clientY - touchStartPos.current.y;
    if (Math.hypot(dx, dy) > 10) {
      if (!isTouchDraggingRef.current) {
        isTouchDraggingRef.current = true;
        setDraggedTileId(touchTileRef.current.id);
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const startTile = touchTileRef.current;
    const wasDragging = isTouchDraggingRef.current;
    touchStartPos.current = null;
    touchTileRef.current = null;
    isTouchDraggingRef.current = false;
    setDraggedTileId(null);

    if (!wasDragging || !startTile || isEffectiveDisabled) {
      return;
    }

    e.preventDefault();
    const touch = e.changedTouches[0];
    const targetElement =
      typeof document.elementFromPoint === 'function'
        ? document.elementFromPoint(touch.clientX, touch.clientY)
        : null;

    if (!targetElement) return;

    // Drop on another hand tile for reordering
    const tileWrapper = targetElement.closest('[data-tile-id]') as HTMLElement | null;
    if (tileWrapper) {
      const targetTileId = tileWrapper.getAttribute('data-tile-id');
      if (targetTileId && targetTileId !== startTile.id) {
        reorderTiles(startTile.id, targetTileId);
        return;
      }
    }

    // Drop outside the hand rack (e.g. up into table) -> discard
    const isInsideRack = handRackRef.current?.contains(targetElement);
    if (!isInsideRack) {
      if (isPlayerTurn && onDiscardTile) {
        onDiscardTile(startTile);
      }
    }
  };

  // Separate newly drawn tile if applicable
  let baseTiles = [...orderedTiles];
  let drawnTile: Tile | null = null;

  if (drawnTileId) {
    const idx = baseTiles.findIndex((t) => t.id === drawnTileId);
    if (idx !== -1) {
      drawnTile = baseTiles[idx];
      baseTiles.splice(idx, 1);
    }
  } else if (isPlayerTurn && orderedTiles.length % 3 === 2 && orderedTiles.length > 0) {
    drawnTile = baseTiles[baseTiles.length - 1];
    baseTiles = baseTiles.slice(0, baseTiles.length - 1);
  }

  const handleArrange = () => {
    if (isEffectiveDisabled) return;
    const sortedBase = sortTiles(baseTiles);
    const nextOrder = drawnTile ? [...sortedBase, drawnTile] : sortedBase;
    setOrderedTiles(nextOrder);
    onReorderTiles?.(nextOrder);
    onArrangeHand?.();
  };

  // Split concealed tiles into 2 balanced rows for responsive mobile stacking
  const totalConcealed = baseTiles.length + (drawnTile ? 1 : 0);
  const row1Count = Math.ceil(totalConcealed / 2);
  const row1Tiles = baseTiles.slice(0, row1Count);
  const row2Tiles = baseTiles.slice(row1Count);

  const renderTileItem = (tile: Tile) => {
    const isDragging = draggedTileId === tile.id;
    return (
      <div
        key={tile.id}
        data-testid={`hand-tile-${tile.id}`}
        data-tile-id={tile.id}
        draggable={!isEffectiveDisabled}
        onDragStart={(e) => handleDragStart(e, tile)}
        onDragOver={(e) => handleDragOver(e, tile)}
        onDrop={(e) => handleDrop(e, tile)}
        onDragEnd={(e) => handleDragEnd(e, tile)}
        onTouchStart={(e) => handleTouchStart(e, tile)}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className={`hand-tile-wrapper ${isDragging ? 'opacity-40' : ''}`}
        style={{
          display: 'inline-flex',
          alignItems: 'flex-end',
          cursor: isEffectiveDisabled ? 'default' : 'grab',
          opacity: isDragging ? 0.4 : 1,
          touchAction: 'none',
          userSelect: 'none',
        }}
      >
        <TileView
          tile={tile}
          isSelected={selectedTileId === tile.id}
          onClick={() => handleTileClick(tile)}
          disabled={isEffectiveDisabled}
          size="md"
          className="hand-rack-tile"
        />
      </div>
    );
  };

  return (
    <div
      role="region"
      aria-label="Player Hand"
      className={`hand-container flex flex-col items-center select-none ${className}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '4px',
        width: '100%',
        maxWidth: '100%',
        padding: '2px 6px',
      }}
    >
      {/* Rack Container containing Exposed Melds and Concealed Tiles */}
      <div ref={handRackRef} className="hand-rack-wrapper">
        {/* Exposed Melds (Grouped) */}
        {melds.length > 0 && (
          <div className="hand-melds-group">
            {melds.map((meld, meldIdx) => (
              <div key={meldIdx} className="hand-meld-item">
                <span className="hand-meld-label">{meld.type}</span>
                <div style={{ display: 'flex', gap: '1px' }}>
                  {meld.tiles.map((tile) => (
                    <TileView key={tile.id} tile={tile} size="sm" asDiv={true} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Concealed Tiles Section with Arrange Button to its Left */}
        <div className="hand-tiles-area">
          {/* Auto-Sort Arrange Button */}
          <button
            type="button"
            data-testid="arrange-hand-btn"
            aria-label="Arrange Hand"
            title="Arrange Hand"
            onClick={handleArrange}
            disabled={isEffectiveDisabled}
            className="hand-arrange-btn"
          >
            <ArrangeIcon size={18} />
          </button>

          {/* Concealed Tiles (2 Stacked Rows on Mobile, 1 Row on Desktop) */}
          <div className="hand-concealed-rows">
            {/* Row 1 (Top Row on mobile) */}
            <div className="hand-tiles-row hand-tiles-row-1">
              {row1Tiles.map(renderTileItem)}
            </div>

            {/* Row 2 (Bottom Row on mobile) */}
            <div className="hand-tiles-row hand-tiles-row-2">
              {row2Tiles.map(renderTileItem)}

              {/* Newly Drawn Tile (Separated) */}
              {drawnTile && (
                <div data-testid="drawn-tile-slot" className="hand-drawn-tile-slot">
                  {renderTileItem(drawnTile)}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
