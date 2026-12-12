import { describe, expect, it } from 'vitest';
import { buffElements, statusElements, vitalElements, type HudStatusData } from './hud.ts';

const status = (over: Partial<HudStatusData>): HudStatusData => ({
  name: 'hunger',
  value: 50,
  max: 100,
  icon: 'food',
  color: '#32cf90',
  ...over,
});

describe('vitalElements', () => {
  it('shows health from 0 to 100 and hides armour at 0', () => {
    const [health, ...rest] = vitalElements({ health: 75, maxHealth: 100, armour: 0, dead: false });
    expect(health).toMatchObject({ fill: 0.75, text: '75', color: 'accent', blink: false });
    expect(rest).toEqual([]);
  });

  it('turns red and blinks below 10 %, and is empty when dead', () => {
    expect(vitalElements({ health: 5, maxHealth: 100, armour: 0, dead: false })[0]).toMatchObject({
      color: 'danger',
      blink: true,
    });
    expect(vitalElements({ health: 80, maxHealth: 100, armour: 40, dead: true })[0]!.fill).toBe(0);
    expect(vitalElements({ health: 80, maxHealth: 100, armour: 40, dead: false })[1]).toMatchObject({
      key: 'vital:armour',
      fill: 0.4,
    });
  });
});

describe('statusElements', () => {
  it('orders by order, then 999', () => {
    const list = statusElements(
      [status({ name: 'a' }), status({ name: 'b', order: 2 }), status({ name: 'c', order: 1 })],
      false,
    );
    expect(list.map((e) => e.key)).toEqual(['status:c', 'status:b', 'status:a']);
  });

  it('applies hideZero, hideHigh and visibleWhileDead', () => {
    expect(statusElements([status({ value: 0, hideZero: true })], false)).toEqual([]);
    expect(statusElements([status({ value: 95, hideHigh: true })], false)).toEqual([]);
    expect(statusElements([status({})], true)).toEqual([]);
    expect(statusElements([status({ visibleWhileDead: true })], true)).toHaveLength(1);
  });

  it('blinks at 10 % or less only when flashing and not inverted', () => {
    expect(statusElements([status({ value: 10, flash: true })], false)[0]!.blink).toBe(true);
    expect(statusElements([status({ value: 11, flash: true })], false)[0]!.blink).toBe(false);
    expect(statusElements([status({ value: 5, flash: true, inverted: true })], false)[0]!.blink).toBe(false);
    expect(statusElements([status({ value: 5 })], false)[0]!.blink).toBe(false);
  });
});

describe('buffElements', () => {
  const defs = {
    prog_mod: { icon: 'coffee', color: '#D6451A', type: 'timed' },
    level: { icon: 'zap', color: '#ffffff', type: 'value' },
    god: { icon: 'shield', color: '#ffffff', type: 'permanent' },
  } as const;

  it('counts a timed buff down and drops it when it runs out', () => {
    const buff = { key: 1, id: 'prog_mod', total: 20, endsAt: 10_000 };
    expect(buffElements([buff], defs, false, 0)[0]).toMatchObject({ fill: 0.5, blink: false });
    expect(buffElements([buff], defs, false, 6_000)[0]!.blink).toBe(true);
    expect(buffElements([buff], defs, false, 10_000)).toEqual([]);
  });

  it('fills value buffs, shows labels, skips unknown ids and hides while dead', () => {
    const list = buffElements(
      [
        { key: 1, id: 'level', value: 75, label: 'S+' },
        { key: 2, id: 'god' },
        { key: 3, id: 'nope' },
      ],
      defs,
      false,
      0,
    );
    expect(list).toMatchObject([
      { key: 'buff:1', fill: 0.75, label: 'S+' },
      { key: 'buff:2', fill: null },
    ]);
    expect(buffElements([{ key: 2, id: 'god' }], defs, true, 0)).toEqual([]);
  });
});
