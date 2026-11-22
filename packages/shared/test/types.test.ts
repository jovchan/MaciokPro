import { describe, it, expect } from 'vitest';
import {
  createTile,
  parseTileId,
  isValidTileId,
  SUITS,
  NUMERIC_SUITS,
  WINDS,
  DRAGONS,
  SpectatorInfo,
  PublicTableState,
  Tile,
} from '../src/types';

describe('Tile Types and Helpers', () => {
  it('creates and parses a valid Tong tile', () => {
    const tile = createTile('tong', 5, 1);
    expect(tile.id).toBe('tong-5-1');
    expect(tile.suit).toBe('tong');
    expect(tile.value).toBe(5);
    expect(tile.index).toBe(1);

    const parsed = parseTileId(tile.id);
    expect(parsed).toEqual(tile);
  });

  it('validates legal tile IDs', () => {
    expect(isValidTileId('tong-1-0')).toBe(true);
    expect(isValidTileId('wind-east-2')).toBe(true);
    expect(isValidTileId('invalid-tile')).toBe(false);
  });

  it('creates and parses Tiao and Wan suited tiles', () => {
    const tiao = createTile('tiao', 9, 3);
    expect(tiao.id).toBe('tiao-9-3');
    expect(tiao.suit).toBe('tiao');
    expect(tiao.value).toBe(9);
    expect(tiao.index).toBe(3);
    expect(parseTileId(tiao.id)).toEqual(tiao);

    const wan = createTile('wan', 1, 0);
    expect(wan.id).toBe('wan-1-0');
    expect(wan.suit).toBe('wan');
    expect(wan.value).toBe(1);
    expect(wan.index).toBe(0);
    expect(parseTileId(wan.id)).toEqual(wan);
  });

  it('creates and parses Wind tiles', () => {
    for (const wind of WINDS) {
      const tile = createTile('wind', wind, 2);
      expect(tile.id).toBe(`wind-${wind}-2`);
      expect(tile.suit).toBe('wind');
      expect(tile.value).toBe(wind);
      expect(tile.index).toBe(2);
      expect(parseTileId(tile.id)).toEqual(tile);
    }
  });

  it('creates and parses Dragon tiles', () => {
    for (const dragon of DRAGONS) {
      const tile = createTile('dragon', dragon, 0);
      expect(tile.id).toBe(`dragon-${dragon}-0`);
      expect(tile.suit).toBe('dragon');
      expect(tile.value).toBe(dragon);
      expect(tile.index).toBe(0);
      expect(parseTileId(tile.id)).toEqual(tile);
    }
  });

  it('defaults index to 0 when not specified', () => {
    const tile = createTile('tong', 3);
    expect(tile.index).toBe(0);
    expect(tile.id).toBe('tong-3-0');
  });

  it('validates legal tile IDs across all suits', () => {
    expect(isValidTileId('tong-1-0')).toBe(true);
    expect(isValidTileId('tong-9-3')).toBe(true);
    expect(isValidTileId('tiao-5-2')).toBe(true);
    expect(isValidTileId('wan-8-1')).toBe(true);
    expect(isValidTileId('wind-east-0')).toBe(true);
    expect(isValidTileId('wind-south-1')).toBe(true);
    expect(isValidTileId('wind-west-2')).toBe(true);
    expect(isValidTileId('wind-north-3')).toBe(true);
    expect(isValidTileId('dragon-red-0')).toBe(true);
    expect(isValidTileId('dragon-green-1')).toBe(true);
    expect(isValidTileId('dragon-white-2')).toBe(true);
  });

  it('rejects invalid tile IDs', () => {
    expect(isValidTileId('tong-0-0')).toBe(false);
    expect(isValidTileId('tong-10-0')).toBe(false);
    expect(isValidTileId('tong-3.5-0')).toBe(false);
    expect(isValidTileId('tong-5--1')).toBe(false);
    expect(isValidTileId('tong-1-')).toBe(false);
    expect(isValidTileId('tong- 1-0')).toBe(false);
    expect(isValidTileId('tong-1- 0')).toBe(false);
    expect(isValidTileId('tong-1-4')).toBe(false);
    expect(isValidTileId('wind-east-4')).toBe(false);
    expect(isValidTileId('wind-center-0')).toBe(false);
    expect(isValidTileId('dragon-yellow-0')).toBe(false);
    expect(isValidTileId('flower-plum-0')).toBe(false);
    expect(isValidTileId('season-spring-0')).toBe(false);
    expect(isValidTileId('')).toBe(false);
    expect(isValidTileId('random-string')).toBe(false);
    expect(isValidTileId('tong-1')).toBe(false);
    expect(isValidTileId('tong-1-0-extra')).toBe(false);
  });

  it('throws when parseTileId is called with an invalid ID', () => {
    expect(() => parseTileId('invalid-tile')).toThrow('Invalid tile ID: invalid-tile');
    expect(() => parseTileId('tong-10-0')).toThrow('Invalid tile ID: tong-10-0');
    expect(() => parseTileId('tong-1-')).toThrow('Invalid tile ID: tong-1-');
    expect(() => parseTileId('')).toThrow('Invalid tile ID: ');
  });

  it('exports standard constant arrays', () => {
    expect(SUITS).toEqual(['tong', 'tiao', 'wan', 'wind', 'dragon']);
    expect(NUMERIC_SUITS).toEqual(['tong', 'tiao', 'wan']);
    expect(WINDS).toEqual(['east', 'south', 'west', 'north']);
    expect(DRAGONS).toEqual(['red', 'green', 'white']);
  });

  it('supports SpectatorInfo and extended PublicTableState fields', () => {
    const spectator: SpectatorInfo = {
      id: 'spec-1',
      nickname: 'Watcher',
      joinedAt: 1700000000000,
    };
    expect(spectator.id).toBe('spec-1');
    expect(spectator.nickname).toBe('Watcher');
    expect(spectator.joinedAt).toBe(1700000000000);

    const openHandsSample: Record<number, Tile[]> = {
      0: [createTile('tong', 1, 0)],
    };

    const state: PublicTableState = {
      roomId: 'ROOM-1',
      mode: '4P',
      status: 'PLAYING',
      dealerSeat: 1,
      hostSeat: 0,
      currentTurnSeat: 0,
      tableWind: 'east',
      wallCount: 70,
      lastDiscard: null,
      lastDiscardSeat: null,
      opponents: [],
      isSpectator: true,
      spectatorQueuePosition: 1,
      openHands: openHandsSample,
    };

    expect(state.hostSeat).toBe(0);
    expect(state.dealerSeat).toBe(1); // decoupled from hostSeat
    expect(state.isSpectator).toBe(true);
    expect(state.spectatorQueuePosition).toBe(1);
    expect(state.openHands).toEqual(openHandsSample);
  });

  it('supports RoomTempo and timer metadata fields on PublicTableState', () => {
    const casualState: PublicTableState = {
      roomId: 'CASUAL-1',
      mode: '4P',
      status: 'PLAYING',
      dealerSeat: 0,
      currentTurnSeat: 0,
      tableWind: 'east',
      wallCount: 60,
      lastDiscard: null,
      lastDiscardSeat: null,
      opponents: [],
      roomTempo: 'casual',
      maxTurnSeconds: 60,
      maxClaimSeconds: 20,
      turnSecondsLeft: 60,
      claimSecondsLeft: 20,
    };
    expect(casualState.roomTempo).toBe('casual');
    expect(casualState.maxTurnSeconds).toBe(60);
    expect(casualState.maxClaimSeconds).toBe(20);

    const fastState: PublicTableState = {
      ...casualState,
      roomId: 'FAST-1',
      roomTempo: 'fast',
      maxTurnSeconds: 30,
      maxClaimSeconds: 10,
    };
    expect(fastState.roomTempo).toBe('fast');
    expect(fastState.maxTurnSeconds).toBe(30);
    expect(fastState.maxClaimSeconds).toBe(10);
  });
});
