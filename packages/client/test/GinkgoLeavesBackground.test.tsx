// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import {
  GinkgoLeavesBackground,
  LOBBY_GINKGO_LEAVES,
  TABLE_GINKGO_LEAVES,
} from '../src/components/GinkgoLeavesBackground';

describe('GinkgoLeavesBackground', () => {
  it('renders lobby variant with 14 deterministic SVG leaves (8 mobile-visible), strict opacity 0.25-0.45, and non-interactive behind-objects container', () => {
    const { container, rerender } = render(<GinkgoLeavesBackground variant="lobby" />);
    const backdrop = container.querySelector('[data-testid="ginkgo-backdrop"]') as HTMLElement;
    expect(backdrop).toBeTruthy();
    expect(backdrop.getAttribute('aria-hidden')).toBe('true');
    expect(backdrop.className).toContain('ginkgo-backdrop');
    expect(backdrop.className).toContain('ginkgo-backdrop-lobby');
    expect(backdrop.style.position).toBe('absolute');
    expect(backdrop.style.pointerEvents).toBe('none');
    expect(backdrop.style.overflow).toBe('hidden');
    expect(backdrop.style.zIndex).toBe('0');

    const leaves = backdrop.querySelectorAll('[data-testid="ginkgo-leaf"]');
    expect(leaves.length).toBe(14);
    expect(LOBBY_GINKGO_LEAVES.filter((l) => !l.desktopOnly).length).toBe(8);
    expect(backdrop.querySelectorAll('.ginkgo-leaf-desktop-only').length).toBe(6);

    for (const leaf of LOBBY_GINKGO_LEAVES) {
      expect(leaf.opacity).toBeGreaterThanOrEqual(0.25);
      expect(leaf.opacity).toBeLessThanOrEqual(0.45);
      expect(['#eab308', '#d97706', '#f59e0b']).toContain(leaf.color);
      expect(leaf.fallDelaySec).toBeLessThan(0);
    }

    // Custom vector SVG (fan leaf path + veins), zero emojis or text nodes
    const svgs = backdrop.querySelectorAll('svg');
    expect(svgs.length).toBe(14);
    expect(backdrop.querySelectorAll('svg path').length).toBeGreaterThanOrEqual(14 * 2);
    expect(backdrop.textContent?.trim()).toBe('');

    // Deterministic across re-renders
    const firstSnapshot = backdrop.innerHTML;
    rerender(<GinkgoLeavesBackground variant="lobby" />);
    expect(backdrop.innerHTML).toBe(firstSnapshot);
  });

  it('renders table variant with 7 ultra-subtle leaves (5 mobile-visible) and strict opacity 0.10-0.18', () => {
    const { container } = render(<GinkgoLeavesBackground variant="table" />);
    const backdrop = container.querySelector('[data-testid="ginkgo-backdrop"]') as HTMLElement;
    expect(backdrop.className).toContain('ginkgo-backdrop-table');

    const leaves = backdrop.querySelectorAll('[data-testid="ginkgo-leaf"]');
    expect(leaves.length).toBe(7);
    expect(TABLE_GINKGO_LEAVES.filter((l) => !l.desktopOnly).length).toBe(5);
    expect(backdrop.querySelectorAll('.ginkgo-leaf-desktop-only').length).toBe(2);

    for (const leaf of TABLE_GINKGO_LEAVES) {
      expect(leaf.opacity).toBeGreaterThanOrEqual(0.10);
      expect(leaf.opacity).toBeLessThanOrEqual(0.18);
      expect(['#eab308', '#d97706', '#f59e0b']).toContain(leaf.color);
      expect(leaf.fallDelaySec).toBeLessThan(0);
    }
  });

  it('defines GPU CSS keyframes, mobile reduction, and prefers-reduced-motion rules in index.css', () => {
    const css = fs.readFileSync(path.resolve(__dirname, '../src/index.css'), 'utf8');
    expect(css).toContain('@keyframes ginkgo-fall');
    expect(css).toContain('@keyframes ginkgo-sway');
    expect(css).toContain('translate3d(');
    expect(css).toContain('.ginkgo-leaf-desktop-only');
    expect(css).toMatch(/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/);
  });
});
