import { CHARACTER_EVENTS, KERNEL_KEYBINDS, UI_EVENTS, UI_RPCS } from '@openv/contracts';
import { Keybinds, Rpc } from '@openv/sdk-client';
import { progress, progressCancel, progressCancelFor, progressModifierClear } from '../progress/progress.ts';
import { hudLogout } from '../hud/status.ts';
import { confirm } from '../confirm/confirm.ts';
import { actionHideAll } from '../hud/hud.ts';
import { notify, notifyClear, notifyRemove } from '../notify/notify.ts';
import { closeForLogout } from '../views/views.ts';

// The server reaches the page only through these (the kernel checked the payloads against the contracts).
const results = [
  Rpc.on(UI_EVENTS.notify, (options) => void notify(options, 'server')),
  Rpc.on(UI_EVENTS.notifyRemove, ({ id }) => notifyRemove(id)),
  Rpc.on(UI_EVENTS.notifyClear, () => notifyClear()),
  Rpc.register(UI_RPCS.confirm, async (options) => ({ accepted: await confirm(options, 'server') })),
  Rpc.register(UI_RPCS.progress, async (options) => ({ result: await progress(options, 'server') })),
  // Logout: back to selection, every view but system ones closes (docs/03 §A.4); a running action cancels.
  Rpc.on(CHARACTER_EVENTS.selecting, () => {
    progressCancelFor(null);
    progressModifierClear();
    hudLogout();
    actionHideAll();
    closeForLogout();
  }),
  // Sandbox cancels a progress action when the cancel key is released.
  Keybinds.on(KERNEL_KEYBINDS.cancel, 'up', () => progressCancel()),
];
for (const result of results)
  if (!result.ok) console.error(`[openv-ui] could not listen to the server: ${result.reason}`);
