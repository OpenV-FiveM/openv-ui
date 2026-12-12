import type { SpawnPoint, WorldScreenOptions } from '@openv/contracts';
import { travelMinutes } from '../../domain/characters.ts';
import { onRequest, push } from '../nui/bridge.ts';

// Character select's in-world parts: the opening view's skip, and the spawn screen drawn onto the bus stop poster
// (Sandbox `sandbox-tickets`). The page in the world is openv-ui's own page (`#screen=spawn`), so openv-ui stays the
// only resource that hosts a page; the scene resource only moves its cursor.

const PAGE = `nui://${GetCurrentResourceName()}/dist/ui/index.html#screen=spawn`;
const TEXTURE = 'page';
// A texture made from a page can't be re-made under the same name, so every opening gets its own dictionary.
let opened = 0;

interface Intro {
  owner: string;
  onSkip: (() => void) | null;
}
let intro: Intro | null = null;

export function selectIntro(active: boolean, onSkip: (() => void) | null, owner: string): void {
  intro = active ? { owner, onSkip: typeof onSkip === 'function' ? onSkip : null } : null;
  push('characters:intro', { active });
}

onRequest('characters:skipIntro', () => {
  const skip = intro?.onSkip;
  intro = null;
  push('characters:intro', { active: false });
  try {
    skip?.();
  } catch (error) {
    console.error(`[openv-ui] intro skip failed: ${String(error)}`);
  }
  return { ok: true as const, value: null };
});

interface Screen {
  owner: string;
  options: WorldScreenOptions;
  dui: number;
  txd: string;
}
let screen: Screen | null = null;
let offer: { name: string; spawns: SpawnPoint[] } | null = null;
let onScreenChange: (open: boolean) => void = () => {};

/** The character screen tells us what to show and learns when the world screen opens or closes. */
export function setSpawnOffer(next: { name: string; spawns: SpawnPoint[] } | null): void {
  offer = next;
  sendOffer();
}
export const onScreen = (handler: (open: boolean) => void): void => void (onScreenChange = handler);

function sendOffer(): void {
  if (!screen || !offer) return;
  const { from, speed } = screen.options;
  SendDuiMessage(
    screen.dui,
    JSON.stringify({
      type: 'screen:spawn',
      payload: {
        name: offer.name,
        spawns: offer.spawns.map((p) => ({
          id: p.id,
          label: p.label,
          minutes: travelMinutes(from, p, speed),
        })),
      },
    }),
  );
}

onRequest('screen:ready', () => {
  console.log('[openv-ui] world screen: page ready');
  sendOffer();
  return { ok: true as const, value: null };
});

const valid = (o: WorldScreenOptions): boolean =>
  o?.screen === 'spawn' &&
  typeof o.model === 'string' &&
  typeof o.texture === 'string' &&
  Number.isInteger(o.width) &&
  Number.isInteger(o.height) &&
  o.width >= 64 &&
  o.width <= 4096 &&
  o.height >= 64 &&
  o.height <= 4096;

export function screenOpen(options: WorldScreenOptions, owner: string): boolean {
  if (screen || !valid(options)) return false;
  const dui = CreateDui(PAGE, options.width, options.height);
  if (!dui) {
    console.warn('[openv-ui] world screen: the page could not be created');
    return false;
  }
  screen = { owner, options, dui, txd: `openv_ui_screen_${++opened}` };
  void attach(screen);
  onScreenChange(true);
  return true;
}

async function attach(s: Screen): Promise<void> {
  const tick = () => new Promise<void>((resolve) => setTimeout(() => resolve(), 0));
  const end = GetGameTimer() + 5000;
  // Sandbox loads the object's model first: until it is loaded there is no texture to replace.
  const model = GetHashKey(s.options.model);
  RequestModel(model);
  while (!HasModelLoaded(model) || !IsDuiAvailable(s.dui)) {
    if (screen !== s) return;
    if (GetGameTimer() > end)
      return console.warn('[openv-ui] world screen: the model or the page did not load in 5 s');
    await tick();
  }
  await new Promise<void>((resolve) => setTimeout(() => resolve(), 300));
  if (screen !== s) return;
  CreateRuntimeTextureFromDuiHandle(CreateRuntimeTxd(s.txd), TEXTURE, GetDuiHandle(s.dui));
  AddReplaceTexture(s.options.model, s.options.texture, s.txd, TEXTURE);
  SetModelAsNoLongerNeeded(model);
  console.log(`[openv-ui] world screen: drawn onto ${s.options.model} / ${s.options.texture}`);
}

export function screenPointer(x: number, y: number): void {
  if (screen && Number.isFinite(x) && Number.isFinite(y))
    SendDuiMouseMove(screen.dui, Math.round(x), Math.round(y));
}

export function screenButton(down: boolean): void {
  if (!screen) return;
  if (down) SendDuiMouseDown(screen.dui, 'left');
  else SendDuiMouseUp(screen.dui, 'left');
}

export function screenScroll(delta: number): void {
  if (screen && Number.isFinite(delta)) SendDuiMouseWheel(screen.dui, Math.round(delta), 0);
}

/** Fades to black over the open screen's fade time; false when no screen is open. */
export async function fadeFromScreen(): Promise<boolean> {
  if (!screen) return false;
  const ms = Number.isFinite(screen.options.fadeMs)
    ? Math.min(Math.max(screen.options.fadeMs, 0), 10_000)
    : 500;
  DoScreenFadeOut(ms);
  const end = GetGameTimer() + ms + 1000;
  while (!IsScreenFadedOut() && GetGameTimer() < end)
    await new Promise<void>((resolve) => setTimeout(() => resolve(), 0));
  return true;
}

export function screenClose(): void {
  if (!screen) return;
  RemoveReplaceTexture(screen.options.model, screen.options.texture);
  DestroyDui(screen.dui);
  screen = null;
  onScreenChange(false);
}

/** What a stopped resource left behind. */
export function screenReleaseFor(resource: string | null): void {
  if (screen && (resource === null || screen.owner === resource)) screenClose();
  if (intro && (resource === null || intro.owner === resource)) selectIntro(false, null, '');
}
