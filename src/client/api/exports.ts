import { UI_CLIENT_EXPORTS, type UiClientExports } from '@openv/contracts';
import { InstanceTracker } from '@openv/shared';
import {
  screenButton,
  screenClose,
  screenOpen,
  screenPointer,
  screenReleaseFor,
  screenScroll,
  selectIntro,
} from '../characters/screen.ts';
import { confirm } from '../confirm/confirm.ts';
import {
  actionHide,
  actionHideAll,
  actionShow,
  hudReleaseFor,
  infoClose,
  infoIsOpen,
  infoShow,
} from '../hud/hud.ts';
import {
  hudBuffApply,
  hudBuffDefine,
  hudBuffRemove,
  hudBuffUpdate,
  hudBusy,
  hudIsDisabled,
  hudIsShown,
  hudResend,
  hudStatusReleaseFor,
  hudStatusRemove,
  hudStatusSet,
  hudStatusValue,
} from '../hud/status.ts';
import { locationResend } from '../hud/location.ts';
import { input } from '../input/input.ts';
import { listMenu } from '../list/list.ts';
import { menuClose, menuIsOpen, menuRemove, menuShow, menuUpdate } from '../menu/menu.ts';
import { push } from '../nui/bridge.ts';
import { releaseFocus } from '../nui/focus.ts';
import { notify, notifyClear, notifyRemove } from '../notify/notify.ts';
import {
  progress,
  progressCancel,
  progressCancelFor,
  progressCurrent,
  progressFail,
  progressFinish,
  progressModifier,
} from '../progress/progress.ts';
import { viewClose, viewOpen, viewPush, viewSuspend } from '../views/modules.ts';
import { closeAll, closeOpenedBy } from '../views/views.ts';

// Every call is tagged with the calling resource, like openv-core's (`client/api/install.ts`).
type WithResource<T> = {
  [K in keyof T]: T[K] extends (...args: infer A) => infer R ? (resource: string, ...args: A) => R : never;
};

const instances = new InstanceTracker();

/** Everything a resource opened: its views and its progress action. */
function release(resource: string): void {
  closeOpenedBy(resource);
  progressCancelFor(resource);
  hudReleaseFor(resource);
  hudStatusReleaseFor(resource);
  screenReleaseFor(resource);
}

export function reset(): void {
  progressCancelFor(null);
  hudReleaseFor(null);
  screenReleaseFor(null);
  closeAll();
  notifyClear();
  push('ui:reset', {});
  hudResend();
  locationResend();
}

const api: WithResource<UiClientExports> = {
  uiHello(resource, instance) {
    if (instances.hello(resource, String(instance))) release(resource);
  },
  notify: (resource, options) => notify(options, resource),
  notifyRemove: (_resource, id) => notifyRemove(id),
  notifyClear: () => notifyClear(),
  confirm: (resource, options) => confirm(options, resource),
  actionShow: (resource, id, message) => actionShow(id, message, resource),
  actionHide: (_resource, id) => actionHide(id),
  actionHideAll: () => actionHideAll(),
  infoShow: (resource, title, description) => infoShow(title, description, resource),
  infoClose: () => infoClose(),
  infoIsOpen: () => infoIsOpen(),
  input: (resource, options) => input(options, resource),
  listMenu: (resource, menus) => listMenu(menus, resource),
  menuShow: (resource, tree, onEvent) => menuShow(tree, onEvent, resource),
  menuUpdate: (resource, menu, item) => menuUpdate(menu, item, resource),
  menuRemove: (resource, menu, itemId) => menuRemove(menu, itemId, resource),
  menuClose: (resource) => menuClose(resource),
  menuIsOpen: () => menuIsOpen(),
  progress: (resource, options, callbacks) => progress(options, resource, callbacks),
  progressCancel: (_resource, force) => progressCancel(force === true),
  progressFail: () => progressFail(),
  progressFinish: () => progressFinish(),
  progressCurrent: () => progressCurrent(),
  reset: () => reset(),
  selectIntro: (resource, active, onSkip) => selectIntro(Boolean(active), onSkip, resource),
  screenOpen: (resource, options) => screenOpen(options, resource),
  screenPointer: (_resource, x, y) => screenPointer(x, y),
  screenButton: (_resource, down) => screenButton(Boolean(down)),
  screenScroll: (_resource, delta) => screenScroll(delta),
  screenClose: () => screenClose(),
  progressModifier: (resource, percent, ms) => progressModifier(percent, ms, resource),
  hudStatusSet: (resource, status) => hudStatusSet(status, resource),
  hudStatusValue: (resource, name, value) => hudStatusValue(name, value, resource),
  hudStatusRemove: (resource, name) => hudStatusRemove(name, resource),
  hudBuffDefine: (resource, def) => hudBuffDefine(def, resource),
  hudBuffApply: (resource, buff) => hudBuffApply(buff, resource),
  hudBuffUpdate: (resource, id, patch) => hudBuffUpdate(id, patch, resource),
  hudBuffRemove: (_resource, id) => hudBuffRemove(id),
  hudBusy: (resource, reason, busy, countsWhenDead) => hudBusy(reason, busy, countsWhenDead, resource),
  hudIsDisabled: (_resource, allowDead) => hudIsDisabled(allowDead === true),
  hudIsShown: () => hudIsShown(),
  viewOpen: (resource, viewId, props, onRequest, onClose) =>
    viewOpen(resource, viewId, props, onRequest, onClose),
  viewPush: (resource, key, type, payload) => viewPush(resource, key, type, payload),
  viewClose: (resource, key) => viewClose(resource, key),
  viewSuspend: (resource, key, suspended) => viewSuspend(resource, key, suspended),
};

const register = exports as unknown as (name: string, fn: (...args: unknown[]) => unknown) => void;
const calls = api as unknown as Record<string, (resource: string, ...args: unknown[]) => unknown>;
for (const name of UI_CLIENT_EXPORTS) {
  register(name, (...args: unknown[]) => calls[name]!(GetInvokingResource() || 'unknown', ...args));
}

on('onClientResourceStop', (resource: string) => {
  // openv-ui itself: release focus first so the player is never left with a stuck cursor.
  if (resource === GetCurrentResourceName()) return releaseFocus();
  if (instances.stopped(resource)) release(resource);
});
