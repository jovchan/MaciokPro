// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useLocalGame, LocalGameEngine } from '../src/hooks/useLocalGame';
import { createTile, Tile } from '@mahcok/shared';

describe('useLocalGame Hook', () => {
  it('initializes with idle state', () => {
    const { result } = renderHook(() => useLocalGame({ botDelayMs: 0 }));
    expect(result.current.gameState).toBeNull();
    expect(result.current.isPlayerTurn).toBe(false);
  });

  it('starts a 4P game with human at seat 0 and 3 bots', () => {
    const { result } = renderHook(() => useLocalGame({ nickname: 'Jovia', botDelayMs: 0 }));
    act(() => {
      result.current.startGame('4P');
    });

    expect(result.current.gameState).not.toBeNull();
    expect(result.current.gameState?.mode).toBe('4P');
    expect(result.current.gameState?.status).toBe('PLAYING');
    expect(result.current.gameState?.mySeat).toBe(0);
    expect(result.current.gameState?.opponents).toHaveLength(3);
    expect(result.current.gameState?.opponents.every((o) => o.isBot)).toBe(true);
    expect(result.current.gameState?.myHand).toBeDefined();
    expect(result.current.gameState?.myHand!.length).toBeGreaterThanOrEqual(13);
  });

  it('starts a 3P game with human at seat 0 and 2 bots', () => {
    const { result } = renderHook(() => useLocalGame({ nickname: 'Jovia', botDelayMs: 0 }));
    act(() => {
      result.current.startGame('3P');
    });

    expect(result.current.gameState?.mode).toBe('3P');
    expect(result.current.gameState?.opponents).toHaveLength(2);
  });

  it('allows player to discard a tile when it is player turn', () => {
    const { result } = renderHook(() => useLocalGame({ nickname: 'Jovia', botDelayMs: 0 }));
    act(() => {
      result.current.startGame('4P');
    });

    if (result.current.isPlayerTurn) {
      const tileToDiscard = result.current.gameState!.myHand![0];
      act(() => {
        result.current.discardTile(tileToDiscard.id);
      });

      expect(result.current.gameState?.myHand?.some((t) => t.id === tileToDiscard.id)).toBe(false);
    }
  });

  it('handles claimAction safely', () => {
    const { result } = renderHook(() => useLocalGame({ nickname: 'Jovia', botDelayMs: 0 }));
    act(() => {
      result.current.startGame('4P');
    });

    act(() => {
      result.current.claimAction('pass');
    });
    expect(result.current.gameState).not.toBeNull();
  });

  it('tracks win stats across rounds', () => {
    const { result } = renderHook(() => useLocalGame({ nickname: 'Jovia', botDelayMs: 0 }));
    expect(result.current.winStats).toBeDefined();
    expect(result.current.winStats[0]).toBe(0);
  });

  it('allows resetting game', () => {
    const { result } = renderHook(() => useLocalGame({ nickname: 'Jovia', botDelayMs: 0 }));
    act(() => {
      result.current.startGame('4P');
    });
    expect(result.current.gameState).not.toBeNull();

    act(() => {
      result.current.resetGame();
    });
    expect(result.current.gameState).toBeNull();
  });
});

