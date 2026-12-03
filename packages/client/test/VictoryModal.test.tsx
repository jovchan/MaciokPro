// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { VictoryModal } from '../src/components/VictoryModal';
import { RoundResult, createTile } from '@mahcok/shared';

describe('VictoryModal Component', () => {
  const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);

  it('renders draw banner when round is draw (Huang Zhuang)', () => {
    const roundResult: RoundResult = {
      isDraw: true,
    };

    render(<VictoryModal isOpen={true} roundResult={roundResult} onNextRound={() => {}} />);
    expect(screen.getByText(/Draw|Seri|Huang Zhuang/i)).toBeDefined();
    expect(screen.getByRole('button', { name: /next round|ronde berikutnya/i })).toBeDefined();
  });

  it('renders winner announcement, tai breakdown table, and next round button', () => {
    const onNextRound = vi.fn();
    const winningTile = t('dragon', 'red', 0);
    const roundResult: RoundResult = {
      isDraw: false,
      winnerSeat: 0,
      discarderSeat: 2,
      winningTile,
      taiBreakdown: {
        totalTai: 3,
        items: [
          { name: 'Base Win', tai: 1 },
          { name: 'Red Dragon Pong', tai: 1 },
          { name: 'Discard Win', tai: 1 },
        ],
      },
    };

    render(
      <VictoryModal
        isOpen={true}
        roundResult={roundResult}
        playerNames={{ 0: 'Jovia', 1: 'Bot 1', 2: 'Bot 2', 3: 'Bot 3' }}
        winStats={{ 0: 2, 1: 0, 2: 1, 3: 0 }}
        winningHand={[t('tong', 1), t('tong', 2), t('tong', 3), winningTile]}
        onNextRound={onNextRound}
      />
    );

    expect(screen.getByText(/Jovia HU!/i)).toBeDefined();
    expect(screen.getByText('Base Win')).toBeDefined();
    expect(screen.getByText('Red Dragon Pong')).toBeDefined();
    expect(screen.getByText(/3 Tai/i)).toBeDefined();

    const nextBtn = screen.getByRole('button', { name: /next round|ronde berikutnya/i });
    fireEvent.click(nextBtn);
    expect(onNextRound).toHaveBeenCalledTimes(1);
  });

  it('renders Exit button and triggers onExit when clicked', () => {
    const onExit = vi.fn();
    const roundResult: RoundResult = { isDraw: true };

    render(
      <VictoryModal
        isOpen={true}
        roundResult={roundResult}
        onNextRound={() => {}}
        onExit={onExit}
      />
    );

    const exitBtn = screen.getByRole('button', { name: /exit|keluar/i });
    expect(exitBtn).toBeDefined();
    fireEvent.click(exitBtn);
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('renders disabled "Waiting for Host..." button when canNextRound is false', () => {
    const onNextRound = vi.fn();
    const roundResult: RoundResult = { isDraw: true };

    render(
      <VictoryModal
        isOpen={true}
        roundResult={roundResult}
        onNextRound={onNextRound}
        canNextRound={false}
      />
    );

    const btn = screen.getByRole('button', { name: /waiting for host/i }) as HTMLButtonElement;
    expect(btn).toBeDefined();
    expect(btn.disabled).toBe(true);

    fireEvent.click(btn);
    expect(onNextRound).not.toHaveBeenCalled();
  });

  it('renders winnerNickname, exposed melds, and full 14 winning tiles directly from roundResult even without winningHand prop', () => {
    const winningTile = t('tong', 9, 1);
    const roundResult: RoundResult = {
      isDraw: false,
      winnerSeat: 2,
      winnerNickname: 'Budi',
      discarderSeat: 0,
      winningTile,
      winningMelds: [
        {
          type: 'pong',
          tiles: [t('dragon', 'red', 0), t('dragon', 'red', 1), t('dragon', 'red', 2)],
          sourceSeat: 1,
          isConcealed: false,
        },
      ],
      winningHand: [
        t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0),
        t('tong', 9, 0), winningTile,
        t('tiao', 4, 0), t('tiao', 5, 0), t('tiao', 6, 0),
        t('wan', 7, 0), t('wan', 8, 0), t('wan', 9, 0),
      ],
      taiBreakdown: {
        totalTai: 2,
        items: [{ name: 'Base Win', tai: 1 }, { name: 'Red Dragon Pong', tai: 1 }],
      },
    };

    render(<VictoryModal isOpen={true} roundResult={roundResult} onNextRound={() => {}} />);

    expect(screen.getByText(/Budi HU!/i)).toBeDefined();

    const meldsContainer = screen.getByTestId('victory-winning-melds');
    const handContainer = screen.getByTestId('victory-winning-hand');
    expect(meldsContainer).toBeDefined();
    expect(handContainer).toBeDefined();

    const meldTiles = meldsContainer.querySelectorAll('.mahjong-tile');
    const handTiles = handContainer.querySelectorAll('.mahjong-tile');
    expect(meldTiles.length).toBe(3);
    expect(handTiles.length).toBe(11);
    expect(meldTiles.length + handTiles.length).toBe(14);
  });
});
