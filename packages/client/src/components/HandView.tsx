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

  // Split concealed tiles into 2 balanced rows for responsive mobile stacking
  // (In desktop CSS they remain in 1 continuous row; on mobile <= 640px they stack into 2 rows)
  const totalConcealed = baseTiles.length + (drawnTile ? 1 : 0);
  const row1Count = Math.ceil(totalConcealed / 2);
  const row1Tiles = baseTiles.slice(0, row1Count);
  const row2Tiles = baseTiles.slice(row1Count);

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
      <div className="hand-rack-wrapper">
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
            {row1Tiles.map((tile) => (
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
          </div>

          {/* Row 2 (Bottom Row on mobile) */}
          <div className="hand-tiles-row hand-tiles-row-2">
            {row2Tiles.map((tile) => (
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
              <div data-testid="drawn-tile-slot" className="hand-drawn-tile-slot">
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
    </div>
  );
};
