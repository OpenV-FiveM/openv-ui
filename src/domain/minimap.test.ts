import { describe, expect, it } from 'vitest';
import { minimapAnchor, minimapCorner } from './minimap.ts';

describe('minimapAnchor', () => {
  it('is a quarter of a 16:9 screen wide (by aspect) and 1/5.674 high', () => {
    const a = minimapAnchor(0.01, 0.8, 16 / 9, false);
    expect(a.leftX).toBe(0.01);
    expect(a.rightX).toBeCloseTo(0.01 + 9 / 64);
    expect(a.bottomY).toBeCloseTo(0.8 + 1 / 5.674);
  });

  it('narrows on ultrawide screens', () => {
    const wide = minimapAnchor(0, 0, 21 / 9, false);
    expect(wide.rightX).toBeLessThan(minimapAnchor(0, 0, 16 / 9, false).rightX);
  });

  it('uses the big map box when the big map is open', () => {
    expect(minimapCorner(true)[1]).toBeCloseTo(-0.438416666);
    expect(minimapAnchor(0, 0, 16 / 9, true).bottomY).toBeCloseTo(1 / 2.3374);
  });
});
