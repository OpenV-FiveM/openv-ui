import {
  CHARACTER_EVENTS,
  CHARACTER_RPCS,
  UI_VIEWS,
  type CallResult,
  type ViewDefinition,
} from '@openv/contracts';
import { Characters, Rpc } from '@openv/sdk-client';
import type { Outcome } from '../../shared/protocol.ts';
import { onRequest, push } from '../nui/bridge.ts';
import { closeView, openView, setSuspended } from '../views/views.ts';
import { fadeFromScreen, onScreen, screenReleaseFor, setSpawnOffer } from './screen.ts';

// The character screen (Sandbox `sandbox-characters`): the page only asks; the character service decides.
const view = UI_VIEWS.characters as ViewDefinition & { id: 'ui:characters' };
let key: number | null = null;

export function openSelection(): void {
  if (key !== null) return;
  key = openView(view, 'openv-ui', {}, () => {
    key = null;
  });
}

function closeSelection(): void {
  if (key !== null) closeView(key);
}

type Answer<T> = { ok: true; value: T } | { ok: false; reason: string };
function outcome<T>(result: CallResult<Answer<T>>): Outcome<T> {
  if (!result.ok) return { ok: false, reason: result.error };
  return result.data;
}

const names = new Map<number, string>();

onRequest('characters:list', async () => {
  const result = outcome(await Rpc.call(CHARACTER_RPCS.list, null));
  if (result.ok) for (const c of result.value.characters) names.set(c.id, `${c.firstName} ${c.lastName}`);
  return result;
});
onRequest('characters:create', async ({ firstName, lastName, dob, gender }) =>
  outcome(await Rpc.call(CHARACTER_RPCS.create, { firstName, lastName, dob, gender })),
);
onRequest('characters:delete', async ({ id }) =>
  outcome(await Rpc.call(CHARACTER_RPCS.delete, { id: Number(id) })),
);
onRequest('characters:select', async ({ id }) => {
  const result = outcome(await Rpc.call(CHARACTER_RPCS.select, { id: Number(id) }));
  if (result.ok) setSpawnOffer({ name: names.get(Number(id)) ?? '', spawns: result.value });
  return result;
});
// Back from the spawn screen in the world: fade out first, so it doesn't vanish before the picture does.
onRequest('characters:deselect', async () => {
  const faded = await fadeFromScreen();
  const result = outcome(await Rpc.call(CHARACTER_RPCS.deselect, null));
  if (!result.ok && faded) DoScreenFadeIn(500);
  return result;
});
onRequest('characters:focus', ({ id }) => {
  Characters.focus(typeof id === 'number' ? id : null);
  return { ok: true as const, value: null };
});
onRequest('characters:spawn', async ({ spawnPointId }) => {
  const result = outcome(await Rpc.call(CHARACTER_RPCS.spawn, { spawnPointId: String(spawnPointId) }));
  if (result.ok) {
    setSpawnOffer(null);
    closeSelection();
  }
  return result;
});

// While the spawn screen is in the world, the page steps aside and the game takes the mouse.
onScreen((open) => {
  if (key !== null) setSuspended(key, open);
  push('characters:screen', { open });
});

const results = [
  Rpc.on(CHARACTER_EVENTS.selecting, () => {
    setSpawnOffer(null);
    screenReleaseFor(null);
    push('characters:reset', {});
    openSelection();
  }),
  Rpc.on(CHARACTER_EVENTS.afkWarning, ({ seconds }) => push('characters:afk', { seconds })),
];
for (const result of results)
  if (!result.ok) console.error(`[openv-ui] could not listen to the character service: ${result.reason}`);

// The server sends `selecting` as the player joins, possibly before openv-ui started.
if (Characters.local() === null) openSelection();
