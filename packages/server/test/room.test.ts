import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameRoom } from '../src/room';
import { createTile } from '@mahcok/shared';

describe('Authoritative GameRoom Lifecycle', () => {
  let room: GameRoom;

  beforeEach(() => {
    room = new GameRoom('ROOM1', '4P');
  });

  afterEach(() => {
    room?.destroy();
  });

  it('allows players to join and add bots to fill seats', () => {
    room.addPlayer('socket-1', 'Budi');
    expect(room.playerCount).toBe(1);

    room.fillWithBots();
    expect(room.playerCount).toBe(4);
    expect(room.isFull).toBe(true);
  });

  it('starts game and deals hands without exposing opponent hidden tiles', () => {
    room.addPlayer('s1', 'P1');
    room.fillWithBots();
    room.startGame();

    expect(room.status).toBe('PLAYING');
    const sanitizedP1 = room.getSanitizedState('s1');
    expect(sanitizedP1.myHand).toBeDefined();
    expect(sanitizedP1.myHand!.length).toBeGreaterThanOrEqual(13);

    // Opponent hands must be represented only by counts
    expect(sanitizedP1.opponents[0].tileCount).toBeGreaterThanOrEqual(13);
    expect((sanitizedP1.opponents[0] as any).hand).toBeUndefined();
  });

  it('resolves simultaneous Hu via Head Bump (closest turn order)', () => {
    // Verified via unit test simulating double Hu claim on discard
    const winnerSeat = room.resolveSimultaneousHu([1, 2], 0, 4);
    expect(winnerSeat).toBe(1); // seat 1 is closer counter-clockwise than seat 2 from seat 0

    // Discarder at 2, winners at 0 and 3 -> seat 3 is closest ((3-2+4)%4 = 1 vs (0-2+4)%4 = 2)
    const winnerSeat2 = room.resolveSimultaneousHu([0, 3], 2, 4);
    expect(winnerSeat2).toBe(3);
  });

  it('transitions to Huang Zhuang (Seri) when wall reaches 0 tiles', () => {
    room.addPlayer('s1', 'P1');
    room.fillWithBots();
    room.startGame();
    // Clear opponent hands so no bot accidentally holds a winning tile for last discard
    for (let s = 1; s < room.capacity; s++) {
      room.players[s]!.hand = [];
    }
    room.wall = [];
    room.onTurnDiscard(room.currentTurnSeat, room.hands[room.currentTurnSeat][0].id);

    expect(room.status).toBe('ROUND_OVER');
    expect(room.roundResult?.isDraw).toBe(true);
  });

  it('configures 3P mode with capacity 3 and without Wan suit tiles', () => {
    const room3P = new GameRoom('ROOM-3P', '3P');
    expect(room3P.capacity).toBe(3);

    room3P.addPlayer('p1', 'Player 1');
    room3P.fillWithBots();
    expect(room3P.playerCount).toBe(3);
    expect(room3P.isFull).toBe(true);

    room3P.startGame();
    expect(room3P.wall.every((t) => t.suit !== 'wan')).toBe(true);
    for (let s = 0; s < 3; s++) {
      expect(room3P.players[s]!.hand.every((t) => t.suit !== 'wan')).toBe(true);
    }
  });

  it('enters CLAIM_PHASE with canHu: true on winning discard for human player instead of instant win', () => {
    room.addPlayer('s1', 'P1');
    room.addPlayer('s2', 'P2');
    room.fillWithBots();
    room.dealerSeat = 0;
    room.startGame();

    // Give Seat 1 a hand waiting on Tong 9 for Hu
    // 3 complete Chows (Tong 1-2-3, Tiao 4-5-6, Wan 7-8-9) + Pong of Red Dragon + single Tong 9
    const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
    room.players[1]!.hand = [
      t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0),
      t('tiao', 4, 0), t('tiao', 5, 0), t('tiao', 6, 0),
      t('wan', 7, 0), t('wan', 8, 0), t('wan', 9, 0),
      t('dragon', 'red', 0), t('dragon', 'red', 1), t('dragon', 'red', 2),
      t('tong', 9, 0),
    ];
    room.hands[1] = room.players[1]!.hand;

    // Seat 0 discards Tong 9
    const discardTile = t('tong', 9, 1);
    room.players[0]!.hand.push(discardTile);
    room.currentTurnSeat = 0;
    room.onTurnDiscard(0, discardTile.id);

    // Human Seat 1 should be offered CLAIM_PHASE with canHu: true
    expect(room.status).toBe('CLAIM_PHASE');
    expect(room.eligibleClaimants.get(1)?.canHu).toBe(true);

    const sanitized = room.getSanitizedState('s2');
    expect(sanitized.claimOptions?.canHu).toBe(true);

    // Seat 1 manually claims Hu
    room.onClaimAction(1, 'hu');

    expect(room.status).toBe('ROUND_OVER');
    expect(room.roundResult?.isDraw).toBe(false);
    expect(room.roundResult?.winnerSeat).toBe(1);
    expect(room.roundResult?.discarderSeat).toBe(0);
    expect(room.roundResult?.winningTile?.id).toBe(discardTile.id);
    expect(room.roundResult?.taiBreakdown?.totalTai).toBeGreaterThanOrEqual(1);
  });

  it('allows bots to claim Hu automatically during discard processing', () => {
    room.addPlayer('s1', 'P1');
    room.fillWithBots();
    room.dealerSeat = 0;
    room.startGame();

    // Give Bot at Seat 1 a hand waiting on Tong 9 for Hu
    const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
    room.players[1]!.hand = [
      t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0),
      t('tiao', 4, 0), t('tiao', 5, 0), t('tiao', 6, 0),
      t('wan', 7, 0), t('wan', 8, 0), t('wan', 9, 0),
      t('dragon', 'red', 0), t('dragon', 'red', 1), t('dragon', 'red', 2),
      t('tong', 9, 0),
    ];
    room.hands[1] = room.players[1]!.hand;

    // Seat 0 discards Tong 9
    const discardTile = t('tong', 9, 1);
    room.players[0]!.hand.push(discardTile);
    room.currentTurnSeat = 0;
    room.onTurnDiscard(0, discardTile.id);

    // Bot claims Hu automatically during discard processing
    expect(room.status).toBe('ROUND_OVER');
    expect(room.roundResult?.isDraw).toBe(false);
    expect(room.roundResult?.winnerSeat).toBe(1);
    expect(room.roundResult?.discarderSeat).toBe(0);
  });

  it('supports Pong claim and transfers turn to claiming seat', () => {
    room.addPlayer('s1', 'P1');
    room.addPlayer('s2', 'P2');
    room.addPlayer('s3', 'P3');
    room.fillWithBots();
    room.dealerSeat = 0;
    room.startGame();

    const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
    // Clear Seat 1 and Seat 3 hands to prevent duplicate Green Dragons from random deal
    room.players[1]!.hand = [t('wan', 1, 0)];
    room.players[3]!.hand = [t('wan', 9, 0)];
    room.hands[1] = room.players[1]!.hand;
    room.hands[3] = room.players[3]!.hand;

    // Give Seat 2 a pair of Green Dragons
    room.players[2]!.hand = [
      t('dragon', 'green', 0),
      t('dragon', 'green', 1),
      t('tong', 1, 0),
      t('tong', 2, 0),
    ];
    room.hands[2] = room.players[2]!.hand;

    // Discard Green Dragon from Seat 0
    const discard = t('dragon', 'green', 2);
    room.players[0]!.hand.push(discard);
    room.currentTurnSeat = 0;
    room.onTurnDiscard(0, discard.id);

    // Room enters CLAIM_PHASE
    expect(room.status).toBe('CLAIM_PHASE');
    expect(room.eligibleClaimants.has(2)).toBe(true);
    expect(room.eligibleClaimants.get(2)?.canPong).toBe(true);

    // Seat 2 claims Pong
    room.onClaimAction(2, 'pong');

    expect(room.status).toBe('PLAYING');
    expect(room.currentTurnSeat).toBe(2);
    expect(room.players[2]!.melds.length).toBe(1);
    expect(room.players[2]!.melds[0].type).toBe('pong');
    expect(room.players[2]!.melds[0].tiles.length).toBe(3);
  });

  it('supports Chow claim strictly in 4P mode from the left seat', () => {
    room.addPlayer('s1', 'P1');
    room.addPlayer('s2', 'P2');
    room.fillWithBots();
    room.dealerSeat = 0;
    room.startGame();

    const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
    // Give Seat 1 (immediate next to 0) tiles 3 and 4 of Tong
    room.players[1]!.hand = [
      t('tong', 3, 0),
      t('tong', 4, 0),
      t('tiao', 9, 0),
    ];
    room.hands[1] = room.players[1]!.hand;
    room.players[2]!.hand = [t('wind', 'west', 0)];
    room.hands[2] = room.players[2]!.hand;
    room.players[3]!.hand = [t('wind', 'north', 0)];
    room.hands[3] = room.players[3]!.hand;

    // Seat 0 discards Tong 5
    const discard = t('tong', 5, 0);
    room.players[0]!.hand.push(discard);
    room.currentTurnSeat = 0;
    room.onTurnDiscard(0, discard.id);

    expect(room.status).toBe('CLAIM_PHASE');
    expect(room.eligibleClaimants.get(1)?.canChow).toBe(true);

    // Seat 1 claims Chow
    room.onClaimAction(1, 'chow');

    expect(room.status).toBe('PLAYING');
    expect(room.currentTurnSeat).toBe(1);
    expect(room.players[1]!.melds[0].type).toBe('chow');
  });

  it('executes smart Auto-Pass when no player has a valid claim', () => {
    room.addPlayer('s1', 'P1');
    room.addPlayer('s2', 'P2');
    room.fillWithBots();
    room.startGame();

    const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
    // Give opponents hands with no match to Wan 1
    for (let s = 1; s < 4; s++) {
      room.players[s]!.hand = [t('tiao', 8, s), t('tiao', 9, s)];
      room.hands[s] = room.players[s]!.hand;
    }

    const discard = t('wan', 1, 0);
    room.players[0]!.hand.push(discard);
    room.currentTurnSeat = 0;

    room.onTurnDiscard(0, discard.id);

    // Turn advanced without entering CLAIM_PHASE
    expect(room.status).toBe('PLAYING');
    expect(room.currentTurnSeat).toBe(1);
    expect(room.eligibleClaimants.size).toBe(0);
  });

  it('rotates dealer on round end unless East won (Lian Zhuang)', () => {
    room.addPlayer('s1', 'P1');
    room.fillWithBots();
    room.startGame();
    expect(room.dealerSeat).toBe(0);

    // East (seat 0) wins -> Lian Zhuang (dealer stays 0)
    room.status = 'ROUND_OVER';
    room.roundResult = {
      isDraw: false,
      winnerSeat: 0,
      winningTile: createTile('tong', 1, 0),
      taiBreakdown: { totalTai: 1, items: [] },
    };
    room.nextRound();
    expect(room.dealerSeat).toBe(0);

    // Seat 1 wins -> dealer advances to Seat 1
    room.status = 'ROUND_OVER';
    room.roundResult = {
      isDraw: false,
      winnerSeat: 1,
      winningTile: createTile('tong', 2, 0),
      taiBreakdown: { totalTai: 1, items: [] },
    };
    room.nextRound();
    expect(room.dealerSeat).toBe(1);

    // Draw (Huang Zhuang) -> dealer rotates to Seat 2
    room.status = 'ROUND_OVER';
    room.roundResult = { isDraw: true };
    room.nextRound();
    expect(room.dealerSeat).toBe(2);
  });

  it('allows declaring concealed Kong during turn and draws replacement from wall', () => {
    room.addPlayer('s1', 'P1');
    room.fillWithBots();
    room.startGame();

    const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
    // Give Seat 0 four Red Dragons
    const dragons = [
      t('dragon', 'red', 0),
      t('dragon', 'red', 1),
      t('dragon', 'red', 2),
      t('dragon', 'red', 3),
    ];
    room.players[0]!.hand = [...dragons, t('tong', 1, 0)];
    room.hands[0] = room.players[0]!.hand;
    room.currentTurnSeat = 0;

    const initialWallLength = room.wall.length;
    const success = room.declareConcealedKong(0, dragons[0]);
    expect(success).toBe(true);

    expect(room.players[0]!.melds.length).toBe(1);
    expect(room.players[0]!.melds[0].type).toBe('kong');
    expect(room.players[0]!.melds[0].isConcealed).toBe(true);
    expect(room.wall.length).toBe(initialWallLength - 1);
  });

  it('handles player removal and lobby disconnects cleanly', () => {
    room.addPlayer('s1', 'P1');
    room.addPlayer('s2', 'P2');
    expect(room.playerCount).toBe(2);

    room.removePlayer('s2');
    expect(room.playerCount).toBe(1);
    expect(room.players[1]).toBeNull();
  });

  it('rejects unauthorized claim actions without freezing the room or executing invalid melds', () => {
    room.addPlayer('s1', 'P1');
    room.addPlayer('s2', 'P2');
    room.addPlayer('s3', 'P3');
    room.fillWithBots();
    room.startGame();

    const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
    // Give Seat 2 only a pair (eligible for Pong, but NOT Kong)
    room.players[1]!.hand = [];
    room.players[3]!.hand = [];
    room.players[2]!.hand = [
      t('dragon', 'green', 0),
      t('dragon', 'green', 1),
      t('tong', 1, 0),
    ];
    room.hands[2] = room.players[2]!.hand;

    // Discard Green Dragon
    const discard = t('dragon', 'green', 2);
    room.players[0]!.hand.push(discard);
    room.currentTurnSeat = 0;
    room.onTurnDiscard(0, discard.id);

    expect(room.status).toBe('CLAIM_PHASE');
    expect(room.eligibleClaimants.get(2)?.canPong).toBe(true);
    expect(room.eligibleClaimants.get(2)?.canKong).toBe(false);

    // 1. Attempt unauthorized Kong
    room.onClaimAction(2, 'kong');
    // State remains in CLAIM_PHASE, no meld created
    expect(room.status).toBe('CLAIM_PHASE');
    expect(room.players[2]!.melds.length).toBe(0);

    // 2. Attempt unauthorized Hu
    room.onClaimAction(2, 'hu');
    expect(room.status).toBe('CLAIM_PHASE');
    expect(room.roundResult).toBeNull();

    // 3. Attempt unauthorized Chow
    room.onClaimAction(2, 'chow');
    expect(room.status).toBe('CLAIM_PHASE');
    expect(room.players[2]!.melds.length).toBe(0);

    // 4. Authorized Pong succeeds
    room.onClaimAction(2, 'pong');
    expect(room.status).toBe('PLAYING');
    expect(room.players[2]!.melds.length).toBe(1);
    expect(room.players[2]!.melds[0].type).toBe('pong');
  });

  it('rejects Chow with invalid chosenTiles pair', () => {
    room.addPlayer('s1', 'P1');
    room.addPlayer('s2', 'P2');
    room.fillWithBots();
    room.startGame();

    const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
    // Ensure other seats cannot Pong or Hu Tong 5
    room.players[2]!.hand = [t('wan', 1, 0)];
    room.hands[2] = room.players[2]!.hand;
    room.players[3]!.hand = [t('wan', 1, 1)];
    room.hands[3] = room.players[3]!.hand;

    // Seat 1 holds Tong 3 and 4 (can form Chow with Tong 5)
    room.players[1]!.hand = [t('tong', 3, 0), t('tong', 4, 0), t('tong', 9, 0)];
    room.hands[1] = room.players[1]!.hand;

    const discard = t('tong', 5, 0);
    room.players[0]!.hand.push(discard);
    room.currentTurnSeat = 0;
    room.onTurnDiscard(0, discard.id);

    expect(room.status).toBe('CLAIM_PHASE');

    // Attempt Chow with arbitrary invalid pair [Tong 3, Tong 9]
    room.onClaimAction(1, 'chow', [t('tong', 3, 0), t('tong', 9, 0)]);

    // Room should remain in CLAIM_PHASE and meld should not be formed
    expect(room.status).toBe('CLAIM_PHASE');
    expect(room.players[1]!.melds.length).toBe(0);

    // Valid Chow succeeds
    room.onClaimAction(1, 'chow', [t('tong', 3, 0), t('tong', 4, 0)]);
    expect(room.status).toBe('PLAYING');
    expect(room.players[1]!.melds.length).toBe(1);
    expect(room.players[1]!.melds[0].type).toBe('chow');
  });

  it('initializes turn timer to 60 seconds for casual tempo and tracks hostId', () => {
    expect(room.turnSecondsLeft).toBe(60);

    room.addPlayer('host-123', 'HostPlayer');
    expect(room.hostId).toBe('host-123');

    room.addPlayer('p2-456', 'Player2');
    expect(room.hostId).toBe('host-123'); // Still the host

    room.fillWithBots();
    room.startGame();

    expect(room.status).toBe('PLAYING');
    expect(room.turnSecondsLeft).toBe(60);

    const sanitized = room.getSanitizedState('host-123');
    expect(sanitized.turnSecondsLeft).toBe(60);
    expect(sanitized.roomTempo).toBe('casual');
    expect(sanitized.maxTurnSeconds).toBe(60);
    expect(sanitized.maxClaimSeconds).toBe(20);
  });

  it('supports fast tempo preset with 30s turn and 10s claim timers', () => {
    const fastRoom = new GameRoom('FAST1', '4P', { tempo: 'fast' });
    expect(fastRoom.tempo).toBe('fast');
    expect(fastRoom.turnSecondsLeft).toBe(30);
    expect(fastRoom.claimSecondsLeft).toBe(10);

    fastRoom.addPlayer('host-fast', 'FastHost');
    fastRoom.fillWithBots();
    fastRoom.startGame();

    expect(fastRoom.turnSecondsLeft).toBe(30);
    const sanitized = fastRoom.getSanitizedState('host-fast');
    expect(sanitized.turnSecondsLeft).toBe(30);
    expect(sanitized.roomTempo).toBe('fast');
    expect(sanitized.maxTurnSeconds).toBe(30);
    expect(sanitized.maxClaimSeconds).toBe(10);
    fastRoom.destroy();

    const fastRoomDirect = new GameRoom('FAST2', '3P', 'fast');
    expect(fastRoomDirect.tempo).toBe('fast');
    expect(fastRoomDirect.turnSecondsLeft).toBe(30);
    expect(fastRoomDirect.claimSecondsLeft).toBe(10);
    fastRoomDirect.destroy();
  });

  it('resets claim timer to 20s for casual and 10s for fast upon entering CLAIM_PHASE', () => {
    const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
    room.addPlayer('s1', 'P1');
    room.addPlayer('s2', 'P2');
    room.fillWithBots();
    room.startGame();

    // Give player 1 a hand with two red dragons so they can Pong when player 0 discards red dragon
    room.players[1]!.hand = [
      t('dragon', 'red', 0),
      t('dragon', 'red', 1),
      t('wan', 1, 0),
    ];
    room.hands[1] = room.players[1]!.hand;
    room.players[2]!.hand = [t('wind', 'north', 0)];
    room.hands[2] = room.players[2]!.hand;
    room.players[3]!.hand = [t('wind', 'west', 0)];
    room.hands[3] = room.players[3]!.hand;
    room.players[0]!.hand = [t('dragon', 'red', 2)];
    room.hands[0] = room.players[0]!.hand;
    room.currentTurnSeat = 0;
    room.status = 'PLAYING';

    room.onTurnDiscard(0, t('dragon', 'red', 2).id);
    expect(room.status).toBe('CLAIM_PHASE');
    expect(room.claimSecondsLeft).toBe(20);

    const sanitizedCasual = room.getSanitizedState('s2');
    expect(sanitizedCasual.claimSecondsLeft).toBe(20);
    expect(sanitizedCasual.maxClaimSeconds).toBe(20);

    // Now test in fast room
    const fastRoom = new GameRoom('F-CLAIM', '4P', { tempo: 'fast' });
    fastRoom.addPlayer('f1', 'FP1');
    fastRoom.addPlayer('f2', 'FP2');
    fastRoom.fillWithBots();
    fastRoom.startGame();

    fastRoom.players[1]!.hand = [
      t('dragon', 'red', 0),
      t('dragon', 'red', 1),
      t('wan', 1, 0),
    ];
    fastRoom.hands[1] = fastRoom.players[1]!.hand;
    fastRoom.players[2]!.hand = [t('wind', 'north', 0)];
    fastRoom.hands[2] = fastRoom.players[2]!.hand;
    fastRoom.players[3]!.hand = [t('wind', 'west', 0)];
    fastRoom.hands[3] = fastRoom.players[3]!.hand;
    fastRoom.players[0]!.hand = [t('dragon', 'red', 2)];
    fastRoom.hands[0] = fastRoom.players[0]!.hand;
    fastRoom.currentTurnSeat = 0;
    fastRoom.status = 'PLAYING';

    fastRoom.onTurnDiscard(0, t('dragon', 'red', 2).id);
    expect(fastRoom.status).toBe('CLAIM_PHASE');
    expect(fastRoom.claimSecondsLeft).toBe(10);

    const sanitizedFast = fastRoom.getSanitizedState('f2');
    expect(sanitizedFast.claimSecondsLeft).toBe(10);
    expect(sanitizedFast.maxClaimSeconds).toBe(10);
    fastRoom.destroy();
  });

  it('initializes hostSeat to 0 and includes hostSeat in getSanitizedState decoupled from dealerSeat', () => {
    expect(room.hostSeat).toBe(0);
    room.addPlayer('host-123', 'HostPlayer');
    room.fillWithBots();
    room.dealerSeat = 2; // Dealer can change independently of host

    const sanitized = room.getSanitizedState('host-123');
    expect(sanitized.hostSeat).toBe(0);
    expect(sanitized.dealerSeat).toBe(2);
  });

  it('resets turn timer to 60s on concealed kong and promoted kong for human player in casual tempo', () => {
    const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
    room.addPlayer('s1', 'P1');
    room.addPlayer('s2', 'P2');
    room.fillWithBots();
    room.startGame();

    // Force seat 0 turn and mutate turnSecondsLeft
    room.currentTurnSeat = 0;
    room.turnSecondsLeft = 10;

    // Give player 0 four dragons for concealed kong
    room.players[0]!.hand = [
      t('dragon', 'red', 0),
      t('dragon', 'red', 1),
      t('dragon', 'red', 2),
      t('dragon', 'red', 3),
      t('wan', 1, 0),
    ];
    room.wall = [t('wan', 2, 0)];

    const declared = room.declareConcealedKong(0, t('dragon', 'red', 0));
    expect(declared).toBe(true);
    expect(room.turnSecondsLeft).toBe(60);

    // Now test promoted kong resetting turnSecondsLeft
    room.turnSecondsLeft = 5;
    room.players[0]!.melds = [
      {
        type: 'pong',
        tiles: [t('tong', 1, 0), t('tong', 1, 1), t('tong', 1, 2)],
        sourceSeat: 1,
        isConcealed: false,
      },
    ];
    const fourthTong = t('tong', 1, 3);
    room.players[0]!.hand = [fourthTong, t('wan', 1, 0)];
    room.wall = [t('wan', 3, 0)];

    const promoted = room.declarePromotedKong(0, fourthTong.id);
    expect(promoted).toBe(true);
    expect(room.turnSecondsLeft).toBe(60);
  });

  describe('Dynamic Host Migration & Bot Replacement (Task 3)', () => {
    it('migrates host to next online human and converts departing host to bot in active game', () => {
      room.addPlayer('host-1', 'HostPlayer');
      room.addPlayer('guest-1', 'GuestPlayer');
      room.fillWithBots();
      room.startGame();

      // Ensure turn is on guest (seat 1) so host departure doesn't trigger immediate discard
      room.currentTurnSeat = 1;

      expect(room.hostId).toBe('host-1');
      expect(room.hostSeat).toBe(0);

      const result = room.handlePlayerLeave('host-1');

      expect(result.roomDestroyed).toBe(false);
      expect(result.migratedHostId).toBe('guest-1');
      expect(room.hostId).toBe('guest-1');
      expect(room.hostSeat).toBe(1);
      expect(room.players[0]!.isBot).toBe(true);
      expect(room.players[0]!.isConnected).toBe(true);
      expect(room.players[0]!.nickname).toBe('Bot (HostPlayer)');
      expect(room.status).toBe('PLAYING');

      // Next human receives sanitized state showing updated hostSeat
      const sanitizedGuest = room.getSanitizedState('guest-1');
      expect(sanitizedGuest.hostSeat).toBe(1);
    });

    it('triggers bot turn execution immediately when departed player was currently on turn', () => {
      room.addPlayer('host-1', 'HostPlayer');
      room.addPlayer('guest-1', 'GuestPlayer');
      room.fillWithBots();
      room.dealerSeat = 0;
      room.startGame();

      // Ensure it is seat 0's turn
      room.currentTurnSeat = 0;
      expect(room.players[0]!.hand.length).toBe(14);

      // Host leaves during their turn
      room.handlePlayerLeave('host-1');

      // Host should have taken bot turn immediately (discarded 1 tile)
      expect(room.players[0]!.isBot).toBe(true);
      expect(room.players[0]!.hand.length).toBe(13);
      expect(room.players[0]!.discards.length).toBe(1);
    });

    it('processes bot claim automatically when departed player leaves during CLAIM_PHASE', () => {
      room.addPlayer('host-1', 'HostPlayer');
      room.addPlayer('guest-1', 'GuestPlayer');
      room.fillWithBots();
      room.dealerSeat = 0;
      room.startGame();

      const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
      // Give guest (seat 1) a pair of Red Dragons ready to Pong
      room.players[1]!.hand = [
        t('dragon', 'red', 0),
        t('dragon', 'red', 1),
      ];
      room.hands[1] = room.players[1]!.hand;

      // Clear other players hands to ensure deterministic claim
      room.players[2]!.hand = [];
      room.players[3]!.hand = [];

      // Host discards Red Dragon
      const discard = t('dragon', 'red', 2);
      room.players[0]!.hand = [discard];
      room.currentTurnSeat = 0;
      room.onTurnDiscard(0, discard.id);

      expect(room.status).toBe('CLAIM_PHASE');
      expect(room.eligibleClaimants.has(1)).toBe(true);

      // Guest leaves during CLAIM_PHASE
      room.handlePlayerLeave('guest-1');

      // Guest should convert to bot and resolve claim without hanging
      expect(room.players[1]!.isBot).toBe(true);
      expect(room.players[1]!.nickname).toBe('Bot (GuestPlayer)');
      // In 0ms bot delay, claim or pass is processed and game leaves CLAIM_PHASE
      expect(room.status).not.toBe('CLAIM_PHASE');
    });

    it('handles host departure in WAITING_LOBBY by vacating seat and migrating host', () => {
      room.addPlayer('host-1', 'HostPlayer');
      room.addPlayer('guest-1', 'GuestPlayer');

      expect(room.hostId).toBe('host-1');
      expect(room.hostSeat).toBe(0);

      const result = room.handlePlayerLeave('host-1');

      expect(result.roomDestroyed).toBe(false);
      expect(result.migratedHostId).toBe('guest-1');
      expect(room.players[0]).toBeNull();
      expect(room.hostId).toBe('guest-1');
      expect(room.hostSeat).toBe(1);
      expect(room.status).toBe('WAITING_LOBBY');
    });

    it('destroys room when the last remaining human player leaves', () => {
      room.addPlayer('host-1', 'HostPlayer');
      room.fillWithBots();
      room.startGame();

      const result = room.handlePlayerLeave('host-1');

      expect(result.roomDestroyed).toBe(true);
    });
  });

  describe('Spectator Queueing and Round-End Bot Takeover', () => {
    it('enqueues spectator with 1-based position and preserves queue order', () => {
      room.addPlayer('p0', 'Player 0');
      room.addPlayer('p1', 'Player 1');
      room.addPlayer('p2', 'Player 2');
      room.addPlayer('p3', 'Player 3');

      expect(room.isFull).toBe(true);

      const pos1 = room.addSpectator('spec-1', 'Spectator 1');
      expect(pos1).toBe(1);
      expect(room.spectatorQueue).toEqual(['spec-1']);
      expect(room.spectators.get('spec-1')?.nickname).toBe('Spectator 1');

      const pos2 = room.addSpectator('spec-2', 'Spectator 2');
      expect(pos2).toBe(2);
      expect(room.spectatorQueue).toEqual(['spec-1', 'spec-2']);

      // Duplicate add returns existing 1-based position
      const posAgain = room.addSpectator('spec-1', 'Spectator 1');
      expect(posAgain).toBe(1);

      // Removing spectator updates map and queue
      room.removeSpectator('spec-1');
      expect(room.spectators.has('spec-1')).toBe(false);
      expect(room.spectatorQueue).toEqual(['spec-2']);
    });

    it('provides role-based state sanitization (openHands for spectators, concealed for seated players)', () => {
      room.addPlayer('p0', 'Player 0');
      room.fillWithBots();
      room.startGame();

      room.addSpectator('spec-1', 'Spectator 1');

      // Spectator view
      const spectatorState = room.getSanitizedState('spec-1');
      expect(spectatorState.isSpectator).toBe(true);
      expect(spectatorState.spectatorQueuePosition).toBe(1);
      expect(spectatorState.mySeat).toBeUndefined();
      expect(spectatorState.myHand).toEqual([]);
      expect(spectatorState.openHands).toBeDefined();
      expect(Object.keys(spectatorState.openHands!)).toHaveLength(4);
      for (let s = 0; s < 4; s++) {
        expect(spectatorState.openHands![s].length).toBeGreaterThanOrEqual(13);
      }
      expect(spectatorState.opponents).toHaveLength(4);

      // Active seated player view
      const playerState = room.getSanitizedState('p0');
      expect(playerState.isSpectator).toBe(false);
      expect(playerState.spectatorQueuePosition).toBeUndefined();
      expect(playerState.openHands).toBeUndefined();
      expect(playerState.mySeat).toBe(0);
      expect(playerState.myHand!.length).toBeGreaterThanOrEqual(13);
      expect(playerState.opponents).toHaveLength(3);
    });

    it('promotes queued spectators to bot seats on nextRound() FIFO and resets winCount', () => {
      room.addPlayer('host-1', 'HostPlayer');
      room.fillWithBots();
      room.startGame();

      // Bot wins in seat 1, give them some winCount
      room.players[1]!.winCount = 3;

      room.addSpectator('spec-1', 'Alice');
      room.addSpectator('spec-2', 'Bob');

      // End round
      room.status = 'ROUND_OVER';
      room.roundResult = { isDraw: true };

      room.nextRound();

      // Seat 0 was host-1 (human) -> remains host-1
      expect(room.players[0]!.id).toBe('host-1');
      expect(room.players[0]!.isBot).toBe(false);

      // Seat 1 was a bot -> taken over by first spectator (Alice)
      expect(room.players[1]!.id).toBe('spec-1');
      expect(room.players[1]!.nickname).toBe('Alice');
      expect(room.players[1]!.isBot).toBe(false);
      expect(room.players[1]!.isConnected).toBe(true);
      expect(room.players[1]!.winCount).toBe(0);

      // Seat 2 was a bot -> taken over by second spectator (Bob)
      expect(room.players[2]!.id).toBe('spec-2');
      expect(room.players[2]!.nickname).toBe('Bob');
      expect(room.players[2]!.isBot).toBe(false);
      expect(room.players[2]!.isConnected).toBe(true);
      expect(room.players[2]!.winCount).toBe(0);

      // Seat 3 remains bot
      expect(room.players[3]!.isBot).toBe(true);

      // Both spectators removed from queue and spectators map
      expect(room.spectators.size).toBe(0);
      expect(room.spectatorQueue).toHaveLength(0);

      // Game started new round
      expect(room.status).toBe('PLAYING');
    });

    it('auto-advances ROUND_OVER via 8s timer when all seated players are bots and spectator is queued', () => {
      vi.useFakeTimers();

      room.fillWithBots();
      room.startGame();

      room.addSpectator('spec-1', 'Alice');

      room.status = 'ROUND_OVER';
      room.roundResult = { isDraw: true };
      room.checkRoundOverAutoAdvance();

      expect(room.status).toBe('ROUND_OVER');

      // Fast-forward 8 seconds
      vi.advanceTimersByTime(8000);

      // Game started new round (either PLAYING on next turn or CLAIM_PHASE if seat 0 can claim discard)
      expect(['PLAYING', 'CLAIM_PHASE']).toContain(room.status);
      expect(room.players[0]!.id).toBe('spec-1');
      expect(room.players[0]!.isBot).toBe(false);

      vi.useRealTimers();
    });

    it('does not destroy room when human leaves if spectators are queued, and migrates host to spectator', () => {
      room.addPlayer('host-1', 'HostPlayer');
      room.fillWithBots();
      room.startGame();

      room.addSpectator('spec-1', 'Alice');

      const result = room.handlePlayerLeave('host-1');
      expect(result.roomDestroyed).toBe(false);
      expect(room.hostId).toBe('spec-1');

      // Removing the spectator now destroys the room as no humans remain
      const specLeave = room.handlePlayerLeave('spec-1');
      expect(specLeave.roomDestroyed).toBe(true);
    });
  });

  describe('Secret Cheat Vision (per-socket openHands)', () => {
    it('reveals openHands ONLY to seated player with cheat vision enabled while keeping other seated players concealed', () => {
      room.addPlayer('p0', 'Player 0');
      room.addPlayer('p1', 'Player 1');
      room.fillWithBots();
      room.startGame();

      // Initially neither seated player sees openHands
      expect(room.getSanitizedState('p0').openHands).toBeUndefined();
      expect(room.getSanitizedState('p1').openHands).toBeUndefined();

      // Enable cheat vision for p0 only
      room.setCheatVision('p0', true);

      const p0State = room.getSanitizedState('p0');
      expect(p0State.isSpectator).toBe(false);
      expect(p0State.spectatorQueuePosition).toBeUndefined();
      expect(p0State.mySeat).toBe(0);
      expect(p0State.myHand!.length).toBeGreaterThanOrEqual(13);
      expect(p0State.openHands).toBeDefined();
      expect(Object.keys(p0State.openHands!)).toHaveLength(4);
      for (let s = 0; s < 4; s++) {
        expect(p0State.openHands![s].length).toBeGreaterThanOrEqual(13);
      }

      // p1 must STILL receive openHands: undefined
      const p1State = room.getSanitizedState('p1');
      expect(p1State.isSpectator).toBe(false);
      expect(p1State.openHands).toBeUndefined();
    });

    it('revokes openHands when cheat vision is disabled or when player leaves/disconnects', () => {
      room.addPlayer('p0', 'Player 0');
      room.addPlayer('p1', 'Player 1');
      room.fillWithBots();
      room.startGame();

      // Enable then disable for p0
      room.setCheatVision('p0', true);
      expect(room.getSanitizedState('p0').openHands).toBeDefined();

      room.setCheatVision('p0', false);
      expect(room.cheatSockets.has('p0')).toBe(false);
      expect(room.getSanitizedState('p0').openHands).toBeUndefined();

      // Enable for p1, then p1 leaves (disconnects)
      room.setCheatVision('p1', true);
      expect(room.cheatSockets.has('p1')).toBe(true);
      expect(room.getSanitizedState('p1').openHands).toBeDefined();

      room.handlePlayerLeave('p1');
      expect(room.cheatSockets.has('p1')).toBe(false);
      expect(room.getSanitizedState('p1').openHands).toBeUndefined();

      // Also verify removePlayer cleans up cheatSockets
      room.setCheatVision('p0', true);
      expect(room.cheatSockets.has('p0')).toBe(true);
      room.removePlayer('p0');
      expect(room.cheatSockets.has('p0')).toBe(false);
      expect(room.getSanitizedState('p0').openHands).toBeUndefined();
    });
  });

  describe('Full 14-Tile Winner Reveal in RoundResult', () => {
    it('delivers winnerNickname, sorted winningHand (including winningTile), and winningMelds to non-winner seated players on discard HU', () => {
      const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
      room.addPlayer('s0', 'Alice');
      room.addPlayer('s1', 'Bob');
      room.addPlayer('s2', 'Charlie');
      room.fillWithBots();
      room.dealerSeat = 0;
      room.startGame();

      // Seat 0 has 1 exposed Pong meld (3 tiles) + 10 concealed tiles waiting on Tong 9
      room.players[0]!.melds = [
        {
          type: 'pong',
          tiles: [t('dragon', 'red', 0), t('dragon', 'red', 1), t('dragon', 'red', 2)],
          sourceSeat: 3,
          isConcealed: false,
        },
      ];
      room.players[0]!.hand = [
        t('wan', 9, 0), t('wan', 7, 0), t('wan', 8, 0),
        t('tiao', 6, 0), t('tiao', 4, 0), t('tiao', 5, 0),
        t('tong', 9, 0), t('tong', 3, 0), t('tong', 1, 0), t('tong', 2, 0),
      ];
      room.hands[0] = room.players[0]!.hand;

      // Keep other seats clear of claims
      room.players[1]!.hand = [t('wind', 'east', 0)];
      room.hands[1] = room.players[1]!.hand;
      room.players[3]!.hand = [t('wind', 'north', 0)];
      room.hands[3] = room.players[3]!.hand;

      // Seat 2 discards Tong 9
      const winningDiscard = t('tong', 9, 1);
      room.players[2]!.hand = [winningDiscard, t('wind', 'west', 0)];
      room.hands[2] = room.players[2]!.hand;
      room.currentTurnSeat = 2;

      room.onTurnDiscard(2, winningDiscard.id);
      expect(room.status).toBe('CLAIM_PHASE');
      expect(room.eligibleClaimants.get(0)?.canHu).toBe(true);

      room.onClaimAction(0, 'hu');
      expect(room.status).toBe('ROUND_OVER');

      // Seat 1 (normal seated non-winner, no cheat vision) receives full 14-tile reveal
      const seat1State = room.getSanitizedState('s1');
      expect(seat1State.openHands).toBeUndefined();
      expect(seat1State.roundResult).toBeDefined();
      expect(seat1State.roundResult?.winnerSeat).toBe(0);
      expect(seat1State.roundResult?.winnerNickname).toBe('Alice');
      expect(seat1State.roundResult?.winningTile?.id).toBe(winningDiscard.id);
      expect(seat1State.roundResult?.winningMelds).toHaveLength(1);
      expect(seat1State.roundResult?.winningMelds?.[0].tiles).toHaveLength(3);
      expect(seat1State.roundResult?.winningHand).toHaveLength(11);
      expect(
        seat1State.roundResult?.winningHand?.some((tile) => tile.id === winningDiscard.id)
      ).toBe(true);

      const totalRevealedTiles =
        (seat1State.roundResult?.winningHand?.length ?? 0) +
        (seat1State.roundResult?.winningMelds?.reduce((sum, m) => sum + m.tiles.length, 0) ?? 0);
      expect(totalRevealedTiles).toBeGreaterThanOrEqual(14);
    });

    it('delivers winnerNickname, winningHand, and winningMelds to non-winner seated players on Tsumo HU', () => {
      const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
      room.addPlayer('s0', 'Alice');
      room.addPlayer('s1', 'Bob');
      room.fillWithBots();
      room.dealerSeat = 0;
      room.startGame();

      // Seat 1 has 1 exposed meld + 10 concealed tiles waiting on Tong 9
      room.players[1]!.melds = [
        {
          type: 'chow',
          tiles: [t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0)],
          sourceSeat: 0,
          isConcealed: false,
        },
      ];
      room.players[1]!.hand = [
        t('tiao', 4, 0), t('tiao', 5, 0), t('tiao', 6, 0),
        t('wan', 7, 0), t('wan', 8, 0), t('wan', 9, 0),
        t('dragon', 'green', 0), t('dragon', 'green', 1), t('dragon', 'green', 2),
        t('tong', 9, 0),
      ];
      room.hands[1] = room.players[1]!.hand;

      // Clear bots so Seat 0's discard auto-passes straight to Seat 1 drawing from wall
      room.players[2]!.hand = [t('wind', 'west', 0)];
      room.players[3]!.hand = [t('wind', 'north', 0)];

      const drawnWinningTile = t('tong', 9, 1);
      room.wall = [drawnWinningTile, t('wan', 1, 0)];

      const safeDiscard = t('wind', 'east', 0);
      room.players[0]!.hand = [safeDiscard, t('wind', 'south', 0)];
      room.hands[0] = room.players[0]!.hand;
      room.currentTurnSeat = 0;

      room.onTurnDiscard(0, safeDiscard.id);
      expect(room.status).toBe('ROUND_OVER');

      // Seat 0 (non-winner) sees Seat 1's complete winning hand + melds
      const seat0State = room.getSanitizedState('s0');
      expect(seat0State.roundResult?.isTsumo).toBe(true);
      expect(seat0State.roundResult?.winnerSeat).toBe(1);
      expect(seat0State.roundResult?.winnerNickname).toBe('Bob');
      expect(seat0State.roundResult?.winningTile?.id).toBe(drawnWinningTile.id);
      expect(seat0State.roundResult?.winningMelds).toHaveLength(1);
      expect(seat0State.roundResult?.winningHand).toHaveLength(11);
      expect(
        seat0State.roundResult?.winningHand?.some((tile) => tile.id === drawnWinningTile.id)
      ).toBe(true);
    });
  });

  describe('Pure Spectator Mode (Watch Only)', () => {
    it('adds pure spectator with queue position 0 without entering spectatorQueue and returns isPureSpectator + openHands', () => {
      room.addPlayer('p0', 'Host');
      room.fillWithBots();
      room.startGame();

      const purePos = room.addSpectator('pure-1', 'PureWatcher', {
        pureSpectator: true,
        clientId: 'client-pure-1',
      });
      expect(purePos).toBe(0);
      expect(room.spectators.get('pure-1')?.pureSpectator).toBe(true);
      expect(room.spectators.get('pure-1')?.clientId).toBe('client-pure-1');
      expect(room.spectatorQueue).toEqual([]);

      // Duplicate add still returns 0 and never pushes to queue
      expect(room.addSpectator('pure-1', 'PureWatcher', { pureSpectator: true })).toBe(0);
      expect(room.spectatorQueue).toEqual([]);

      // Also add a normal queued spectator
      const queuedPos = room.addSpectator('queued-1', 'QueuedWatcher');
      expect(queuedPos).toBe(1);
      expect(room.spectatorQueue).toEqual(['queued-1']);

      // Pure spectator sanitized state
      const pureState = room.getSanitizedState('pure-1');
      expect(pureState.isSpectator).toBe(true);
      expect(pureState.isPureSpectator).toBe(true);
      expect(pureState.spectatorQueuePosition).toBeUndefined();
      expect(pureState.mySeat).toBeUndefined();
      expect(pureState.myHand).toEqual([]);
      expect(pureState.openHands).toBeDefined();
      expect(Object.keys(pureState.openHands!)).toHaveLength(4);

      // Queued spectator sanitized state
      const queuedState = room.getSanitizedState('queued-1');
      expect(queuedState.isSpectator).toBe(true);
      expect(queuedState.isPureSpectator).toBeFalsy();
      expect(queuedState.spectatorQueuePosition).toBe(1);
    });

    it('never promotes pure spectator on handlePlayerLeave or nextRound and returns departedNickname', () => {
      room.addPlayer('host-1', 'HostPlayer');
      room.fillWithBots();
      room.startGame();

      room.addSpectator('pure-1', 'PureWatcher', { pureSpectator: true });
      room.addSpectator('queued-1', 'QueuedAlice');

      // Seated player leaves -> returns departedNickname; pure spectator is NOT promoted
      const leaveRes = room.handlePlayerLeave('host-1');
      expect(leaveRes.roomDestroyed).toBe(false);
      expect(leaveRes.departedNickname).toBe('HostPlayer');
      expect(room.hostId).toBe('queued-1');
      expect(room.spectators.has('pure-1')).toBe(true);

      // Next round promotes queued spectator into bot seat, but pure spectator stays pure spectator
      room.status = 'ROUND_OVER';
      room.roundResult = { isDraw: true };
      const promoted = room.nextRound();
      expect(promoted).toEqual(['QueuedAlice']);
      expect(room.players[0]!.id).toBe('queued-1');
      expect(room.players.some((p) => p?.id === 'pure-1')).toBe(false);
      expect(room.spectators.has('pure-1')).toBe(true);
      expect(room.spectators.get('pure-1')?.pureSpectator).toBe(true);

      // Pure spectator leaves -> returns departedNickname
      const pureLeave = room.handlePlayerLeave('pure-1');
      expect(pureLeave.departedNickname).toBe('PureWatcher');
      expect(room.spectators.has('pure-1')).toBe(false);
    });
  });

  describe('iOS Safari 60-Second Disconnect Grace Period & clientId Rejoin (Task 3)', () => {
    it('preserves seated player and queued spectator during 60s grace window on handleSocketDisconnect', () => {
      vi.useFakeTimers();
      try {
        room.addPlayer('p0', 'Alice', 'client-alice');
        room.addPlayer('p1', 'Bob', 'client-bob');
        room.fillWithBots();
        room.startGame();

        room.addSpectator('spec-1', 'Charlie', { clientId: 'client-charlie' });
        room.addSpectator('spec-2', 'Dana', { clientId: 'client-dana' });

        expect(room.disconnectGraceMs).toBe(60_000);

        const onExpiredPlayer = vi.fn();
        const playerDisc = room.handleSocketDisconnect('p0', onExpiredPlayer);
        expect(playerDisc).toEqual({ pending: true, nickname: 'Alice', isSpectator: false });
        expect(room.players[0]!.isBot).toBe(false);
        expect(room.players[0]!.isConnected).toBe(false);
        expect(room.players[0]!.id).toBe('p0');
        expect(room.hostId).toBe('p0');

        const onExpiredSpec = vi.fn();
        const specDisc = room.handleSocketDisconnect('spec-1', onExpiredSpec);
        expect(specDisc).toEqual({ pending: true, nickname: 'Charlie', isSpectator: true });
        expect(room.spectators.get('spec-1')?.isConnected).toBe(false);
        expect(room.spectatorQueue).toEqual(['spec-1', 'spec-2']);

        // Advance 59s -> still in grace window, neither expired
        vi.advanceTimersByTime(59_000);
        expect(onExpiredPlayer).not.toHaveBeenCalled();
        expect(onExpiredSpec).not.toHaveBeenCalled();
        expect(room.players[0]!.isBot).toBe(false);
        expect(room.spectatorQueue).toEqual(['spec-1', 'spec-2']);
      } finally {
        vi.useRealTimers();
      }
    });

    it('rejoinByClientId cancels grace timer, rebinds socketId, restores isConnected, and migrates hostId, cheatSockets, and spectatorQueue position', () => {
      vi.useFakeTimers();
      try {
        room.addPlayer('host-old', 'Alice', 'client-alice');
        room.addPlayer('p1', 'Bob', 'client-bob');
        room.fillWithBots();
        room.startGame();

        room.setCheatVision('host-old', true);
        room.addSpectator('spec-old-1', 'Charlie', { clientId: 'client-charlie' });
        room.addSpectator('spec-2', 'Dana', { clientId: 'client-dana' });
        room.setCheatVision('spec-old-1', true);

        const originalHandIds = room.players[0]!.hand.map((t) => t.id);

        const onExpiredHost = vi.fn();
        const onExpiredSpec = vi.fn();
        room.handleSocketDisconnect('host-old', onExpiredHost);
        room.handleSocketDisconnect('spec-old-1', onExpiredSpec);

        // Advance 30s then rejoin both with new socket IDs
        vi.advanceTimersByTime(30_000);

        const hostRejoin = room.rejoinByClientId('host-new', 'client-alice');
        expect(hostRejoin).toEqual({
          ok: true,
          isSpectator: false,
          seat: 0,
          nickname: 'Alice',
          oldSocketId: 'host-old',
        });
        expect(room.players[0]!.id).toBe('host-new');
        expect(room.players[0]!.isBot).toBe(false);
        expect(room.players[0]!.isConnected).toBe(true);
        expect(room.players[0]!.hand.map((t) => t.id)).toEqual(originalHandIds);
        expect(room.hostId).toBe('host-new');
        expect(room.cheatSockets.has('host-old')).toBe(false);
        expect(room.cheatSockets.has('host-new')).toBe(true);

        const specRejoin = room.rejoinByClientId('spec-new-1', 'client-charlie');
        expect(specRejoin).toEqual({
          ok: true,
          isSpectator: true,
          nickname: 'Charlie',
          oldSocketId: 'spec-old-1',
        });
        expect(room.spectators.has('spec-old-1')).toBe(false);
        expect(room.spectators.get('spec-new-1')?.isConnected).toBe(true);
        expect(room.spectatorQueue).toEqual(['spec-new-1', 'spec-2']);
        expect(room.cheatSockets.has('spec-old-1')).toBe(false);
        expect(room.cheatSockets.has('spec-new-1')).toBe(true);

        // Advance past original 60s grace period -> neither expires!
        vi.advanceTimersByTime(60_000);
        expect(onExpiredHost).not.toHaveBeenCalled();
        expect(onExpiredSpec).not.toHaveBeenCalled();
        expect(room.players[0]!.isBot).toBe(false);
        expect(room.players[0]!.id).toBe('host-new');
        expect(room.spectatorQueue).toEqual(['spec-new-1', 'spec-2']);
      } finally {
        vi.useRealTimers();
      }
    });

    it('executes handlePlayerLeave when disconnect grace timer expires (botifies player in game, promotes queued spectator in lobby, triggers onExpired)', () => {
      vi.useFakeTimers();
      try {
        // 1. Active game expiry -> botifies player and migrates host
        room.addPlayer('host-1', 'Alice', 'client-alice');
        room.addPlayer('guest-1', 'Bob', 'client-bob');
        room.fillWithBots();
        room.startGame();
        room.currentTurnSeat = 1;

        const onExpiredActive = vi.fn();
        room.handleSocketDisconnect('host-1', onExpiredActive);
        expect(room.players[0]!.isBot).toBe(false);

        vi.advanceTimersByTime(60_000);

        expect(onExpiredActive).toHaveBeenCalledTimes(1);
        expect(onExpiredActive).toHaveBeenCalledWith(
          expect.objectContaining({
            roomDestroyed: false,
            migratedHostId: 'guest-1',
            departedNickname: 'Alice',
          })
        );
        expect(room.players[0]!.isBot).toBe(true);
        expect(room.players[0]!.nickname).toBe('Bot (Alice)');
        expect(room.hostId).toBe('guest-1');

        // 2. Waiting lobby expiry with queued spectator -> promotes queued spectator
        const lobbyRoom = new GameRoom('LOBBY1', '4P');
        lobbyRoom.addPlayer('p0', 'P0', 'c0');
        lobbyRoom.addPlayer('p1', 'P1', 'c1');
        lobbyRoom.addPlayer('p2', 'P2', 'c2');
        lobbyRoom.addPlayer('p3', 'P3', 'c3');
        lobbyRoom.addSpectator('spec-q', 'QueuedSpec', { clientId: 'c-spec' });

        const onExpiredLobby = vi.fn();
        lobbyRoom.handleSocketDisconnect('p1', onExpiredLobby);
        vi.advanceTimersByTime(60_000);

        expect(onExpiredLobby).toHaveBeenCalledWith(
          expect.objectContaining({
            roomDestroyed: false,
            departedNickname: 'P1',
            promotedNickname: 'QueuedSpec',
          })
        );
        expect(lobbyRoom.players[1]!.id).toBe('spec-q');
        expect(lobbyRoom.players[1]!.nickname).toBe('QueuedSpec');
        expect(lobbyRoom.spectators.has('spec-q')).toBe(false);
        expect(lobbyRoom.spectatorQueue).toEqual([]);
        lobbyRoom.destroy();
      } finally {
        vi.useRealTimers();
      }
    });

    it('explicit handlePlayerLeave converts immediately and cancels pending grace timer; destroy() clears all grace timers', () => {
      vi.useFakeTimers();
      try {
        room.addPlayer('p0', 'Alice', 'c0');
        room.addPlayer('p1', 'Bob', 'c1');
        room.fillWithBots();
        room.startGame();
        room.currentTurnSeat = 1;

        const onExpired = vi.fn();
        room.handleSocketDisconnect('p0', onExpired);

        // Explicit leave runs immediately and clears pending timer
        const res = room.handlePlayerLeave('p0');
        expect(res.roomDestroyed).toBe(false);
        expect(room.players[0]!.isBot).toBe(true);

        vi.advanceTimersByTime(60_000);
        expect(onExpired).not.toHaveBeenCalled();

        // destroy() clears pending timers
        const onExpiredBob = vi.fn();
        room.handleSocketDisconnect('p1', onExpiredBob);
        room.destroy();
        vi.advanceTimersByTime(60_000);
        expect(onExpiredBob).not.toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('Admin Room Summary (getAdminSummary)', () => {
    it('returns createdAt, onlineHumanCount, seatedCount, players, and spectators with exact queuePosition', () => {
      vi.useFakeTimers();
      try {
        const baseTime = 1_700_000_000_000;
        vi.setSystemTime(baseTime);

        const adminRoom = new GameRoom('ADM01', '4P');
        expect(adminRoom.createdAt).toBe(baseTime);

        adminRoom.addPlayer('s0', 'Alice', 'c0');
        adminRoom.addPlayer('s1', 'Bob', 'c1');
        adminRoom.fillWithBots();

        // Disconnect Bob (seat 1) during grace window
        adminRoom.handleSocketDisconnect('s1');

        // Add queued spectators and pure spectator
        adminRoom.addSpectator('spec-q1', 'Charlie', { pureSpectator: false, clientId: 'c-q1' });
        adminRoom.addSpectator('spec-pure', 'Diana', { pureSpectator: true, clientId: 'c-pure' });
        adminRoom.addSpectator('spec-q2', 'Evan', { pureSpectator: false, clientId: 'c-q2' });

        // Disconnect pure spectator to verify spectator isConnected reporting
        adminRoom.handleSocketDisconnect('spec-pure');

        const summary = adminRoom.getAdminSummary();

        expect(summary.roomId).toBe('ADM01');
        expect(summary.mode).toBe('4P');
        expect(summary.status).toBe('WAITING_LOBBY');
        expect(summary.createdAt).toBe(baseTime);
        expect(summary.capacity).toBe(4);
        expect(summary.seatedCount).toBe(4);
        expect(summary.onlineHumanCount).toBe(1); // Alice online; Bob disconnected; seats 2-3 are bots

        expect(summary.players).toEqual([
          { seat: 0, nickname: 'Alice', isBot: false, isConnected: true, isHost: true },
          { seat: 1, nickname: 'Bob', isBot: false, isConnected: false, isHost: false },
          { seat: 2, nickname: 'Bot 2', isBot: true, isConnected: true, isHost: false },
          { seat: 3, nickname: 'Bot 3', isBot: true, isConnected: true, isHost: false },
        ]);

        expect(summary.spectatorCount).toBe(3);
        expect(summary.spectators).toEqual([
          { nickname: 'Charlie', isPureSpectator: false, isConnected: true, queuePosition: 1 },
          { nickname: 'Diana', isPureSpectator: true, isConnected: false, queuePosition: undefined },
          { nickname: 'Evan', isPureSpectator: false, isConnected: true, queuePosition: 2 },
        ]);

        adminRoom.destroy();
      } finally {
        vi.useRealTimers();
      }
    });

    it('reports partial seating in WAITING_LOBBY and never marks bots as host', () => {
      room.addPlayer('s0', 'HostPlayer');
      const lobbySummary = room.getAdminSummary();
      expect(lobbySummary.capacity).toBe(4);
      expect(lobbySummary.seatedCount).toBe(1);
      expect(lobbySummary.onlineHumanCount).toBe(1);
      expect(lobbySummary.players).toEqual([
        { seat: 0, nickname: 'HostPlayer', isBot: false, isConnected: true, isHost: true },
      ]);
      expect(lobbySummary.spectatorCount).toBe(0);
      expect(lobbySummary.spectators).toEqual([]);

      // Start game with bots + spectator, then host leaves -> seat 0 becomes bot while hostSeat is -1
      room.fillWithBots();
      room.startGame();
      room.addSpectator('spec-1', 'Watcher');
      room.handlePlayerLeave('s0');

      const afterLeave = room.getAdminSummary();
      expect(afterLeave.onlineHumanCount).toBe(0);
      expect(afterLeave.players.every((p) => p.isBot && !p.isHost)).toBe(true);
      expect(afterLeave.spectatorCount).toBe(1);
      expect(afterLeave.spectators[0]).toEqual({
        nickname: 'Watcher',
        isPureSpectator: false,
        isConnected: true,
        queuePosition: 1,
      });
    });
  });
});
