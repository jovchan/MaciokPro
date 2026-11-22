// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { TableCenter } from '../src/components/TableCenter';
import { createTile } from '@mahcok/shared';

describe('TableCenter Component', () => {
  const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);

  it('renders table wind, wall count, and turn indicator', () => {
    render(
      <TableCenter
        tableWind="east"
        wallCount={64}
        currentTurnSeat={0}
        mySeat={0}
        turnSecondsLeft={12}
      />
    );

    expect(screen.getByText('East')).toBeDefined();
    expect(screen.getByText('東')).toBeDefined();
    expect(screen.getByText(/64/)).toBeDefined();
    expect(screen.getByText(/Your Turn/i)).toBeDefined();
    expect(screen.getByText(/12/)).toBeDefined();
  });

  it('renders discard pool and highlights the last discard tile with pulse class', () => {
    const discard1 = t('tong', 1, 0);
    const lastDiscard = t('wan', 9, 0);

    render(
      <TableCenter
        tableWind="east"
        wallCount={40}
        currentTurnSeat={1}
        mySeat={0}
        discards={[discard1, lastDiscard]}
        lastDiscard={lastDiscard}
        lastDiscardSeat={1}
      />
    );

    const firstDiscardBtn = screen.getByRole('button', { name: /dots 1|tong 1/i });
    expect(firstDiscardBtn).toBeDefined();
    expect(firstDiscardBtn.className).not.toContain('last-discard-pulse');

    const lastDiscardBtn = screen.getByRole('button', { name: /characters 9|wan 9/i });
    expect(lastDiscardBtn).toBeDefined();
    expect(lastDiscardBtn.className).toContain('tile-last-discard');
    expect(lastDiscardBtn.className).toContain('last-discard-pulse');
  });

  it('adds last-discard-pulse to the last item in discard pool even if lastDiscard prop is omitted', () => {
    const discard1 = t('tong', 1, 0);
    const discard2 = t('wan', 5, 0);

    render(
      <TableCenter
        tableWind="east"
        wallCount={40}
        currentTurnSeat={1}
        mySeat={0}
        discards={[discard1, discard2]}
      />
    );

    const firstBtn = screen.getByRole('button', { name: /dots 1|tong 1/i });
    expect(firstBtn.className).not.toContain('last-discard-pulse');

    const lastBtn = screen.getByRole('button', { name: /characters 5|wan 5/i });
    expect(lastBtn.className).toContain('last-discard-pulse');
  });

  it('only pulses explicit lastDiscard when it is not the last item in discards array', () => {
    const discard1 = t('tong', 1, 0);
    const discard2 = t('wan', 5, 0);
    const discard3 = t('tiao', 9, 0);

    render(
      <TableCenter
        tableWind="east"
        wallCount={40}
        currentTurnSeat={1}
        mySeat={0}
        discards={[discard1, discard2, discard3]}
        lastDiscard={discard2}
      />
    );

    const btn1 = screen.getByRole('button', { name: /dots 1|tong 1/i });
    const btn2 = screen.getByRole('button', { name: /characters 5|wan 5/i });
    const btn3 = screen.getByRole('button', { name: /bamboo 9|tiao 9/i });

    expect(btn1.className).not.toContain('last-discard-pulse');
    expect(btn2.className).toContain('last-discard-pulse');
    expect(btn3.className).not.toContain('last-discard-pulse');
  });

  it('renders default maxTurnSeconds 60 when turnSecondsLeft is 60 or fallback', () => {
    render(
      <TableCenter
        tableWind="east"
        wallCount={45}
        currentTurnSeat={0}
        mySeat={0}
        turnSecondsLeft={60}
      />
    );

    expect(screen.getByText('60')).toBeDefined();
  });

  it('renders custom maxTurnSeconds 30 when fast tempo is used', () => {
    render(
      <TableCenter
        tableWind="east"
        wallCount={60}
        currentTurnSeat={0}
        mySeat={0}
        turnSecondsLeft={30}
        maxTurnSeconds={30}
      />
    );

    expect(screen.getByText('30')).toBeDefined();
  });
});
