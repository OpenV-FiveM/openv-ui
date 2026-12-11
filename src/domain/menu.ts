import type { MenuItem, Rgb } from '@openv/contracts';

type Value = boolean | number | string | Rgb;

/**
 * Checks what the page says the player did with an item (the page is never trusted) and returns the value the
 * caller hears plus the item with its new current value, or null when the item can't take that value.
 */
export function applySelect(item: MenuItem, raw: unknown): { value: Value; item: MenuItem } | null {
  if (item.type === 'text' || item.type === 'submenu' || item.disabled) return null;
  switch (item.type) {
    case 'button':
    case 'advanced':
    case 'back':
      return { value: true, item };
    case 'checkbox':
      return typeof raw === 'boolean' ? { value: raw, item: { ...item, checked: raw } } : null;
    case 'slider': {
      if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < item.min || raw > item.max) return null;
      const step = item.step ?? 1;
      const snapped = Math.min(item.max, item.min + Math.round((raw - item.min) / step) * step);
      return { value: snapped, item: { ...item, value: snapped } };
    }
    case 'ticker':
      return Number.isInteger(raw) && (raw as number) >= item.min && (raw as number) <= item.max
        ? { value: raw as number, item: { ...item, value: raw as number } }
        : null;
    case 'colorPicker': {
      const c = raw as Partial<Rgb> | null;
      const ok = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 255;
      if (!c || typeof c !== 'object' || !ok(c.r) || !ok(c.g) || !ok(c.b)) return null;
      const value = { r: c.r!, g: c.g!, b: c.b! };
      return { value, item: { ...item, value } };
    }
    case 'colorList':
      return Number.isInteger(raw) && (raw as number) >= 0 && (raw as number) < item.colors.length
        ? { value: raw as number, item: { ...item, value: raw as number } }
        : null;
    case 'input':
      return typeof raw === 'string' && raw.length <= item.maxLength
        ? { value: raw, item: { ...item, value: raw } }
        : null;
    case 'number': {
      if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
      if ((item.min !== undefined && raw < item.min) || (item.max !== undefined && raw > item.max))
        return null;
      return { value: raw, item: { ...item, value: raw } };
    }
    case 'select':
      return typeof raw === 'string' && item.options.some((o) => o.value === raw)
        ? { value: raw, item: { ...item, value: raw } }
        : null;
  }
}

/** Ticker arrows wrap around, like Sandbox's. */
export const tickerStep = (value: number, min: number, max: number, by: 1 | -1): number =>
  value + by > max ? min : value + by < min ? max : value + by;
