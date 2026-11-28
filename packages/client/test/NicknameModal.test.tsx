// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { NicknameModal } from '../src/components/NicknameModal';

describe('NicknameModal Component', () => {
  it('renders input for nickname and saves trimmed name', () => {
    const onSave = vi.fn();
    render(<NicknameModal isOpen={true} initialNickname="Budi" onSave={onSave} />);

    const input = screen.getByPlaceholderText(/nickname/i) as HTMLInputElement;
    expect(input.value).toBe('Budi');

    fireEvent.change(input, { target: { value: '  Jovia Mahjong  ' } });
    const saveBtn = screen.getByRole('button', { name: /save|play/i });
    fireEvent.click(saveBtn);

    expect(onSave).toHaveBeenCalledWith('Jovia Mahjong');
  });

  it('prevents saving empty nickname', () => {
    const onSave = vi.fn();
    render(<NicknameModal isOpen={true} initialNickname="" onSave={onSave} />);

    const saveBtn = screen.getByRole('button', { name: /save|play/i });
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

    const cancelBtn = screen.getByRole('button', { name: /cancel|batal/i });
    fireEvent.click(cancelBtn);
    expect(onClose).toHaveBeenCalled();
  });

  it('renders English (default active on left) and Indonesia (right) language toggle buttons', () => {
    const onLanguageChange = vi.fn();
    render(
      <NicknameModal
        isOpen={true}
        initialNickname="Budi"
        isInitial={true}
        onSave={() => {}}
        onLanguageChange={onLanguageChange}
      />
    );

    const langGroup = screen.getByRole('group', { name: /language/i });
    const buttons = langGroup.querySelectorAll('button');
    expect(buttons.length).toBe(2);
    expect(buttons[0].textContent).toBe('English');
    expect(buttons[0].getAttribute('aria-pressed')).toBe('true');
    expect(buttons[1].textContent).toBe('Indonesia');
    expect(buttons[1].getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(buttons[1]);
    expect(onLanguageChange).toHaveBeenCalledWith('id');
  });

  it('displays Indonesian copy when language is set to id', () => {
    const onLanguageChange = vi.fn();
    render(
      <NicknameModal
        isOpen={true}
        initialNickname=""
        isInitial={true}
        language="id"
        onLanguageChange={onLanguageChange}
        onSave={() => {}}
      />
    );

    expect(screen.getByRole('heading', { name: /masukkan nama panggilan/i })).toBeDefined();
    expect(screen.getByPlaceholderText(/nama kamu/i)).toBeDefined();
    expect(screen.getByRole('button', { name: /simpan & main/i })).toBeDefined();

    const enBtn = screen.getByRole('button', { name: 'English' });
    const idBtn = screen.getByRole('button', { name: 'Indonesia' });
    expect(enBtn.getAttribute('aria-pressed')).toBe('false');
    expect(idBtn.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(enBtn);
    expect(onLanguageChange).toHaveBeenCalledWith('en');
  });
});
