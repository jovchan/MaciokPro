import React from 'react';
import { Tile, Meld } from '@mahcok/shared';
import { TileView } from './TileView.js';

export interface HandViewProps {
  tiles: Tile[];
  melds?: Meld[];
  selectedTileId?: string | null;
  onSelectTile?: (tile: Tile) => void;
  onDiscardTile?: (tile: Tile) => void;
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
  isPlayerTurn = false,
  disabled = false,
  drawnTileId = null,
  className = '',
}) => {
  // Determine if there is a separated drawn tile
  let baseTiles = [...tiles];
  let drawnTile: Tile | null = null;

  if (drawnTileId) {
    const idx = baseTiles.findIndex((t) => t.id === drawnTileId);
    if (idx !== -1) {
      drawnTile = baseTiles[idx];
      baseTiles.splice(idx, 1);
    }
  } else if (isPlayerTurn && tiles.length % 3 === 2 && tiles.length > 0) {
    // Standard drawn turn: last tile is newly drawn
    drawnTile = baseTiles[baseTiles.length - 1];
    baseTiles = baseTiles.slice(0, baseTiles.length - 1);
  }

  const handleTileClick = (tile: Tile) => {
    if (disabled) return;

    if (selectedTileId === tile.id) {
      // Second tap on already selected tile discards if it's player turn
      if (isPlayerTurn && onDiscardTile) {
        onDiscardTile(tile);
      }
    } else {
      onSelectTile?.(tile);
    }
  };

  const selectedTile = tiles.find((t) => t.id === selectedTileId);

  return (
    <div
      role="region"
      aria-label="Player Hand"
      className={`hand-container flex flex-col items-center select-none ${className}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '6px',
        width: '100%',
        maxWidth: '100%',
        padding: '4px 8px',
      }}
    >
      {/* Action Prompt / Discard Button if a tile is selected */}
      {isPlayerTurn && selectedTile && onDiscardTile && (
        <div style={{ marginBottom: 2 }} className="animate-fade-in">
          <button
            type="button"
            aria-label={`Discard ${selectedTile.suit} ${selectedTile.value}`}
            onClick={() => onDiscardTile(selectedTile)}
            style={{
              padding: '4px 14px',
              borderRadius: '20px',
              backgroundColor: '#dc2626',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: 800,
              border: '2px solid #fca5a5',
              boxShadow: '0 4px 10px rgba(220, 38, 38, 0.4)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <span>🗑️ Discard</span>
            <span style={{ opacity: 0.9 }}>
              ({selectedTile.suit} {String(selectedTile.value)})
            </span>
          </button>
        </div>
      )}

      {/* Rack Row containing Exposed Melds and Concealed Tiles */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          flexWrap: 'nowrap',
          overflow: 'hidden',
          maxWidth: '100%',
          paddingTop: '10px',
          paddingBottom: '2px',
        }}
      >
        {/* Exposed Melds (Grouped) */}
        {melds.length > 0 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              gap: '8px',
              marginRight: '16px',
              paddingRight: '12px',
              borderRight: '2px dashed rgba(255, 255, 255, 0.2)',
            }}
          >
            {melds.map((meld, meldIdx) => (
              <div
                key={meldIdx}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  backgroundColor: 'rgba(0, 0, 0, 0.25)',
                  padding: '3px 4px',
                  borderRadius: '6px',
                }}
              >
                <span
                  style={{
                    fontSize: '9px',
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    color: '#94a3b8',
                    letterSpacing: '0.05em',
                    marginBottom: '2px',
                  }}
                >
                  {meld.type}
                </span>
                <div style={{ display: 'flex', gap: '1px' }}>
                  {meld.tiles.map((tile) => (
                    <TileView key={tile.id} tile={tile} size="sm" asDiv={true} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Concealed Tiles */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: '3px',
          }}
        >
          {baseTiles.map((tile) => (
            <TileView
              key={tile.id}
              tile={tile}
              isSelected={selectedTileId === tile.id}
              onClick={() => handleTileClick(tile)}
              disabled={disabled}
              size="md"
              className="hand-rack-tile"
            />
          ))}

          {/* Newly Drawn Tile (Separated) */}
          {drawnTile && (
            <div
              data-testid="drawn-tile-slot"
              style={{
                marginLeft: '12px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
              }}
            >
              <TileView
                key={drawnTile.id}
                tile={drawnTile}
                isSelected={selectedTileId === drawnTile.id}
                onClick={() => handleTileClick(drawnTile)}
                disabled={disabled}
                size="md"
                className="hand-rack-tile"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
