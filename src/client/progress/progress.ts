import {
  progressModifierSchema,
  progressOptionsSchema,
  type ProgressCallbacks,
  type ProgressResult,
} from '@openv/contracts';
import type { z } from 'zod/mini';
import { push } from '../nui/bridge.ts';
import { hudBuffApply, hudBuffRemove } from '../hud/status.ts';
import { notify } from '../notify/notify.ts';

// Sandbox's progress (sandbox-hud `client/progress.lua`); natives as in Framework-V `fv-ui/src/client/progress/service.ts`.
type Options = z.output<typeof progressOptionsSchema>;
type Prop = NonNullable<Options['props']>[number];

interface Action {
  key: number;
  options: Options;
  opener: string;
  settle: (result: ProgressResult) => void;
  props: number[];
  ticks: number[];
  timers: ReturnType<typeof setTimeout>[];
}

let current: Action | null = null;
let nextKey = 1;
/** Sandbox's `_mdfr`: a duration multiplier, one at a time. */
let modifier: { factor: number; timer: ReturnType<typeof setTimeout> } | null = null;
const MIN_MS = 100;

const DEFAULT_BONE = 60309;
const LOAD_TRIES = 200;
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function load(request: () => void, ready: () => boolean): Promise<boolean> {
  request();
  for (let i = 0; i < LOAD_TRIES && !ready(); i++) await sleep(25);
  return ready();
}

/** Sandbox's control groups. */
function disableControls(controls: NonNullable<Options['controls']>): void {
  const off = (...ids: number[]) => {
    for (const id of ids) DisableControlAction(0, id, true);
  };
  if (controls.mouse) off(1, 2, 106);
  if (controls.movement) off(21, 22, 23, 30, 31, 36, 44);
  if (controls.carMovement) off(63, 64, 71, 72, 75);
  if (controls.combat) {
    DisablePlayerFiring(PlayerId(), true);
    off(24, 25, 47, 58, 140, 141, 142, 143, 257, 263, 264);
  }
}

async function holdProp(action: Action, prop: Prop): Promise<void> {
  const hash = GetHashKey(prop.model);
  if (
    !(await load(
      () => RequestModel(hash),
      () => HasModelLoaded(hash),
    ))
  ) {
    console.warn(`[openv-ui] progress prop ${prop.model} did not load`);
    return;
  }
  const ped = PlayerPedId();
  const [x = 0, y = 0, z = 0] = GetEntityCoords(ped, true);
  const object = CreateObject(hash, x, y, z, true, true, true);
  SetModelAsNoLongerNeeded(hash);
  if (current !== action) return void DeleteEntity(object);
  const at = prop.offset ?? { x: 0, y: 0, z: 0 };
  const rot = prop.rotation ?? { x: 0, y: 0, z: 0 };
  const bone = GetPedBoneIndex(ped, prop.bone ?? DEFAULT_BONE);
  AttachEntityToEntity(
    object,
    ped,
    bone,
    at.x,
    at.y,
    at.z,
    rot.x,
    rot.y,
    rot.z,
    true,
    true,
    false,
    true,
    0,
    true,
  );
  action.props.push(object);
}

async function animate(action: Action): Promise<void> {
  const animation = action.options.animation;
  if (!animation) return;
  if ('scenario' in animation) {
    const ped = PlayerPedId();
    if (!IsPedInAnyVehicle(ped, false)) TaskStartScenarioInPlace(ped, animation.scenario, 0, true);
    return;
  }
  const { dict, clip, flags = 1 } = animation;
  if (
    !(await load(
      () => RequestAnimDict(dict),
      () => HasAnimDictLoaded(dict),
    ))
  ) {
    console.warn(`[openv-ui] progress animation ${dict} did not load`);
    return;
  }
  const play = () => {
    const ped = PlayerPedId();
    if (current === action && !IsEntityPlayingAnim(ped, dict, clip, 3))
      TaskPlayAnim(ped, dict, clip, 3, 1, -1, flags, 0, false, false, false);
  };
  play();
  // Sandbox restarts the animation when something interrupts it.
  const again = setInterval(() => (current === action ? play() : clearInterval(again)), 1000);
}

function release(action: Action): void {
  for (const tick of action.ticks) clearTick(tick);
  for (const timer of action.timers) clearTimeout(timer);
  for (const object of action.props) if (DoesEntityExist(object)) DeleteEntity(object);
  const ped = PlayerPedId();
  const animation = action.options.animation;
  if (animation && 'dict' in animation) StopAnimTask(ped, animation.dict, animation.clip, 1);
  else if (animation && !IsPedInAnyVehicle(ped, true)) ClearPedTasks(ped);
}

