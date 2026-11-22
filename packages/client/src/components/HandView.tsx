import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Tile, Meld } from '@mahcok/shared';
import { TileView } from './TileView.js';

export interface HandViewProps {
  tiles: Tile[];
  melds?: Meld[];
  selectedTileId?: string | null;
  onSelectTile?: (tile: Tile) => void;
  onDiscardTile?: (tile: Tile) => void;
  onReorderTiles?: (newTiles: Tile[]) => void;
  isPlayerTurn?: boolean;
  disabled?: boolean;
  drawnTileId?: string | null;
  className?: string;
}

export const HandView: React.FC<HandViewProps> = ({
  tiles = [],
  melds = [],
  selectedTileId = null,
  onSelectTile,
  onDiscardTile,
  onReorderTiles,
  isPlayerTurn = false,
  disabled = false,
  drawnTileId = null,
  className = '',
}) => {
  const [orderedTiles, setOrderedTiles] = useState<Tile[]>(tiles);
  const [draggedTileId, setDraggedTileId] = useState<string | null>(null);
  const prevPropTilesRef = useRef<Tile[]>(tiles);
  const handRackRef = useRef<HTMLDivElement | null>(null);
  const dragDropHandledRef = useRef(false);

  // Sync orderedTiles when tiles prop changes (e.g. tile drawn, discarded, or external reorder)
  useEffect(() => {
    if (tiles === prevPropTilesRef.current) return;

    setOrderedTiles((prev) => {
      const prevIds = prev.map((t) => t.id);
      const newIds = tiles.map((t) => t.id);

      // If lengths and IDs are completely identical to prev, check if parent deliberately passed a new order
      if (prevIds.length === newIds.length && prevIds.every((id) => newIds.includes(id))) {
        const prevPropIds = prevPropTilesRef.current.map((t) => t.id);
        const parentChangedOrder = newIds.some((id, idx) => prevPropIds[idx] !== id);
        if (parentChangedOrder) {
          prevPropTilesRef.current = tiles;
          return tiles;
        }
        const tileMap = new Map(tiles.map((t) => [t.id, t]));
        prevPropTilesRef.current = tiles;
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

      prevPropTilesRef.current = tiles;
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
    if (disabled) return;
    onSelectTile?.(tile);
  };

  // HTML5 Drag and drop handlers
  const handleDragStart = (e: React.DragEvent, tile: Tile) => {
    if (disabled) return;
    dragDropHandledRef.current = false;
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', tile.id);
      e.dataTransfer.setData('application/json', JSON.stringify({ tileId: tile.id }));
    }
    setDraggedTileId(tile.id);
  };

  const handleDragOver = (e: React.DragEvent, tile: Tile) => {
    if (disabled) return;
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
    if (disabled) return;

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
    if (disabled) return;
    const touch = e.touches[0];
    touchStartPos.current = { x: touch.clientX, y: touch.clientY };
    touchTileRef.current = tile;
    isTouchDraggingRef.current = false;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartPos.current || !touchTileRef.current || disabled) return;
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

    if (!wasDragging || !startTile || disabled) {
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
        draggable={!disabled}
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
          cursor: disabled ? 'default' : 'grab',
          opacity: isDragging ? 0.4 : 1,
          touchAction: 'none',
          userSelect: 'none',
        }}
      >
        <TileView
          tile={tile}
          isSelected={selectedTileId === tile.id}
          onClick={() => handleTileClick(tile)}
          disabled={disabled}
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
  );
};
