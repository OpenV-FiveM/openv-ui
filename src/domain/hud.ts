import type { HudBuffType, HudIcon } from '@openv/contracts';

// Sandbox's status HUD rules (sandbox-hud `ui/src/components/Status/Default`): which rings show, in what order,
// how full, and when they blink.

export interface HudStatusData {
  name: string;
  value: number;
  max: number;
  icon: HudIcon;
  color: string;
  flash?: boolean;
  order?: number;
  hideZero?: boolean;
  hideHigh?: boolean;
  visibleWhileDead?: boolean;
  inverted?: boolean;
}

export interface HudBuffDefData {
  icon: HudIcon;
  color: string;
  type: HudBuffType;
}

/** A running buff. `endsAt` (timed only) and `now` share one clock, in milliseconds. */
export interface HudBuffData {
  key: number;
  id: string;
  value?: number;
  label?: string;
  /** timed: the full length in seconds the ring is drawn against. */
  total?: number;
  endsAt?: number;
}

export interface HudVitals {
  /** Sandbox: the game's health minus 100, so 0 is dead. */
  health: number;
  maxHealth: number;
  armour: number;
  dead: boolean;
}

export interface HudElement {
  key: string;
  icon: HudIcon;
  /** `#rrggbb`, or a token name for the vitals (`accent`, `danger`, `text`). */
  color: string;
  /** 0–1, or null for no ring. */
  fill: number | null;
  blink: boolean;
  /** Shown instead of the icon (a buff's label). */
  label: string | null;
  /** The number under the ring. */
  text: string | null;
}

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
const BLINK_AT = 0.1;
const TIMED_BLINK_MS = 5000;

export function vitalElements(vitals: HudVitals): HudElement[] {
  const health = vitals.dead ? 0 : clamp01(vitals.health / (vitals.maxHealth > 0 ? vitals.maxHealth : 100));
  const dying = health < BLINK_AT;
  const elements: HudElement[] = [
    {
      key: 'vital:health',
      icon: 'heart',
      color: dying ? 'danger' : 'accent',
      fill: health,
      blink: dying,
      label: null,
      text: String(Math.round(health * 100)),
    },
  ];
  const armour = clamp01(vitals.armour / 100);
  if (armour > 0)
    elements.push({
      key: 'vital:armour',
      icon: 'shield',
      color: 'text',
      fill: armour,
      blink: false,
      label: null,
      text: String(Math.round(armour * 100)),
    });
  return elements;
}

export function statusElements(statuses: HudStatusData[], dead: boolean): HudElement[] {
  return statuses
    .filter((s) => {
      const fill = clamp01(s.value / s.max);
      if (s.hideHigh && fill >= 0.9) return false;
      if (s.hideZero && s.value <= 0) return false;
      return !dead || s.visibleWhileDead === true;
    })
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
    .map((s) => {
      const fill = clamp01(s.value / s.max);
      return {
        key: `status:${s.name}`,
        icon: s.icon,
        color: s.color,
        fill,
        blink: s.flash === true && s.inverted !== true && fill <= BLINK_AT,
        label: null,
        text: String(Math.round(s.value)),
      };
    });
}

/** Buffs hide while dead (Sandbox); a timed buff that has run out is gone. */
export function buffElements(
  buffs: HudBuffData[],
  defs: Record<string, HudBuffDefData>,
  dead: boolean,
  now: number,
): HudElement[] {
  if (dead) return [];
  const elements: HudElement[] = [];
  for (const buff of buffs) {
    const def = defs[buff.id];
    if (!def) continue;
    const element: HudElement = {
      key: `buff:${buff.key}`,
      icon: def.icon,
      color: def.color,
      fill: null,
      blink: false,
      label: buff.label ?? null,
      text: null,
    };
    if (def.type === 'timed' && buff.endsAt !== undefined) {
      const left = buff.endsAt - now;
      if (left <= 0) continue;
      element.fill = clamp01(left / ((buff.total ?? 1) * 1000));
      element.blink = left <= TIMED_BLINK_MS;
    } else if (def.type === 'value' && buff.value !== undefined) {
      element.fill = clamp01(buff.value / 100);
    }
    elements.push(element);
  }
  return elements;
}
