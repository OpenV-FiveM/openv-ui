import { UI_VIEWS, type ViewDefinition } from '@openv/contracts';
import { closedOnLogout, escapeTarget, focusOf, openedBy, type OpenView } from '../../domain/focus.ts';
import type { ViewId, ViewProps } from '../../shared/protocol.ts';
import { onRequest, push } from '../nui/bridge.ts';
import { applyFocus } from '../nui/focus.ts';
import { isDialog, playUi } from '../sounds/sounds.ts';

const dialogKey = (key: number) => isDialog(views.find((v) => v.key === key)?.def.id ?? '');

interface Entry extends OpenView {
  /** Called once with the view's answer, or with undefined when it closes without one. */
  settle: (value: unknown) => void;
}

const views: Entry[] = [];
let nextKey = 1;

function refocus(): void {
  applyFocus(focusOf(views));
}

export function openView<K extends ViewId>(
  def: ViewDefinition & { id: K },
  opener: string,
  props: ViewProps[K],
  settle: (value: unknown) => void,
): number {
  const key = nextKey++;
  views.push({ key, def, opener, settle });
  push('views:open', { key, viewId: def.id, props, keyboard: def.focus === 'cursor+keyboard' });
  refocus();
  return key;
}

export function closeView(key: number, value?: unknown): void {
  const index = views.findIndex((v) => v.key === key);
  if (index === -1) return;
  const [entry] = views.splice(index, 1);
  push('views:close', { key });
  refocus();
  entry!.settle(value);
}

/** Keeps a view shown but hands focus back to the game (or takes it again). */
export function setSuspended(key: number, suspended: boolean): void {
  const entry = views.find((v) => v.key === key);
  if (!entry || Boolean(entry.suspended) === suspended) return;
  entry.suspended = suspended;
  push('views:suspend', { key, suspended });
  refocus();
}

export const isSuspended = (key: number): boolean => Boolean(views.find((v) => v.key === key)?.suspended);

export const closeAll = (which: readonly OpenView[] = views): void => {
  for (const view of [...which]) closeView(view.key);
};
export const closeOpenedBy = (resource: string): void => closeAll(openedBy(views, resource));
export const closeForLogout = (): void => closeAll(closedOnLogout(views));

onRequest('views:answer', ({ key, value }) => {
  if (dialogKey(Number(key))) playUi('SELECT');
  closeView(Number(key), value);
  return null;
});

onRequest('views:close', ({ key }) => {
  if (dialogKey(Number(key))) playUi('BACK');
  closeView(Number(key));
  return null;
});

onRequest('views:escape', () => {
  const target = escapeTarget(views);
  if (target && isDialog(target.def.id)) playUi('BACK');
  if (target) closeView(target.key);
  return null;
});

export const confirmView = UI_VIEWS.confirm as ViewDefinition & { id: 'ui:confirm' };
