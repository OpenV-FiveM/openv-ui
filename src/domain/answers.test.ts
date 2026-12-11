import type { InputField } from '@openv/contracts';
import { describe, expect, it } from 'vitest';
import { checkChoice, checkInput } from './answers.ts';

const fields: InputField[] = [
  { id: 'target', type: 'number', disabled: true, value: 42 },
  { id: 'amount', type: 'number', min: 1, max: 100, required: true },
  { id: 'note', type: 'text', maxLength: 5 },
  { id: 'kind', type: 'select', options: [{ value: 'cash', label: 'Cash' }] },
];

describe('checkInput', () => {
  it('parses numbers, keeps disabled values and leaves empty optional fields blank', () => {
    expect(checkInput(fields, { target: 7, amount: '12', note: 'hi', kind: 'cash' })).toEqual({
      ok: true,
      values: { target: 42, amount: 12, note: 'hi', kind: 'cash' },
    });
    expect(checkInput(fields, { amount: 3 })).toEqual({
      ok: true,
      values: { target: 42, amount: 3, note: '', kind: '' },
    });
  });

  it('refuses what breaks a field rule', () => {
    expect(checkInput(fields, {})).toEqual({ ok: false, field: 'amount' });
    expect(checkInput(fields, { amount: '1.5' })).toEqual({ ok: false, field: 'amount' });
    expect(checkInput(fields, { amount: 101 })).toEqual({ ok: false, field: 'amount' });
    expect(checkInput(fields, { amount: 'abc' })).toEqual({ ok: false, field: 'amount' });
    expect(checkInput(fields, { amount: 1, note: 'too long' })).toEqual({ ok: false, field: 'note' });
    expect(checkInput(fields, { amount: 1, kind: 'bank' })).toEqual({ ok: false, field: 'kind' });
    expect(checkInput(fields, 'nonsense')).toEqual({ ok: false, field: 'amount' });
  });
});

describe('checkChoice', () => {
  const menus = {
    main: {
      label: 'Main',
      items: [
        { label: 'A', value: 'a' },
        { label: 'Sub', submenu: 'sub' },
      ],
    },
    sub: {
      label: 'Sub',
      items: [
        { label: 'B', value: 'b' },
        { label: 'C', value: 'c', disabled: true },
      ],
    },
  };
  it('accepts only enabled values from the menus', () => {
    expect(checkChoice(menus, 'a')).toBe('a');
    expect(checkChoice(menus, 'b')).toBe('b');
    expect(checkChoice(menus, 'c')).toBeNull();
    expect(checkChoice(menus, 'zzz')).toBeNull();
    expect(checkChoice(menus, 5)).toBeNull();
  });
});