function end(result: ProgressResult): void {
  const action = current;
  if (!action) return;
  current = null;
  release(action);
  push('progress:end', { key: action.key, result });
  action.settle(result);
}

function guarded(what: string, fn: () => void): void {
  try {
    fn();
  } catch (error) {
    console.error(`[openv-ui] progress ${what} callback failed: ${String(error)}`);
  }
}

export function progress(
  input: unknown,
  opener: string,
  callbacks: ProgressCallbacks | null = null,
): Promise<ProgressResult> {
  const parsed = progressOptionsSchema.safeParse(input);
  if (!parsed.success) {
    console.warn(`[openv-ui] ${opener}: progress refused: ${parsed.error.issues[0]?.message ?? 'invalid'}`);
    return Promise.resolve('fail');
  }
  const options = { canCancel: true, disarm: true, ...parsed.data };
  // The server checks its own actions on its own clock, so the modifier never touches them.
  if (modifier && !options.ignoreModifier && opener !== 'server')
    options.duration = Math.max(MIN_MS, Math.round(options.duration * modifier.factor));
  const ped = PlayerPedId();
  if (current || (!options.useWhileDead && IsEntityDead(ped))) {
    notify({ type: 'error', message: 'Already Doing An Action', duration: 5000 }, 'openv-ui');
    return Promise.resolve('fail');
  }
  if (options.vehicle && !IsPedInAnyVehicle(ped, false)) return Promise.resolve('fail');

  return new Promise((settle) => {
    const action: Action = { key: nextKey++, options, opener, settle, props: [], ticks: [], timers: [] };
    current = action;
    if (options.disarm) SetCurrentPedWeapon(ped, GetHashKey('WEAPON_UNARMED'), true);
    push('progress:start', { key: action.key, label: options.label, duration: options.duration });

    action.ticks.push(
      setTick(() => {
        const self = PlayerPedId();
        if (options.controls) disableControls(options.controls);
        // Escape cancels the action instead of opening the pause menu.
        if (options.canCancel) DisableControlAction(0, 200, true);
        if (!options.useWhileDead && IsEntityDead(self)) end('cancel');
        else if (options.vehicle && !IsPedInAnyVehicle(self, false)) end('fail');
      }),
    );
    action.timers.push(setTimeout(() => end('done'), options.duration));
    void animate(action);
    for (const prop of options.props ?? []) void holdProp(action, prop);

    if (callbacks?.onStart) guarded('start', callbacks.onStart);
    const onTick = callbacks?.onTick;
    if (onTick && current === action) {
      const rate = callbacks.tickRate;
      let due = 0;
      action.ticks.push(
        setTick(() => {
          if (rate !== undefined) {
            const now = GetGameTimer();
            if (now < due) return;
            due = now + rate;
          }
          guarded('tick', onTick);
        }),
      );
    }
  });
}

/** Sandbox: only cancelable actions stop, unless forced. */
export function progressCancel(force = false): void {
  if (current && (current.options.canCancel || force)) end('cancel');
}
export const progressFail = (): void => end('fail');
export const progressFinish = (): void => end('done');
export const progressCurrent = (): string | null => current?.options.name ?? null;
export const progressRunning = (): boolean => current !== null;

/** Sandbox's `Progress:Modifier(percent, ms)`: false while one runs; shows `prog_mod` for its time. */
export function progressModifier(percent: unknown, ms: unknown, opener: string): boolean {
  const parsed = progressModifierSchema.safeParse({ percent, ms });
  if (!parsed.success) {
    console.warn(
      `[openv-ui] ${opener}: progress modifier refused: ${parsed.error.issues[0]?.message ?? 'invalid'}`,
    );
    return false;
  }
  if (modifier) return false;
  modifier = { factor: parsed.data.percent / 100, timer: setTimeout(progressModifierClear, parsed.data.ms) };
  hudBuffApply({ id: 'prog_mod', value: parsed.data.ms / 1000, unique: true }, 'openv-ui');
  return true;
}

/** Ends the modifier (its time ran out, or logout). */
export function progressModifierClear(): void {
  if (!modifier) return;
  clearTimeout(modifier.timer);
  modifier = null;
  hudBuffRemove('prog_mod');
}
/** The opener stopped or the player logged out. */
export function progressCancelFor(opener: string | null): void {
  if (current && (opener === null || current.opener === opener)) end('cancel');
}
