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
import { closeView, openView } from '../views/views.ts';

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

onRequest('characters:list', async () => outcome(await Rpc.call(CHARACTER_RPCS.list, null)));
onRequest('characters:create', async ({ firstName, lastName, dob, gender }) =>
  outcome(await Rpc.call(CHARACTER_RPCS.create, { firstName, lastName, dob, gender })),
);
onRequest('characters:delete', async ({ id }) =>
  outcome(await Rpc.call(CHARACTER_RPCS.delete, { id: Number(id) })),
);
onRequest('characters:select', async ({ id }) =>
  outcome(await Rpc.call(CHARACTER_RPCS.select, { id: Number(id) })),
);
onRequest('characters:spawn', async ({ spawnPointId }) => {
  const result = outcome(await Rpc.call(CHARACTER_RPCS.spawn, { spawnPointId: String(spawnPointId) }));
  if (result.ok) closeSelection();
  return result;
});

const results = [
  Rpc.on(CHARACTER_EVENTS.selecting, () => openSelection()),
  Rpc.on(CHARACTER_EVENTS.afkWarning, ({ seconds }) => push('characters:afk', { seconds })),
];
for (const result of results)
  if (!result.ok) console.error(`[openv-ui] could not listen to the character service: ${result.reason}`);

// The server sends `selecting` as the player joins, possibly before openv-ui started.
if (Characters.local() === null) openSelection();
