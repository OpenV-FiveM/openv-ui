import type { MenuItem } from '@openv/contracts';
import { describe, expect, it } from 'vitest';
import { applySelect, tickerStep } from './menu.ts';

const id = 'm-item0';

describe('applySelect', () => {
  it('accepts values the item allows and stores them', () => {
    const slider: MenuItem = { type: 'slider', id, label: 'S', min: 0, max: 100, step: 5, value: 50 };
    expect(applySelect(slider, 63)).toEqual({ value: 65, item: { ...slider, value: 65 } });
    const box: MenuItem = { type: 'checkbox', id, label: 'C', checked: false };
    expect(applySelect(box, true)?.item).toEqual({ ...box, checked: true });
    const list: MenuItem = { type: 'colorList', id, colors: [{ label: 'Red', hex: '#ff0000' }], value: 0 };
    expect(applySelect(list, 0)?.value).toBe(0);
    expect(applySelect({ type: 'button', id, label: 'B' }, 'anything')?.value).toBe(true);
    expect(
      applySelect({ type: 'colorPicker', id, value: { r: 0, g: 0, b: 0 } }, { r: 1, g: 2, b: 3 })?.value,
    ).toEqual({ r: 1, g: 2, b: 3 });
  });

  it('refuses what the item does not allow', () => {
    expect(applySelect({ type: 'slider', id, label: 'S', min: 0, max: 10, value: 1 }, 11)).toBeNull();
    expect(applySelect({ type: 'ticker', id, label: 'T', min: 0, max: 3, value: 1 }, 1.5)).toBeNull();
    expect(applySelect({ type: 'input', id, label: 'I', maxLength: 3 }, 'long')).toBeNull();
    expect(applySelect({ type: 'number', id, label: 'N', min: 1 }, 0)).toBeNull();
    expect(
      applySelect({ type: 'select', id, label: 'S', options: [{ value: 'a', label: 'A' }], value: 'a' }, 'b'),
    ).toBeNull();
    expect(
      applySelect({ type: 'colorPicker', id, value: { r: 0, g: 0, b: 0 } }, { r: 300, g: 0, b: 0 }),
    ).toBeNull();
    expect(applySelect({ type: 'button', id, label: 'B', disabled: true }, true)).toBeNull();
    expect(applySelect({ type: 'text', id, text: 'hi' }, true)).toBeNull();
  });
});

describe('tickerStep', () => {
  it('wraps at both ends', () => {
    expect(tickerStep(3, 0, 3, 1)).toBe(0);
    expect(tickerStep(0, 0, 3, -1)).toBe(3);
    expect(tickerStep(1, 0, 3, 1)).toBe(2);
  });
});
