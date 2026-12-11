import {
  menuItemSchema,
  menuTreeSchema,
  UI_KEYBINDS,
  UI_VIEWS,
  type MenuData,
  type MenuEvent,
  type ViewDefinition,
} from '@openv/contracts';
import { Keybinds } from '@openv/sdk-client';
import { applySelect } from '../../domain/menu.ts';
import { onRequest, push } from '../nui/bridge.ts';
import { closeView, isSuspended, openView, setSuspended } from '../views/views.ts';
import { playUi } from '../sounds/sounds.ts';

// Sandbox's settings menu (sandbox-menu `client/component.lua`, `client/nui.lua`).
const view = UI_VIEWS.menu as ViewDefinition & { id: 'ui:menu' };

let open: {
  key: number;
  menus: Map<string, MenuData>;
  canLoseFocus: boolean;
  opener: string;
  onEvent: (event: MenuEvent) => void;
} | null = null;

function tell(onEvent: (event: MenuEvent) => void, event: MenuEvent): void {
  try {
    onEvent(event);
  } catch (error) {
    console.error(`[openv-ui] menu ${event.kind} handler failed:`, error);
  }
}

export function menuShow(tree: unknown, onEvent: (event: MenuEvent) => void, opener: string): boolean {
  const parsed = menuTreeSchema.safeParse(tree);
  const menus = parsed.success ? new Map(parsed.data.menus.map((m) => [m.id, m])) : null;
  const missing =
    parsed.success && menus
      ? !menus.has(parsed.data.root) ||
        parsed.data.menus.some((m) => m.items.some((i) => i.type === 'submenu' && !menus.has(i.menu)))
      : true;
  if (!parsed.success || !menus || missing) {
    const why = parsed.success
      ? 'a menu it opens is missing'
      : (parsed.error.issues[0]?.message ?? 'invalid');
    console.warn(`[openv-ui] ${opener}: menu refused: ${why}`);
    return false;
  }
  if (open) closeView(open.key);
  const entry = { key: 0, menus, canLoseFocus: Boolean(parsed.data.canLoseFocus), opener, onEvent };
  const props = { ...parsed.data, lookKey: Keybinds.keyOf(UI_KEYBINDS.menuLook) ?? undefined };
  entry.key = openView(view, opener, props, () => {
    if (open === entry) open = null;
    tell(onEvent, { kind: 'close' });
  });
  open = entry;
  return true;
}

/** Only the resource that opened the menu changes or closes it. */
export function menuUpdate(menuId: string, item: unknown, caller: string): boolean {
  if (open?.opener !== caller) return false;
  const menu = open.menus.get(menuId);
  const parsed = menuItemSchema.safeParse(item);
  if (!open || !menu || !parsed.success) return false;
  const index = menu.items.findIndex((i) => i.id === parsed.data.id);
  if (index === -1) return false;
  menu.items[index] = parsed.data;
  push('menu:update', { key: open.key, menu: menuId, item: parsed.data });
  return true;
}

export function menuRemove(menuId: string, itemId: string, caller: string): void {
  if (open?.opener !== caller) return;
  const menu = open.menus.get(menuId);
  if (!open || !menu) return;
  menu.items = menu.items.filter((i) => i.id !== itemId);
  push('menu:remove', { key: open.key, menu: menuId, item: itemId });
}

export const menuClose = (caller: string): void => {
  if (open?.opener === caller) closeView(open.key);
};
export const menuIsOpen = (): boolean => open !== null;

onRequest('menu:select', ({ key, menu, item, value }) => {
  if (!open || open.key !== key) return null;
  const items = open.menus.get(menu)?.items;
  const index = items?.findIndex((i) => i.id === item) ?? -1;
  const applied = index === -1 ? null : applySelect(items![index]!, value);
  if (!applied) {
    console.warn(`[openv-ui] menu value refused (${menu}/${item})`);
    return null;
  }
  items![index] = applied.item;
  if (applied.item.type === 'button' || applied.item.type === 'advanced') playUi('SELECT');
  tell(open.onEvent, { kind: 'select', menu, item, value: applied.value });
  return null;
});

onRequest('menu:open', ({ key, menu, back }) => {
  if (open?.key === key && open.menus.has(menu)) {
    playUi(back ? 'CANCEL' : 'SELECT');
    tell(open.onEvent, { kind: 'open', menu, back: Boolean(back) });
  }
  return null;
});

onRequest('menu:look', ({ key }) => {
  if (open?.key === key && open.canLoseFocus) setSuspended(key, true);
  return null;
});

Keybinds.add(UI_KEYBINDS.menuLook, undefined, () => {
  if (open && isSuspended(open.key)) setSuspended(open.key, false);
});
