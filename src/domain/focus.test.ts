import { describe, expect, it } from 'vitest';
import { closedOnLogout, escapeTarget, focusOf, openedBy, ordered, type OpenView } from './focus.ts';

const view = (key: number, def: Partial<OpenView['def']>, opener = 'openv-x'): OpenView => ({
  key,
  opener,
  def: { id: `v${key}`, focus: 'none', keepGameInput: false, layer: 'panel', closable: true, ...def },
});

describe('focus stack', () => {
  it('has no focus with nothing or only hud views open', () => {
    expect(focusOf([])).toEqual({ cursor: false, keyboard: false, keepGameInput: false });
    expect(focusOf([view(1, { layer: 'hud' })]).cursor).toBe(false);
  });

  it('keeps game input only if every focusing view asks for it', () => {
    const walk = view(1, { focus: 'cursor', keepGameInput: true });
    const modal = view(2, { focus: 'cursor+keyboard', layer: 'modal' });
    expect(focusOf([walk])).toEqual({ cursor: true, keyboard: false, keepGameInput: true });
    expect(focusOf([walk, modal])).toEqual({ cursor: true, keyboard: true, keepGameInput: false });
    expect(focusOf([walk, view(3, { layer: 'hud' })]).keepGameInput).toBe(true);
  });

  it('orders by layer, then open order, and escapes the top closable view', () => {
    const system = view(1, { layer: 'system', closable: false });
    const panel = view(2, { layer: 'panel' });
    const modal = view(3, { layer: 'modal' });
    const later = view(4, { layer: 'panel' });
    expect(ordered([system, later, modal, panel]).map((v) => v.key)).toEqual([2, 4, 3, 1]);
    expect(escapeTarget([system, later, modal, panel])?.key).toBe(3);
    expect(escapeTarget([system])).toBeNull();
  });

  it('closes everything but system views on logout, and finds what a resource opened', () => {
    const views = [
      view(1, { layer: 'system' }),
      view(2, {}, 'openv-a'),
      view(3, { layer: 'modal' }, 'openv-a'),
    ];
    expect(closedOnLogout(views).map((v) => v.key)).toEqual([2, 3]);
    expect(openedBy(views, 'openv-a').map((v) => v.key)).toEqual([2, 3]);
  });
});

describe('suspended views', () => {
  it('take no focus while suspended', () => {
    const menu: OpenView = {
      key: 1,
      opener: 'x',
      suspended: true,
      def: { id: 'ui:menu', focus: 'cursor+keyboard', keepGameInput: false, layer: 'panel', closable: true },
    };
    expect(focusOf([menu]).cursor).toBe(false);
    expect(focusOf([{ ...menu, suspended: false }]).cursor).toBe(true);
  });
});
