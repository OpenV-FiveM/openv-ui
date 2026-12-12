import {
  HUD_BUILTIN_BUFFS,
  HUD_BUSY_REASON,
  UI_KEYBINDS,
  hudBuffApplySchema,
  hudBuffDefSchema,
  hudStatusSchema,
} from '@openv/contracts';
import { Characters, Keybinds } from '@openv/sdk-client';
import type { HudBuffData, HudBuffDefData, HudStatusData, HudVitals } from '../../domain/hud.ts';
import { push } from '../nui/bridge.ts';
import { progressRunning } from '../progress/progress.ts';

// Sandbox's status HUD (sandbox-hud `client/hud.lua`, `client/buffs.lua`): health and armour every 200 ms, statuses
// and buffs other resources add, hidden by F11 and the pause menu.
const statuses = new Map<string, { status: HudStatusData; opener: string }>();
const defs = new Map<string, { def: HudBuffDefData; opener: string }>();
let buffs: (HudBuffData & { opener: string })[] = [];
const busy = new Map<string, { opener: string; countsWhenDead: boolean }>();
let nextBuff = 1;
let toggled = true;
let visible = false;
let vitals: HudVitals | null = null;

const OWNER = 'openv-ui';
const TICK_MS = 200;

function refused(opener: string, what: string, issue: string | undefined): false {
  console.warn(`[openv-ui] ${opener}: ${what} refused: ${issue ?? 'invalid'}`);
  return false;
}

function sendState(): void {
  const now = GetGameTimer();
  push('hud:state', {
    statuses: [...statuses.values()].map((s) => s.status),
    defs: Object.fromEntries([...defs].map(([id, d]) => [id, d.def])),
    buffs: buffs.map(({ opener: _opener, endsAt, ...buff }) =>
      endsAt === undefined ? buff : { ...buff, leftMs: Math.max(0, endsAt - now) },
    ),
  });
}

export function hudStatusSet(input: unknown, opener: string): boolean {
  const parsed = hudStatusSchema.safeParse(input);
  if (!parsed.success) return refused(opener, 'HUD status', parsed.error.issues[0]?.message);
  const held = statuses.get(parsed.data.name);
  if (held && held.opener !== opener) return refused(opener, 'HUD status', `${held.opener} owns it`);
  statuses.set(parsed.data.name, { status: parsed.data as HudStatusData, opener });
  sendState();
  return true;
}

export function hudStatusValue(name: unknown, value: unknown, opener: string): boolean {
  const held = statuses.get(String(name));
  if (!held || held.opener !== opener || typeof value !== 'number' || !Number.isFinite(value)) return false;
  held.status = { ...held.status, value };
  sendState();
  return true;
}

export function hudStatusRemove(name: unknown, opener: string): void {
  const held = statuses.get(String(name));
  if (!held || held.opener !== opener) return;
  statuses.delete(String(name));
  sendState();
}

export function hudBuffDefine(input: unknown, opener: string): boolean {
  const parsed = hudBuffDefSchema.safeParse(input);
  if (!parsed.success) return refused(opener, 'HUD buff', parsed.error.issues[0]?.message);
  const { id, ...def } = parsed.data;
  const held = defs.get(id);
  if (held && held.opener !== opener) return refused(opener, 'HUD buff', `${held.opener} defined ${id}`);
  defs.set(id, { def, opener });
  sendState();
  return true;
}

/** Any resource may show a defined buff (openv-ui's own `prog_mod`, `heal_ticks`, … are for every system). */
export function hudBuffApply(input: unknown, opener: string): boolean {
  const parsed = hudBuffApplySchema.safeParse(input);
  if (!parsed.success) return refused(opener, 'HUD buff', parsed.error.issues[0]?.message);
  const { id, value, label, max, unique } = parsed.data;
  const def = defs.get(id);
  if (!def) return refused(opener, 'HUD buff', `${id} is not defined`);
  const buff: HudBuffData & { opener: string } = { key: nextBuff++, id, opener };
  if (value !== undefined) buff.value = value;
  if (label !== undefined) buff.label = label;
  // Sandbox: a timed buff with no time left (or -1) just shows its icon.
  if (def.def.type === 'timed' && value !== undefined && value > 0) {
    buff.total = max ?? value;
    buff.endsAt = GetGameTimer() + value * 1000;
  }
  buffs = unique ? [...buffs.filter((b) => b.id !== id), buff] : [...buffs, buff];
  sendState();
  return true;
}

