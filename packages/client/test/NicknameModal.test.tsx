// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { NicknameModal } from '../src/components/NicknameModal';

describe('NicknameModal Component', () => {
  it('renders input for nickname and saves trimmed name', () => {
    const onSave = vi.fn();
    render(<NicknameModal isOpen={true} initialNickname="Budi" onSave={onSave} />);

    const input = screen.getByPlaceholderText(/nama panggilan/i) as HTMLInputElement;
    expect(input.value).toBe('Budi');

    fireEvent.change(input, { target: { value: '  Jovia Mahjong  ' } });
    const saveBtn = screen.getByRole('button', { name: /simpan|mulai/i });
    fireEvent.click(saveBtn);

    expect(onSave).toHaveBeenCalledWith('Jovia Mahjong');
  });

  it('prevents saving empty nickname', () => {
    const onSave = vi.fn();
    render(<NicknameModal isOpen={true} initialNickname="" onSave={onSave} />);

    const saveBtn = screen.getByRole('button', { name: /simpan|mulai/i });
    fireEvent.click(saveBtn);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('provides close button when isInitial is false and onClose is provided', () => {
    const onClose = vi.fn();
    render(
      <NicknameModal
        isOpen={true}
        initialNickname="Budi"
        isInitial={false}
        onSave={() => {}}
        onClose={onClose}
      />
    );

    const cancelBtn = screen.getByRole('button', { name: /batal/i });
    fireEvent.click(cancelBtn);
    expect(onClose).toHaveBeenCalled();
  });
});
