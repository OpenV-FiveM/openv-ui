import type { InputField, InputValues, ListMenus } from '@openv/contracts';

/**
 * The page is never trusted (docs/03 Part A): answers are checked against the fields before a caller sees them.
 * Disabled fields always keep their starting value.
 */
export function checkInput(
  fields: readonly InputField[],
  raw: unknown,
): { ok: true; values: InputValues } | { ok: false; field: string } {
  const given = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const values: InputValues = {};
  for (const field of fields) {
    if (field.disabled) {
      values[field.id] = field.value ?? '';
      continue;
    }
    const value = given[field.id];
    const empty = value === undefined || value === null || String(value).trim() === '';
    if (empty) {
      if (field.required) return { ok: false, field: field.id };
      values[field.id] = '';
      continue;
    }
    if (field.type === 'number') {
      const n = typeof value === 'number' ? value : Number(String(value).trim());
      if (!Number.isFinite(n) || (!field.decimals && !Number.isInteger(n)))
        return { ok: false, field: field.id };
      if ((field.min !== undefined && n < field.min) || (field.max !== undefined && n > field.max))
        return { ok: false, field: field.id };
      values[field.id] = n;
    } else if (field.type === 'select') {
      if (!field.options?.some((o) => o.value === value)) return { ok: false, field: field.id };
      values[field.id] = String(value);
    } else {
      const text = String(value);
      const limit = field.maxLength ?? (field.type === 'multiline' ? 1000 : 255);
      if (text.length > limit) return { ok: false, field: field.id };
      values[field.id] = text;
    }
  }
  return { ok: true, values };
}

/** A list answer counts only if some enabled item carries that value. */
export function checkChoice(menus: ListMenus, value: unknown): string | null {
  if (typeof value !== 'string') return null;
  for (const menu of Object.values(menus))
    if (menu.items.some((item) => item.value === value && !item.disabled)) return value;
  return null;
}