describe('LocalGameEngine Unit Logic', () => {
  it('detects concealed kongs and draws replacement', () => {
    const engine = new LocalGameEngine({ botDelayMs: 0 });
    engine.startGame('4P');

    // Setup player with 4 matching tiles
    engine.hands[0] = [
      createTile('tong', 1, 0),
      createTile('tong', 1, 1),
      createTile('tong', 1, 2),
      createTile('tong', 1, 3),
      createTile('wan', 2, 0),
    ];
    engine.currentTurnSeat = 0;
    engine.status = 'PLAYING';

    const wallBefore = engine.wall.length;
    const ok = engine.declareConcealedKong(0, createTile('tong', 1, 0));

    expect(ok).toBe(true);
    expect(engine.melds[0]).toHaveLength(1);
    expect(engine.melds[0][0].type).toBe('kong');
    expect(engine.melds[0][0].isConcealed).toBe(true);
    expect(engine.wall.length).toBe(wallBefore - 1);
  });

  it('executes human Pong claim on opponent discard', () => {
    const engine = new LocalGameEngine({ botDelayMs: 0 });
    engine.startGame('4P');

    // Seat 0 has 2 tong 5s
    engine.hands[0] = [createTile('tong', 5, 0), createTile('tong', 5, 1), createTile('tiao', 1, 0)];
    // Seat 1 has arbitrary hand
    engine.hands[1] = [createTile('tong', 5, 2), createTile('wan', 3, 0)];
    engine.currentTurnSeat = 1;
    engine.status = 'PLAYING';

    // Seat 1 discards tong 5
    engine.discardTile(1, 'tong-5-2');

    // Seat 0 should now be in CLAIM_PHASE
    expect(engine.status).toBe('CLAIM_PHASE');
    expect(engine.eligibleClaimants.has(0)).toBe(true);
    expect(engine.eligibleClaimants.get(0)?.canPong).toBe(true);

    // Seat 0 claims Pong
    engine.onClaimAction(0, 'pong');

    expect(engine.status).toBe('PLAYING');
    expect(engine.currentTurnSeat).toBe(0);
    expect(engine.melds[0]).toHaveLength(1);
    expect(engine.melds[0][0].type).toBe('pong');
  });

  it('triggers Auto-Hu when player has winning hand', () => {
    const engine = new LocalGameEngine({ botDelayMs: 0 });
    engine.startGame('4P');

    // Setup complete standard winning hand (4 melds + 1 pair)
    // 1-2-3 tong, 4-5-6 tong, 7-8-9 tong, 1-1-1 tiao, 9-9 tiao
    engine.hands[0] = [
      createTile('tong', 1, 0),
      createTile('tong', 2, 0),
      createTile('tong', 3, 0),
      createTile('tong', 4, 0),
      createTile('tong', 5, 0),
      createTile('tong', 6, 0),
      createTile('tong', 7, 0),
      createTile('tong', 8, 0),
      createTile('tong', 9, 0),
      createTile('tiao', 1, 0),
      createTile('tiao', 1, 1),
      createTile('tiao', 1, 2),
      createTile('tiao', 9, 0),
      createTile('tiao', 9, 1),
    ];
    engine.melds[0] = [];
    engine.currentTurnSeat = 0;
    engine.status = 'PLAYING';

    engine.triggerAutoHu(0);

    expect(engine.status).toBe('ROUND_OVER');
    expect(engine.roundResult?.isDraw).toBe(false);
    expect(engine.roundResult?.winnerSeat).toBe(0);
    expect(engine.roundResult?.isTsumo).toBe(true);
    expect(engine.winStats[0]).toBe(1);
  });

  it('validates chosenTiles in executeChow and rejects invalid claims', () => {
    const engine = new LocalGameEngine({ botDelayMs: 0 });
    engine.startGame('4P');

    // Seat 0 (left of Seat 3) has tong 2 and 3
    engine.hands[0] = [createTile('tong', 2, 0), createTile('tong', 3, 0), createTile('wan', 1, 0)];
    engine.hands[3] = [createTile('tong', 1, 0), createTile('wan', 9, 0)];
    engine.currentTurnSeat = 3;
    engine.status = 'PLAYING';

    // Seat 3 discards tong 1
    engine.discardTile(3, 'tong-1-0');

    expect(engine.status).toBe('CLAIM_PHASE');
    expect(engine.eligibleClaimants.has(0)).toBe(true);
    expect(engine.eligibleClaimants.get(0)?.canChow).toBe(true);

    // Attempt chow with invalid tiles not forming a valid chow
    const invalidTiles = [createTile('wan', 1, 0), createTile('tong', 2, 0)];
    engine.onClaimAction(0, 'chow', invalidTiles);

    // Should remain in claim phase and no melds formed
    expect(engine.melds[0]).toHaveLength(0);
    expect(engine.status).toBe('CLAIM_PHASE');

    // Attempt chow with valid tiles
    const validTiles = [createTile('tong', 2, 0), createTile('tong', 3, 0)];
    engine.onClaimAction(0, 'chow', validTiles);

    expect(engine.melds[0]).toHaveLength(1);
    expect(engine.melds[0][0].type).toBe('chow');
    expect(engine.status).toBe('PLAYING');
    expect(engine.currentTurnSeat).toBe(0);
  });

  it('gives Pong/Kong priority over Chow among bots', () => {
    const engine = new LocalGameEngine({ botDelayMs: 500 });
    engine.startGame('4P');

    // Seat 0 will discard tong 4
    engine.hands[0] = [createTile('tong', 4, 0), createTile('wan', 9, 0)];
    // Seat 1 is immediately to the left of Seat 0, has tong 2 & 3 -> can Chow
    engine.hands[1] = [createTile('tong', 2, 0), createTile('tong', 3, 0), createTile('wan', 1, 0)];
    // Seat 2 has tong 4, 4 -> can Pong
    engine.hands[2] = [createTile('tong', 4, 1), createTile('tong', 4, 2), createTile('wan', 2, 0)];
    // Seat 3 has unrelated hand
    engine.hands[3] = [createTile('wan', 5, 0), createTile('wan', 6, 0)];

    engine.currentTurnSeat = 0;
    engine.status = 'PLAYING';

    // Seat 0 discards tong 4
    engine.discardTile(0, 'tong-4-0');

    // Bot 2's Pong must have executed instead of Bot 1's Chow!
    expect(engine.melds[2]).toHaveLength(1);
    expect(engine.melds[2][0].type).toBe('pong');
    expect(engine.melds[1]).toHaveLength(0);
    expect(engine.currentTurnSeat).toBe(2);

    engine.clearBotTimer();
  });

  it('enters CLAIM_PHASE with canHu: true when opponent discard enables Hu for human', () => {
    const engine = new LocalGameEngine({ botDelayMs: 0 });
    engine.startGame('4P');

    const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
    engine.hands[0] = [
      t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0),
      t('tiao', 4, 0), t('tiao', 5, 0), t('tiao', 6, 0),
      t('wan', 7, 0), t('wan', 8, 0), t('wan', 9, 0),
      t('dragon', 'red', 0), t('dragon', 'red', 1), t('dragon', 'red', 2),
      t('tong', 9, 0),
    ];
    engine.melds[0] = [];

    const winningTile = t('tong', 9, 1);
    engine.hands[1] = [winningTile, t('wan', 1, 0)];
    engine.currentTurnSeat = 1;
    engine.status = 'PLAYING';

    engine.discardTile(1, winningTile.id);

    // Human should be offered CLAIM_PHASE with canHu: true, not instant round over
    expect(engine.status).toBe('CLAIM_PHASE');
    expect(engine.eligibleClaimants.get(0)?.canHu).toBe(true);

    const state = engine.getSanitizedState();
    expect(state?.claimOptions?.canHu).toBe(true);

    // Human clicks HU
    engine.onClaimAction(0, 'hu');

    expect(engine.status).toBe('ROUND_OVER');
    expect(engine.roundResult?.isDraw).toBe(false);
    expect(engine.roundResult?.winnerSeat).toBe(0);
    expect(engine.roundResult?.discarderSeat).toBe(1);
    expect(engine.roundResult?.winningTile?.id).toBe(winningTile.id);
  });

  it('allows human to pass when opponent discard enables Hu', () => {
    const engine = new LocalGameEngine({ botDelayMs: 500 });
    engine.startGame('4P');

    const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
    engine.hands[0] = [
      t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0),
      t('tiao', 4, 0), t('tiao', 5, 0), t('tiao', 6, 0),
      t('wan', 7, 0), t('wan', 8, 0), t('wan', 9, 0),
      t('dragon', 'red', 0), t('dragon', 'red', 1), t('dragon', 'red', 2),
      t('tong', 9, 0),
    ];
    engine.melds[0] = [];

    const winningTile = t('tong', 9, 1);
    engine.hands[1] = [winningTile, t('wan', 1, 0)];
    engine.hands[2] = [t('wan', 2, 0), t('wan', 3, 0)];
    engine.hands[3] = [t('wan', 4, 0), t('wan', 5, 0)];
    engine.currentTurnSeat = 1;
    engine.status = 'PLAYING';

    engine.discardTile(1, winningTile.id);

    expect(engine.status).toBe('CLAIM_PHASE');
    expect(engine.eligibleClaimants.get(0)?.canHu).toBe(true);

    // Human passes
    engine.onClaimAction(0, 'pass');

    // Round should not be won by human; should advance turn
    expect(engine.status).toBe('PLAYING');
    expect(engine.roundResult).toBeNull();

    engine.clearBotTimer();
  });

  it('gives bot Hu priority when human chooses Pong while bot is eligible for Hu', () => {
    const engine = new LocalGameEngine({ botDelayMs: 0 });
    engine.startGame('4P');

    const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
    // Human hand: 1-2-3 tong, 4-5-6 tiao, 7-8-9 wan, 2 red dragons, 2 tong 5s (13 tiles)
    // When tong 5 is discarded, human has canHu: true and canPong: true
    engine.hands[0] = [
      t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0),
      t('tiao', 4, 0), t('tiao', 5, 0), t('tiao', 6, 0),
      t('wan', 7, 0), t('wan', 8, 0), t('wan', 9, 0),
      t('dragon', 'red', 0), t('dragon', 'red', 1),
      t('tong', 5, 0), t('tong', 5, 1),
    ];
    engine.melds[0] = [];

    // Bot 2 has a winning hand waiting on Tong 5
    engine.hands[2] = [
      t('tong', 1, 1), t('tong', 2, 1), t('tong', 3, 1),
      t('tiao', 1, 0), t('tiao', 2, 0), t('tiao', 3, 0),
      t('wan', 1, 0), t('wan', 2, 0), t('wan', 3, 0),
      t('dragon', 'white', 0), t('dragon', 'white', 1), t('dragon', 'white', 2),
      t('tong', 5, 2),
    ];
    engine.melds[2] = [];

    const discardedTile = t('tong', 5, 3);
    engine.hands[1] = [discardedTile, t('wan', 9, 0)];
    engine.hands[3] = [t('wan', 9, 1), t('wan', 9, 2)];
    engine.currentTurnSeat = 1;
    engine.status = 'PLAYING';

    engine.discardTile(1, discardedTile.id);

    expect(engine.status).toBe('CLAIM_PHASE');
    expect(engine.eligibleClaimants.get(0)?.canHu).toBe(true);
    expect(engine.eligibleClaimants.get(0)?.canPong).toBe(true);
    expect(engine.eligibleClaimants.get(2)?.canHu).toBe(true);

    // Human chooses Pong instead of Hu
    engine.onClaimAction(0, 'pong');

    // Bot 2's Hu must take priority over human's Pong meld
    expect(engine.status).toBe('ROUND_OVER');
    expect(engine.roundResult?.winnerSeat).toBe(2);
    expect(engine.roundResult?.discarderSeat).toBe(1);
    expect(engine.melds[0]).toHaveLength(0);
  });

  it('populates roundResult.winnerNickname, sorted winningHand, and winningMelds on Tsumo and discard wins', () => {
    const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
    const engine = new LocalGameEngine({ nickname: 'Jovia', botDelayMs: 0 });
    engine.startGame('4P');

    // Case 1: Human Seat 0 Tsumo win with 1 exposed meld + 11 concealed tiles (14 total)
    engine.melds[0] = [
      {
        type: 'pong',
        tiles: [t('dragon', 'red', 0), t('dragon', 'red', 1), t('dragon', 'red', 2)],
        sourceSeat: 1,
        isConcealed: false,
      },
    ];
    engine.hands[0] = [
      t('tiao', 9, 1),
      t('tong', 3, 0), t('tong', 1, 0), t('tong', 2, 0),
      t('tiao', 6, 0), t('tiao', 4, 0), t('tiao', 5, 0),
      t('wan', 9, 0), t('wan', 7, 0), t('wan', 8, 0),
      t('tiao', 9, 0),
    ];
    engine.currentTurnSeat = 0;
    engine.status = 'PLAYING';

    engine.triggerAutoHu(0);

    expect(engine.status).toBe('ROUND_OVER');
    expect(engine.roundResult?.winnerNickname).toBe('Jovia');
    expect(engine.roundResult?.winningMelds).toHaveLength(1);
    expect(engine.roundResult?.winningMelds?.[0].tiles).toHaveLength(3);
    expect(engine.roundResult?.winningHand).toHaveLength(11);
    expect(engine.roundResult?.winningHand?.[0].suit).toBe('tong');
    expect(
      engine.roundResult?.winningHand?.some((tile) => tile.id === engine.roundResult?.winningTile?.id)
    ).toBe(true);

    // Case 2: Discard win appends winningTile to winningHand and sets winnerNickname
    engine.startGame('4P');
    engine.melds[0] = [
      {
        type: 'chow',
        tiles: [t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0)],
        sourceSeat: 3,
        isConcealed: false,
      },
    ];
    engine.hands[0] = [
      t('tiao', 4, 0), t('tiao', 5, 0), t('tiao', 6, 0),
      t('wan', 7, 0), t('wan', 8, 0), t('wan', 9, 0),
      t('dragon', 'white', 0), t('dragon', 'white', 1), t('dragon', 'white', 2),
      t('tong', 9, 0),
    ];
    const discardWinTile = t('tong', 9, 1);
    engine.hands[1] = [discardWinTile, t('wind', 'east', 0)];
    engine.hands[2] = [t('wind', 'west', 0)];
    engine.hands[3] = [t('wind', 'north', 0)];
    engine.currentTurnSeat = 1;
    engine.status = 'PLAYING';

    engine.discardTile(1, discardWinTile.id);
    expect(engine.status).toBe('CLAIM_PHASE');
    engine.onClaimAction(0, 'hu');

    expect(engine.status).toBe('ROUND_OVER');
    expect(engine.roundResult?.winnerNickname).toBe('Jovia');
    expect(engine.roundResult?.winningMelds).toHaveLength(1);
    expect(engine.roundResult?.winningHand).toHaveLength(11);
    expect(
      engine.roundResult?.winningHand?.some((tile) => tile.id === discardWinTile.id)
    ).toBe(true);
    const total =
      (engine.roundResult?.winningHand?.length ?? 0) +
      (engine.roundResult?.winningMelds?.reduce((sum, m) => sum + m.tiles.length, 0) ?? 0);
    expect(total).toBe(14);
  });
});
