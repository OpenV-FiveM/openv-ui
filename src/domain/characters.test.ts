import { describe, expect, it } from 'vitest';
import { clock, composeDob, failureMessage, formatDob, lastPlayed, travelMinutes } from './characters.ts';

describe('character screen helpers', () => {
  it('formats and composes dates of birth', () => {
    expect(formatDob('1994-03-14')).toBe('14 Mar 1994');
    expect(composeDob(14, 3, 1994)).toBe('1994-03-14');
    expect(composeDob(31, 2, 1994)).toBeNull();
    expect(composeDob(29, 2, 2000)).toBe('2000-02-29');
    expect(composeDob(1, 13, 1994)).toBeNull();
    expect(composeDob(1.5, 1, 1994)).toBeNull();
  });

  it('says when a character was last played', () => {
    const now = 10 * 86_400_000;
    expect(lastPlayed(null, now)).toBe('Never played');
    expect(lastPlayed(now - 30_000, now)).toBe('Last played just now');
    expect(lastPlayed(now - 60_000, now)).toBe('Last played 1 minute ago');
    expect(lastPlayed(now - 3 * 3_600_000, now)).toBe('Last played 3 hours ago');
    expect(lastPlayed(now - 2 * 86_400_000, now)).toBe('Last played 2 days ago');
  });

  it('counts down and explains failures', () => {
    expect(clock(252)).toBe('4:12');
    expect(clock(-3)).toBe('0:00');
    expect(failureMessage('limit_reached')).toBe('You have no free character slots');
    expect(failureMessage('weird')).toBe('Something went wrong (weird)');
  });
});

describe('travel times', () => {
  it('rounds up to whole minutes, at least one', () => {
    const o = { x: 0, y: 0, z: 0 };
    expect(travelMinutes(o, o, 16.67)).toBe(1);
    expect(travelMinutes(o, { x: 1100, y: 0, z: 0 }, 16.67)).toBe(2);
    expect(travelMinutes(o, { x: 3000, y: 4000, z: 0 }, 16.67)).toBe(5);
  });
});
