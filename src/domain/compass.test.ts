import { describe, expect, it } from 'vitest';
import { compassHeading, compassPoint, miles, streetLabel, waypointOffset } from './compass.ts';

describe('compassHeading', () => {
  it('turns the camera rotation into degrees clockwise from north', () => {
    expect(compassHeading(0)).toBe(0);
    expect(compassHeading(90)).toBe(270);
    expect(compassHeading(-90)).toBe(90);
    expect(compassHeading(180)).toBe(180);
  });
});

describe('compassPoint', () => {
  it('names the eight points with 45° each', () => {
    expect(compassPoint(0)).toBe('N');
    expect(compassPoint(22.4)).toBe('N');
    expect(compassPoint(22.5)).toBe('NE');
    expect(compassPoint(90)).toBe('E');
    expect(compassPoint(200)).toBe('S');
    expect(compassPoint(337.5)).toBe('N');
    expect(compassPoint(-45)).toBe('NW');
  });
});

describe('waypointOffset', () => {
  it('is 0 straight ahead and positive to the right', () => {
    expect(waypointOffset(30, 30)).toBe(0);
    // Game headings turn anticlockwise: a target heading below the camera's lies to the right.
    expect(waypointOffset(0, 45)).toBe(45);
    expect(waypointOffset(90, 0)).toBe(-90);
  });

  it('wraps around north', () => {
    expect(waypointOffset(350, 10)).toBe(20);
    expect(waypointOffset(10, 350)).toBe(-20);
  });
});

describe('labels', () => {
  it('formats miles and streets as Sandbox does', () => {
    expect(miles(1609.344)).toBe('1.0');
    expect(miles(0)).toBe('0.0');
    expect(streetLabel('Alta St', 'Vespucci Blvd')).toBe('Alta St x Vespucci Blvd');
    expect(streetLabel('Alta St', '')).toBe('Alta St');
  });
});
