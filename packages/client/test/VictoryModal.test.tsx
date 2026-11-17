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
    expect(screen.getByText(/Seri|Huang Zhuang/i)).toBeDefined();
    expect(screen.getByRole('button', { name: /ronde berikutnya/i })).toBeDefined();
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
          { name: 'Dasar Menang', tai: 1 },
          { name: 'Naga Merah', tai: 1 },
          { name: 'Tembak Discard', tai: 1 },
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
    expect(screen.getByText('Dasar Menang')).toBeDefined();
    expect(screen.getByText('Naga Merah')).toBeDefined();
    expect(screen.getByText(/3 Tai/i)).toBeDefined();

    const nextBtn = screen.getByRole('button', { name: /ronde berikutnya/i });
    fireEvent.click(nextBtn);
    expect(onNextRound).toHaveBeenCalledTimes(1);
  });
});
