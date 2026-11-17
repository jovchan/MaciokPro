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
    expect(screen.getByText(/LEWAT/i)).toBeDefined();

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

    // Multiple chow options should appear
    const chowOptions = screen.getAllByRole('button', { name: /pilih chow/i });
    expect(chowOptions.length).toBe(2);

    fireEvent.click(chowOptions[0]);
    expect(onAction).toHaveBeenCalledWith('chow', chow1);
  });
});
