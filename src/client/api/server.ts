import { CHARACTER_EVENTS, UI_EVENTS, UI_RPCS } from '@openv/contracts';
import { Rpc } from '@openv/sdk-client';
import { confirm } from '../confirm/confirm.ts';
import { notify, notifyClear, notifyRemove } from '../notify/notify.ts';
import { closeForLogout } from '../views/views.ts';

// The server reaches the page only through these (the kernel checked the payloads against the contracts).
const results = [
  Rpc.on(UI_EVENTS.notify, (options) => void notify(options, 'server')),
  Rpc.on(UI_EVENTS.notifyRemove, ({ id }) => notifyRemove(id)),
  Rpc.on(UI_EVENTS.notifyClear, () => notifyClear()),
  Rpc.register(UI_RPCS.confirm, async (options) => ({ accepted: await confirm(options, 'server') })),
  // Logout: back to selection, every view but system ones closes (docs/03 §A.4).
  Rpc.on(CHARACTER_EVENTS.selecting, () => closeForLogout()),
];
for (const result of results)
  if (!result.ok) console.error(`[openv-ui] could not listen to the server: ${result.reason}`);