export function hudBuffUpdate(id: unknown, patch: unknown, _opener: string): boolean {
  const p = (patch ?? {}) as { value?: unknown; label?: unknown };
  const value = typeof p.value === 'number' && Number.isFinite(p.value) ? p.value : undefined;
  const label =
    typeof p.label === 'string' && p.label.length >= 1 && p.label.length <= 6 ? p.label : undefined;
  let changed = false;
  buffs = buffs.map((b) => {
    if (b.id !== String(id)) return b;
    changed = true;
    const next = { ...b };
    if (value !== undefined) next.value = value;
    if (label !== undefined) next.label = label;
    else if (p.label === null) delete next.label;
    return next;
  });
  if (changed) sendState();
  return changed;
}

export function hudBuffRemove(id: unknown): void {
  const before = buffs.length;
  buffs = buffs.filter((b) => b.id !== String(id));
  if (buffs.length !== before) sendState();
}

export function hudBusy(reason: unknown, on: unknown, countsWhenDead: unknown, opener: string): boolean {
  const name = String(reason);
  if (!HUD_BUSY_REASON.test(name)) return refused(opener, 'busy reason', name);
  const held = busy.get(name);
  if (held && held.opener !== opener) return refused(opener, 'busy reason', `${held.opener} holds ${name}`);
  if (on) busy.set(name, { opener, countsWhenDead: countsWhenDead !== false });
  else busy.delete(name);
  return true;
}

/**
 * Sandbox's `Hud:IsDisabled()`: dead, in a progress action, or busy for any reason other resources hold.
 * `allowDead` (`IsDisabledAllowDead`) ignores death, the action and reasons that don't count while dead.
 */
export function hudIsDisabled(allowDead: boolean): boolean {
  for (const reason of busy.values()) if (!allowDead || reason.countsWhenDead) return true;
  if (allowDead) return false;
  return IsEntityDead(PlayerPedId()) || progressRunning();
}

export const hudIsShown = (): boolean => visible;

/** What a stopping resource added goes with it. */
export function hudStatusReleaseFor(opener: string): void {
  let changed = false;
  for (const [name, s] of statuses) {
    if (s.opener !== opener) continue;
    statuses.delete(name);
    changed = true;
  }
  for (const [id, d] of defs) {
    if (d.opener !== opener) continue;
    defs.delete(id);
    changed = true;
  }
  const before = buffs.length;
  buffs = buffs.filter((b) => b.opener !== opener && defs.has(b.id));
  for (const [reason, b] of busy) if (b.opener === opener) busy.delete(reason);
  if (changed || buffs.length !== before) sendState();
}

/** Logout: Sandbox removes its own buffs. */
export function hudLogout(): void {
  const builtin = new Set<string>(HUD_BUILTIN_BUFFS.map((b) => b.id));
  buffs = buffs.filter((b) => !builtin.has(b.id));
  sendState();
}

/** After a UI reset the page starts empty: send everything again. */
export function hudResend(): void {
  push('hud:visible', { visible });
  if (vitals) push('hud:vitals', vitals);
  sendState();
}

for (const def of HUD_BUILTIN_BUFFS) hudBuffDefine(def, OWNER);

Keybinds.add(UI_KEYBINDS.hudToggle, () => {
  toggled = !toggled;
});

setInterval(() => {
  const now = GetGameTimer();
  const expired = buffs.some((b) => b.endsAt !== undefined && b.endsAt <= now);
  if (expired) {
    buffs = buffs.filter((b) => b.endsAt === undefined || b.endsAt > now);
    sendState();
  }

  const show = toggled && Characters.local() !== null && !IsPauseMenuActive();
  if (show !== visible) {
    visible = show;
    push('hud:visible', { visible });
  }
  if (!visible) return;

  const ped = PlayerPedId();
  const next: HudVitals = {
    health: GetEntityHealth(ped) - 100,
    maxHealth: GetEntityMaxHealth(ped) - 100,
    armour: GetPedArmour(ped),
    dead: IsEntityDead(ped),
  };
  if (
    !vitals ||
    vitals.health !== next.health ||
    vitals.maxHealth !== next.maxHealth ||
    vitals.armour !== next.armour ||
    vitals.dead !== next.dead
  ) {
    vitals = next;
    push('hud:vitals', next);
  }
}, TICK_MS);
