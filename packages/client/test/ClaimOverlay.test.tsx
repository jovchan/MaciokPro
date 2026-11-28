// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { ClaimOverlay } from '../src/components/ClaimOverlay';
import { createTile } from '@mahcok/shared';

describe('ClaimOverlay Component', () => {
  it('renders Pong, Chow, Kong and Pass buttons when options are present', () => {
    const onAction = vi.fn();
    render(
      <ClaimOverlay
        options={{ canPong: true, canKong: false, canChow: true, validChows: [] }}
        secondsLeft={5}
        onAction={onAction}
      />
    );
    expect(screen.getByText(/PONG/i)).toBeDefined();
    expect(screen.getByText(/CHOW/i)).toBeDefined();
    expect(screen.getByText(/PASS|LEWAT/i)).toBeDefined();

    fireEvent.click(screen.getByText(/PONG/i));
    expect(onAction).toHaveBeenCalledWith('pong');
  });

  it('renders Hu button when canHu is true and triggers Hu action', () => {
    const onAction = vi.fn();
    render(
      <ClaimOverlay
        options={{ canPong: false, canKong: false, canChow: false, canHu: true, validChows: [] }}
        secondsLeft={6}
        onAction={onAction}
      />
    );
    const huBtn = screen.getByText(/HU/i);
    expect(huBtn).toBeDefined();

    fireEvent.click(huBtn);
    expect(onAction).toHaveBeenCalledWith('hu');
  });

  it('renders only HU and PASS buttons when canHu is true and others are false', () => {
    const onAction = vi.fn();
    render(
      <ClaimOverlay
        options={{ canHu: true, canPong: false, canChow: false, canKong: false }}
        secondsLeft={6}
        onAction={onAction}
      />
    );
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(2);
    expect(screen.getByRole('button', { name: /HU/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /PASS/i })).toBeDefined();
    expect(screen.queryByRole('button', { name: /PONG/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /KONG/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /CHOW/i })).toBeNull();
  });

  it('renders HU, PONG, and PASS buttons when multiple actions are eligible without non-eligible buttons', () => {
    const onAction = vi.fn();
    render(
      <ClaimOverlay
        options={{ canHu: true, canPong: true, canChow: false, canKong: false }}
        secondsLeft={6}
        onAction={onAction}
      />
    );
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(3);
    expect(screen.getByRole('button', { name: /HU/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /PONG/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /PASS/i })).toBeDefined();
    expect(screen.queryByRole('button', { name: /KONG/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /CHOW/i })).toBeNull();
  });

  it('allows user to pick specific Chow combination when multiple validChows exist', () => {
    const onAction = vi.fn();
    const chow1 = [createTile('tong', 2, 0), createTile('tong', 3, 0)];
    const chow2 = [createTile('tong', 3, 0), createTile('tong', 5, 0)];

    render(
      <ClaimOverlay
        options={{ canPong: false, canKong: false, canChow: true, validChows: [chow1, chow2] }}
        secondsLeft={7}
        onAction={onAction}
      />
    );

    // Click Chow to open selector
    fireEvent.click(screen.getByText(/CHOW/i));

    // Multiple chow options should appear side-by-side horizontally
    const chowOptions = screen.getAllByRole('button', { name: /select chow|pilih chow/i });
    expect(chowOptions.length).toBe(2);
    expect(screen.getByLabelText('Select Chow combination 1').style.flexDirection).toBe('row');

    fireEvent.click(chowOptions[0]);
    expect(onAction).toHaveBeenCalledWith('chow', chow1);
  });

  it('resets selectingChow state when options prop changes', () => {
    const onAction = vi.fn();
    const chow1 = [createTile('tong', 2, 0), createTile('tong', 3, 0)];
    const chow2 = [createTile('tong', 3, 0), createTile('tong', 5, 0)];

    const { rerender } = render(
      <ClaimOverlay
        options={{ canPong: true, canKong: false, canChow: true, validChows: [chow1, chow2] }}
        secondsLeft={7}
        onAction={onAction}
      />
    );

    // Open chow selector
    fireEvent.click(screen.getByText(/CHOW/i));
    expect(screen.getByText(/Select Chow:|Pilih Chow:/i)).toBeDefined();

    // Rerender with new options (e.g. next discard / action state)
    rerender(
      <ClaimOverlay
        options={{ canPong: true, canKong: false, canChow: false, validChows: [] }}
        secondsLeft={5}
        onAction={onAction}
      />
    );

    // Selecting chow mode should have reset; normal Pong/Lewat buttons appear
    expect(screen.queryByText(/Select Chow:|Pilih Chow:/i)).toBeNull();
    expect(screen.getByText(/PONG/i)).toBeDefined();
  });

  it('defaults to 20 seconds and shows urgent red styling when secondsLeft <= 5', () => {
    const onAction = vi.fn();
    const { rerender } = render(
      <ClaimOverlay
        options={{ canPong: true, canKong: false, canChow: false }}
        onAction={onAction}
      />
    );

    // Default countdown should be 20
    expect(screen.getByText('20')).toBeDefined();

    // Rerender with 5 seconds left (urgent state)
    rerender(
      <ClaimOverlay
        options={{ canPong: true, canKong: false, canChow: false }}
        secondsLeft={5}
        onAction={onAction}
      />
    );
    const textSpan = screen.getByText('5');
    expect(textSpan.style.color).toBe('rgb(248, 113, 113)'); // #f87171

    // Rerender with 10 seconds left (normal state)
    rerender(
      <ClaimOverlay
        options={{ canPong: true, canKong: false, canChow: false }}
        secondsLeft={10}
        onAction={onAction}
      />
    );
    const normalSpan = screen.getByText('10');
    expect(normalSpan.style.color).toBe('rgb(243, 244, 246)'); // #f3f4f6
  });

  it('preserves Chow combination selector across timer re-renders with fresh options object references', () => {
    const validChows = [
      [createTile('tong', 1, 0), createTile('tong', 2, 0)],
      [createTile('tong', 4, 0), createTile('tong', 5, 0)],
    ];
    const onAction = vi.fn();
    const { rerender } = render(
      <ClaimOverlay
        options={{ canPong: false, canKong: false, canChow: true, canHu: false, validChows }}
        secondsLeft={20}
        onAction={onAction}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /CHOW/i }));
    expect(screen.getByLabelText('Select Chow combination 1')).toBeDefined();

    // Simulate 1-second server tick producing a new options object with identical contents
    rerender(
      <ClaimOverlay
        options={{
          canPong: false,
          canKong: false,
          canChow: true,
          canHu: false,
          validChows: validChows.map((pair) => [...pair]),
        }}
        secondsLeft={19}
        onAction={onAction}
      />
    );

    expect(screen.getByLabelText('Select Chow combination 1')).toBeDefined();
  });

  it('uses iOS-friendly 44px minimum touch target height and touch-action manipulation on claim buttons', () => {
    render(
      <ClaimOverlay
        options={{ canPong: true, canKong: true, canChow: true, canHu: true }}
        onAction={vi.fn()}
      />
    );

    for (const label of [/HU/i, /PONG/i, /KONG/i, /CHOW/i, /PASS/i]) {
      const btn = screen.getByRole('button', { name: label });
      expect(btn.style.minHeight).toBe('44px');
      expect(btn.style.touchAction).toBe('manipulation');
    }
  });

  it('renders concise 1-line sub-labels under HU, PONG, KONG, CHOW when showHints is true and omits them when false', () => {
    const onAction = vi.fn();
    const { rerender } = render(
      <ClaimOverlay
        options={{ canHu: true, canPong: true, canKong: true, canChow: true }}
        onAction={onAction}
        showHints={true}
        language="en"
      />
    );

    expect(screen.getByTestId('claim-hint-hu').textContent).toMatch(/win/i);
    expect(screen.getByTestId('claim-hint-pong').textContent).toMatch(/3 identical/i);
    expect(screen.getByTestId('claim-hint-kong').textContent).toMatch(/4 identical/i);
    expect(screen.getByTestId('claim-hint-chow').textContent).toMatch(/3 tiles in sequence/i);

    for (const label of [/HU/i, /PONG/i, /KONG/i, /CHOW/i, /PASS/i]) {
      const btn = screen.getByRole('button', { name: label });
      expect(btn.style.minHeight).toBe('44px');
    }

    // Localized Indonesian hints
    rerender(
      <ClaimOverlay
        options={{ canHu: true, canPong: true, canKong: true, canChow: true }}
        onAction={onAction}
        showHints={true}
        language="id"
      />
    );
    expect(screen.getByTestId('claim-hint-hu').textContent).toMatch(/menang/i);
    expect(screen.getByTestId('claim-hint-pong').textContent).toMatch(/3 batu sama/i);
    expect(screen.getByTestId('claim-hint-kong').textContent).toMatch(/4 batu sama/i);
    expect(screen.getByTestId('claim-hint-chow').textContent).toMatch(/3 batu berurutan/i);

    // Hints omitted when showHints is false
    rerender(
      <ClaimOverlay
        options={{ canHu: true, canPong: true, canKong: true, canChow: true }}
        onAction={onAction}
        showHints={false}
        language="en"
      />
    );
    expect(screen.queryByTestId('claim-hint-hu')).toBeNull();
    expect(screen.queryByTestId('claim-hint-pong')).toBeNull();
    expect(screen.queryByTestId('claim-hint-kong')).toBeNull();
    expect(screen.queryByTestId('claim-hint-chow')).toBeNull();
  });
});
