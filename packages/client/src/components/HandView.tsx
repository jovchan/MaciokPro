import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Tile, Meld, sortTiles } from '@mahcok/shared';
import { TileView } from './TileView.js';
import { Language, t } from '../i18n/translations.js';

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
  showArrangeHint?: boolean;
  recommendedDiscardTileId?: string | null;
  hintBannerText?: string | null;
  language?: Language;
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

function getReorderedTiles(tiles: Tile[], sourceId: string, targetIdx: number): Tile[] {
  const sourceIdx = tiles.findIndex((t) => t.id === sourceId);
  if (sourceIdx === -1) return tiles;
  const next = [...tiles];
  const [moved] = next.splice(sourceIdx, 1);
  const clampedTargetIdx = Math.max(0, Math.min(targetIdx, next.length));
  next.splice(clampedTargetIdx, 0, moved);
  return next;
}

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
  showArrangeHint = false,
  recommendedDiscardTileId = null,
  hintBannerText = null,
  language = 'en',
}) => {
  const isEffectiveDisabled = disabled || isSpectator;
  const [orderedTiles, setOrderedTiles] = useState<Tile[]>(tiles);
  const [draggedTileId, setDraggedTileId] = useState<string | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [touchDragState, setTouchDragState] = useState<{
    tile: Tile;
    x: number;
    y: number;
    isDiscardReady: boolean;
  } | null>(null);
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

  const handleDragOver = (e: React.DragEvent, tile: Tile, index: number) => {
    if (isEffectiveDisabled) return;
    e.preventDefault();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'move';
    }
    if (draggedTileId && draggedTileId !== tile.id) {
      setHoverIndex(index);
    }
  };

  const handleDrop = (e: React.DragEvent, targetTile?: Tile, targetIndex?: number) => {
    e.preventDefault();
    e.stopPropagation();
    dragDropHandledRef.current = true;
    const sourceId = e.dataTransfer?.getData('text/plain') || draggedTileId;

    if (sourceId) {
      let targetIdx = hoverIndex;
      if (targetIdx === null && targetTile) {
        targetIdx = orderedTiles.findIndex((t) => t.id === targetTile.id);
      }
      if (targetIdx === null && typeof targetIndex === 'number') {
        targetIdx = targetIndex;
      }

      if (targetIdx !== null && targetIdx !== -1) {
        const sourceIdx = orderedTiles.findIndex((t) => t.id === sourceId);
        if (sourceIdx !== -1 && sourceIdx !== targetIdx) {
          const next = getReorderedTiles(orderedTiles, sourceId, targetIdx);
          setOrderedTiles(next);
          onReorderTiles?.(next);
        }
      }
    }

    setDraggedTileId(null);
    setHoverIndex(null);
  };

  const handleDragEnd = (e: React.DragEvent, tile: Tile) => {
    setDraggedTileId(null);
    setHoverIndex(null);
    if (isEffectiveDisabled) return;

    // Guard against duplicate discard: if a drop target (like table center dropzone or tile) already handled it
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
  const hoverIndexRef = useRef<number | null>(null);
  const isTouchDiscardReadyRef = useRef(false);
  const activeTouchCleanupRef = useRef<(() => void) | null>(null);
  const touchMoveHandlerRef = useRef<(e: TouchEvent | React.TouchEvent) => void>(() => {});
  const touchEndHandlerRef = useRef<(e: TouchEvent | React.TouchEvent) => void>(() => {});
  const touchCancelHandlerRef = useRef<() => void>(() => {});

  // Attach non-passive touchmove listener to prevent mobile viewport scrolling during active drag
  useEffect(() => {
    const rackEl = handRackRef.current;
    if (!rackEl) return;
    const handleNativeTouchMove = (e: TouchEvent) => {
      if (isTouchDraggingRef.current && e.cancelable) {
        e.preventDefault();
      }
    };
    rackEl.addEventListener('touchmove', handleNativeTouchMove, { passive: false });
    return () => {
      rackEl.removeEventListener('touchmove', handleNativeTouchMove);
      activeTouchCleanupRef.current?.();
      activeTouchCleanupRef.current = null;
    };
  }, []);

  const isElementOutsideRack = (el: Element | null): boolean => {
    if (!el) return false;
    if (handRackRef.current?.contains(el)) return false;
    // Guard against detached tile wrappers in tests when a tile shifts rows/slots mid-drag
    if (!el.isConnected && el.closest('[data-tile-id]')) return false;
    return true;
  };

  const handleTouchMove = (e: TouchEvent | React.TouchEvent) => {
    if (!touchStartPos.current || !touchTileRef.current || isEffectiveDisabled) return;
    const touch = e.touches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartPos.current.x;
    const dy = touch.clientY - touchStartPos.current.y;
    if (isTouchDraggingRef.current || Math.hypot(dx, dy) > 10) {
      if (e.cancelable) {
        e.preventDefault();
      }
      if (!isTouchDraggingRef.current) {
        isTouchDraggingRef.current = true;
        setDraggedTileId(touchTileRef.current.id);
      }

      const rackRect = handRackRef.current?.getBoundingClientRect();
      const hasValidRackRect = Boolean(rackRect && (rackRect.width > 0 || rackRect.height > 0));
      const elem =
        typeof document.elementFromPoint === 'function'
          ? document.elementFromPoint(touch.clientX, touch.clientY)
          : null;

      const isAboveOrOutsideRack =
        hasValidRackRect && rackRect
          ? touch.clientY < rackRect.top - 12 ||
            touch.clientY > rackRect.bottom + 12 ||
            touch.clientX < rackRect.left - 12 ||
            touch.clientX > rackRect.right + 12
          : isElementOutsideRack(elem);

      if (isAboveOrOutsideRack) {
        hoverIndexRef.current = null;
        setHoverIndex(null);
        isTouchDiscardReadyRef.current = true;
        setTouchDragState({
          tile: touchTileRef.current,
          x: touch.clientX,
          y: touch.clientY,
          isDiscardReady: true,
        });
      } else {
        isTouchDiscardReadyRef.current = false;
        setTouchDragState({
          tile: touchTileRef.current,
          x: touch.clientX,
          y: touch.clientY,
          isDiscardReady: false,
        });

        if (elem) {
          const tileWrapper = elem.closest('[data-tile-id]') as HTMLElement | null;
          if (tileWrapper) {
            const hoveredId = tileWrapper.getAttribute('data-tile-id');
            if (hoveredId && hoveredId !== touchTileRef.current.id) {
              const displayIdxAttr = tileWrapper.getAttribute('data-display-index');
              const parsedIdx = displayIdxAttr !== null ? Number(displayIdxAttr) : -1;
              const targetIdx =
                !Number.isNaN(parsedIdx) && parsedIdx >= 0
                  ? parsedIdx
                  : orderedTiles.findIndex((t) => t.id === hoveredId);
              if (targetIdx !== -1) {
                hoverIndexRef.current = targetIdx;
                setHoverIndex(targetIdx);
              }
            }
          }
        }
      }
    }
  };

  const handleTouchCancel = () => {
    activeTouchCleanupRef.current?.();
    activeTouchCleanupRef.current = null;
    touchStartPos.current = null;
    touchTileRef.current = null;
    isTouchDraggingRef.current = false;
    hoverIndexRef.current = null;
    isTouchDiscardReadyRef.current = false;
    setDraggedTileId(null);
    setHoverIndex(null);
    setTouchDragState(null);
  };

  const handleTouchEnd = (e: TouchEvent | React.TouchEvent) => {
    activeTouchCleanupRef.current?.();
    activeTouchCleanupRef.current = null;
    const startTile = touchTileRef.current;
    const wasDragging = isTouchDraggingRef.current;
    const currentHoverIdx = hoverIndexRef.current ?? hoverIndex;
    const wasDiscardReady = isTouchDiscardReadyRef.current;
    touchStartPos.current = null;
    touchTileRef.current = null;
    isTouchDraggingRef.current = false;
    hoverIndexRef.current = null;
    isTouchDiscardReadyRef.current = false;
    setDraggedTileId(null);
    setHoverIndex(null);
    setTouchDragState(null);

    if (!wasDragging || !startTile || isEffectiveDisabled) {
      return;
    }

    if (e.cancelable) {
      e.preventDefault();
    }
    const touch = e.changedTouches[0];
    if (!touch) return;
    const rackRect = handRackRef.current?.getBoundingClientRect();
    const hasValidRackRect = Boolean(rackRect && (rackRect.width > 0 || rackRect.height > 0));
    const targetElement =
      typeof document.elementFromPoint === 'function'
        ? document.elementFromPoint(touch.clientX, touch.clientY)
        : null;

    const isOutsideRack =
      hasValidRackRect && rackRect
        ? touch.clientY < rackRect.top - 10 ||
          touch.clientY > rackRect.bottom + 10 ||
          touch.clientX < rackRect.left - 10 ||
          touch.clientX > rackRect.right + 10
        : isElementOutsideRack(targetElement);

    // 1. Check discard FIRST: release outside rack or in discard-ready state never reorders
    if (isOutsideRack || wasDiscardReady) {
      if (isPlayerTurn && onDiscardTile) {
        onDiscardTile(startTile);
      }
      return;
    }

    // 2. Check active hoverIndex SECOND
    if (currentHoverIdx !== null) {
      const sourceIdx = orderedTiles.findIndex((t) => t.id === startTile.id);
      if (sourceIdx !== -1 && sourceIdx !== currentHoverIdx) {
        const next = getReorderedTiles(orderedTiles, startTile.id, currentHoverIdx);
        setOrderedTiles(next);
        onReorderTiles?.(next);
      }
      return;
    }

    // 3. Fallback tile drop only when currentHoverIdx is null
    if (targetElement) {
      const tileWrapper = targetElement.closest('[data-tile-id]') as HTMLElement | null;
      if (tileWrapper) {
        const targetTileId = tileWrapper.getAttribute('data-tile-id');
        if (targetTileId && targetTileId !== startTile.id) {
          reorderTiles(startTile.id, targetTileId);
        }
      }
    }
  };

  touchMoveHandlerRef.current = handleTouchMove;
  touchEndHandlerRef.current = handleTouchEnd;
  touchCancelHandlerRef.current = handleTouchCancel;

  const handleTouchStart = (e: React.TouchEvent, tile: Tile) => {
    if (isEffectiveDisabled) return;
    if (isTouchDraggingRef.current && e.touches.length > 1) return;
    if (activeTouchCleanupRef.current) {
      activeTouchCleanupRef.current();
      activeTouchCleanupRef.current = null;
      setDraggedTileId(null);
      setHoverIndex(null);
      setTouchDragState(null);
    }

    const touch = e.touches[0];
    if (!touch) return;
    touchStartPos.current = { x: touch.clientX, y: touch.clientY };
    touchTileRef.current = tile;
    isTouchDraggingRef.current = false;
    hoverIndexRef.current = null;
    isTouchDiscardReadyRef.current = false;

    // Bind move/end/cancel directly to the actual touchstart target (e.g. inner tile button)
    // so replacing TileView with the placeholder or moving across rows never drops the gesture.
    const targetEl: EventTarget =
      e.target instanceof EventTarget ? e.target : e.currentTarget;
    const onNativeMove: EventListener = (ev) => touchMoveHandlerRef.current(ev as TouchEvent);
    const onNativeEnd: EventListener = (ev) => touchEndHandlerRef.current(ev as TouchEvent);
    const onNativeCancel: EventListener = () => touchCancelHandlerRef.current();

    targetEl.addEventListener('touchmove', onNativeMove, { passive: false });
    targetEl.addEventListener('touchend', onNativeEnd);
    targetEl.addEventListener('touchcancel', onNativeCancel);

    activeTouchCleanupRef.current = () => {
      targetEl.removeEventListener('touchmove', onNativeMove);
      targetEl.removeEventListener('touchend', onNativeEnd);
      targetEl.removeEventListener('touchcancel', onNativeCancel);
    };
  };

  // Newly drawn tile logic:
  // Only isolate into drawn-tile-slot if it is currently at the end of orderedTiles
  // and no active drag-and-drop preview is occurring
  const effectiveDrawnTileId =
    drawnTileId ||
    (isPlayerTurn && orderedTiles.length % 3 === 2 && orderedTiles.length > 0
      ? orderedTiles[orderedTiles.length - 1]?.id
      : null);

  const isDrawnTileAtEnd = Boolean(
    effectiveDrawnTileId &&
      orderedTiles.length > 0 &&
      orderedTiles[orderedTiles.length - 1].id === effectiveDrawnTileId &&
      draggedTileId === null
  );

  const handleArrange = () => {
    if (isEffectiveDisabled) return;
    if (isDrawnTileAtEnd && orderedTiles.length > 1) {
      const base = orderedTiles.slice(0, -1);
      const sortedBase = sortTiles(base);
      const nextOrder = [...sortedBase, orderedTiles[orderedTiles.length - 1]];
      setOrderedTiles(nextOrder);
      onReorderTiles?.(nextOrder);
    } else {
      const nextOrder = sortTiles(orderedTiles);
      setOrderedTiles(nextOrder);
      onReorderTiles?.(nextOrder);
    }
    onArrangeHand?.();
  };

  // Preview tiles when dragging
  const displayTiles =
    draggedTileId && hoverIndex !== null
      ? getReorderedTiles(orderedTiles, draggedTileId, hoverIndex)
      : orderedTiles;

  const selectedTile = selectedTileId
    ? orderedTiles.find((t) => t.id === selectedTileId) || tiles.find((t) => t.id === selectedTileId) || null
    : null;

  let row1Tiles: Tile[] = [];
  let row2Tiles: Tile[] = [];
  let drawnTile: Tile | null = null;

  if (isDrawnTileAtEnd) {
    const baseTiles = displayTiles.slice(0, -1);
    drawnTile = displayTiles[displayTiles.length - 1];

    const row1Count = displayTiles.length <= 8 ? baseTiles.length : Math.ceil(displayTiles.length / 2);
    row1Tiles = baseTiles.slice(0, row1Count);
    row2Tiles = baseTiles.slice(row1Count);
  } else {
    const row1Count = displayTiles.length <= 8 ? displayTiles.length : Math.ceil(displayTiles.length / 2);
    row1Tiles = displayTiles.slice(0, row1Count);
    row2Tiles = displayTiles.slice(row1Count);
  }

  const renderTileItem = (tile: Tile, index: number) => {
    const isDragging = draggedTileId === tile.id;
    const isPlaceholderSlot = isDragging && hoverIndex !== null;
    const isSelected = selectedTileId === tile.id;
    const isMatching = Boolean(
      !isSelected &&
        selectedTile &&
        tile.suit === selectedTile.suit &&
        tile.value === selectedTile.value
    );
    const isSameSuit = Boolean(
      !isSelected &&
        !isMatching &&
        selectedTile &&
        tile.suit === selectedTile.suit
    );
    const isRecommendedDiscard = Boolean(
      !isEffectiveDisabled &&
        recommendedDiscardTileId &&
        recommendedDiscardTileId === tile.id
    );

    if (isPlaceholderSlot) {
      return (
        <div
          key={tile.id}
          data-testid={`hand-tile-${tile.id}`}
          data-tile-id={tile.id}
          data-display-index={index}
          data-recommended-discard={isRecommendedDiscard ? 'true' : undefined}
          draggable={!isEffectiveDisabled}
          onDragStart={(e) => handleDragStart(e, tile)}
          onDragOver={(e) => handleDragOver(e, tile, index)}
          onDrop={(e) => handleDrop(e, tile, index)}
          onDragEnd={(e) => handleDragEnd(e, tile)}
          onTouchStart={(e) => handleTouchStart(e, tile)}
          className="hand-tile-wrapper"
          style={{
            position: 'relative',
            display: 'inline-flex',
            alignItems: 'flex-end',
            cursor: isEffectiveDisabled ? 'default' : 'grab',
            touchAction: 'none',
            userSelect: 'none',
          }}
        >
          <div
            data-testid="hand-tile-placeholder"
            className="hand-tile-placeholder"
            style={{
              border: '2px dashed #facc15',
              backgroundColor: 'rgba(250, 204, 21, 0.15)',
              borderRadius: '6px',
              boxSizing: 'border-box',
            }}
          />
        </div>
      );
    }

    return (
      <div
        key={tile.id}
        data-testid={`hand-tile-${tile.id}`}
        data-tile-id={tile.id}
        data-display-index={index}
        data-recommended-discard={isRecommendedDiscard ? 'true' : undefined}
        draggable={!isEffectiveDisabled}
        onDragStart={(e) => handleDragStart(e, tile)}
        onDragOver={(e) => handleDragOver(e, tile, index)}
        onDrop={(e) => handleDrop(e, tile, index)}
        onDragEnd={(e) => handleDragEnd(e, tile)}
        onTouchStart={(e) => handleTouchStart(e, tile)}
        className={`hand-tile-wrapper ${isDragging ? 'opacity-40' : ''} ${
          isRecommendedDiscard ? 'hand-tile-recommended-discard' : ''
        }`.trim()}
        style={{
          position: 'relative',
          display: 'inline-flex',
          alignItems: 'flex-end',
          cursor: isEffectiveDisabled ? 'default' : 'grab',
          opacity: isDragging ? 0.4 : 1,
          touchAction: 'none',
          userSelect: 'none',
        }}
      >
        {isRecommendedDiscard && !isDragging && (
          <span
            data-testid="recommended-discard-badge"
            className="recommended-discard-badge"
            style={{
              position: 'absolute',
              bottom: 'calc(100% + 3px)',
              left: '50%',
              transform: 'translateX(-50%)',
              pointerEvents: 'none',
              backgroundColor: '#112018',
              border: '1px solid rgba(245, 158, 11, 0.75)',
              borderRadius: '4px',
              padding: '1px 5px',
              color: '#fbbf24',
              fontSize: '9px',
              fontWeight: 600,
              lineHeight: 1.15,
              whiteSpace: 'nowrap',
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.45)',
              zIndex: 25,
            }}
          >
            {t(language, 'hints.discardBadge')}
          </span>
        )}
        <TileView
          tile={tile}
          isSelected={isSelected}
          isMatching={isMatching}
          isSameSuit={isSameSuit}
          onClick={() => handleTileClick(tile)}
          disabled={isEffectiveDisabled}
          size="md"
          className="hand-rack-tile"
          style={{ touchAction: 'none' }}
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
      {/* Non-Blocking Hand Guide Banner */}
      {hintBannerText && !isEffectiveDisabled && (
        <div
          data-testid="hand-guide-banner"
          role="status"
          aria-live="polite"
          className="hand-guide-banner"
          style={{
            pointerEvents: 'none',
            backgroundColor: '#112018',
            border: '1px solid rgba(217, 119, 6, 0.35)',
            borderRadius: '6px',
            padding: '3px 10px',
            color: '#fde68a',
            fontSize: '11px',
            fontWeight: 500,
            lineHeight: 1.25,
            textAlign: 'center',
            maxWidth: 'min(96vw, 560px)',
          }}
        >
          {hintBannerText}
        </div>
      )}

      {/* Rack Container containing Exposed Melds and Concealed Tiles */}
      <div
        ref={handRackRef}
        className={`hand-rack-wrapper ${isPlayerTurn ? 'hand-rack-turn-glow' : ''}`.trim()}
        onTouchCancel={handleTouchCancel}
        onDragLeave={(e) => {
          if (!handRackRef.current?.contains(e.relatedTarget as Node)) {
            setHoverIndex(null);
          }
        }}
      >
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
          {/* Auto-Sort Arrange Button with Non-Blocking Tooltip */}
          <div
            className="hand-arrange-wrapper"
            style={{
              position: 'relative',
              display: 'inline-flex',
              alignItems: 'center',
              flexShrink: 0,
            }}
          >
            {showArrangeHint && !isEffectiveDisabled && (
              <div
                data-testid="arrange-hint-tooltip"
                className="arrange-hint-tooltip"
                style={{
                  position: 'absolute',
                  bottom: 'calc(100% + 7px)',
                  left: 0,
                  pointerEvents: 'none',
                  backgroundColor: '#112018',
                  border: '1px solid rgba(217, 119, 6, 0.5)',
                  borderRadius: '6px',
                  padding: '4px 8px',
                  color: '#fef3c7',
                  fontSize: '10px',
                  fontWeight: 500,
                  lineHeight: 1.2,
                  whiteSpace: 'nowrap',
                  boxShadow: '0 4px 10px rgba(0, 0, 0, 0.45)',
                  zIndex: 35,
                }}
              >
                {t(language, 'hints.arrangeTooltip')}
              </div>
            )}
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
          </div>

          {/* Concealed Tiles (2 Stacked Rows on Mobile, 1 Row on Desktop) */}
          <div className="hand-concealed-rows">
            {/* Row 1 (Top Row on mobile) */}
            <div className="hand-tiles-row hand-tiles-row-1">
              {row1Tiles.map((tile, idx) => renderTileItem(tile, idx))}
            </div>

            {/* Row 2 (Bottom Row on mobile) */}
            <div className="hand-tiles-row hand-tiles-row-2">
              {row2Tiles.map((tile, idx) => renderTileItem(tile, row1Tiles.length + idx))}

              {/* Newly Drawn Tile (Separated) */}
              {drawnTile && (
                <div data-testid="drawn-tile-slot" className="hand-drawn-tile-slot">
                  {renderTileItem(drawnTile, orderedTiles.length - 1)}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Floating Touch Drag Avatar */}
      {touchDragState && (
        <div
          data-testid="hand-touch-avatar"
          className={`hand-touch-avatar ${touchDragState.isDiscardReady ? 'avatar-discard-ready' : ''}`.trim()}
          style={{
            left: `${touchDragState.x}px`,
            top: `${touchDragState.y}px`,
          }}
        >
          <TileView tile={touchDragState.tile} size="md" asDiv={true} />
        </div>
      )}
    </div>
  );
};
