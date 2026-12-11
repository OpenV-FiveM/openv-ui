import type { MenuData, MenuItem, MenuTree } from '@openv/contracts';
import { ChevronLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import '../input/input.css';
import { KeyHints } from '../kit/KeyHints.tsx';
import { onPush, request } from '../nui.ts';
import {
  ButtonRow,
  CheckboxRow,
  ColorListRow,
  ColorPickerRow,
  InputRow,
  SelectRow,
  SliderRow,
  SubmenuRow,
  TextRow,
  TickerRow,
} from './items.tsx';
import '../list/list.css';
import './menu.css';

/**
 * Sandbox's settings menu: the root and its submenus, with history. The client checks every value against the
 * item before the caller hears it; it can also change items while the menu is open.
 */
export function Menu({ viewKey, tree }: { viewKey: number; tree: MenuTree & { lookKey?: string } }) {
  const [menus, setMenus] = useState(() => new Map(tree.menus.map((m) => [m.id, m])));
  const [trail, setTrail] = useState([tree.root]);
  const [looking, setLooking] = useState(false);
  const current = menus.get(trail[trail.length - 1]!) ?? menus.get(tree.root)!;

  useEffect(() => {
    const patch = (menuId: string, change: (items: MenuItem[]) => MenuItem[]) =>
      setMenus((all) => {
        const menu = all.get(menuId);
        if (!menu) return all;
        const next = new Map(all);
        next.set(menuId, { ...menu, items: change(menu.items) } satisfies MenuData);
        return next;
      });
    const offs = [
      onPush('menu:update', ({ key, menu, item }) => {
        if (key === viewKey) patch(menu, (items) => items.map((i) => (i.id === item.id ? item : i)));
      }),
      onPush('menu:remove', ({ key, menu, item }) => {
        if (key === viewKey) patch(menu, (items) => items.filter((i) => i.id !== item));
      }),
      onPush('views:suspend', ({ key, suspended }) => {
        if (key === viewKey) setLooking(suspended);
      }),
    ];
    return () => {
      for (const off of offs) off();
    };
  }, [viewKey]);

  const enter = (menu: string) => {
    setTrail((t) => [...t, menu]);
    void request('menu:open', { key: viewKey, menu, back: false });
  };
  const back = () => {
    if (trail.length < 2) return;
    const to = trail[trail.length - 2]!;
    setTrail((t) => t.slice(0, -1));
    void request('menu:open', { key: viewKey, menu: to, back: true });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
      if (event.key === 'Backspace' && !typing) back();
      else if (event.key === 'Shift' && tree.canLoseFocus) void request('menu:look', { key: viewKey });
    };
    window.addEventListener('keyup', onKey);
    return () => window.removeEventListener('keyup', onKey);
  });

  const row = (item: MenuItem) => {
    const send = (value: unknown) => {
      void request('menu:select', { key: viewKey, menu: current.id, item: item.id, value });
      if (item.type === 'back') back();
    };
    switch (item.type) {
      case 'button':
      case 'advanced':
      case 'back':
        return <ButtonRow key={item.id} item={item} send={send} />;
      case 'submenu':
        return <SubmenuRow key={item.id} item={item} enter={() => enter(item.menu)} />;
      case 'checkbox':
        return <CheckboxRow key={item.id} item={item} send={send} />;
      case 'slider':
        return <SliderRow key={item.id} item={item} send={send} />;
      case 'ticker':
        return <TickerRow key={item.id} item={item} send={send} />;
      case 'colorPicker':
        return <ColorPickerRow key={item.id} item={item} send={send} />;
      case 'colorList':
        return <ColorListRow key={item.id} item={item} send={send} />;
      case 'input':
      case 'number':
        return <InputRow key={item.id} item={item} send={send} />;
      case 'select':
        return <SelectRow key={item.id} item={item} send={send} />;
      case 'text':
        return <TextRow key={item.id} item={item} />;
    }
  };

  return (
    <div className={`ov-menu ov-interactive${looking ? ' ov-menu--looking' : ''}`} role="menu">
      <div className="ov-menu__title ov-display">
        {trail.length > 1 && (
          <button type="button" className="ov-list__back" onClick={back} aria-label="Back">
            <ChevronLeft size="1.5rem" />
          </button>
        )}
        {current.label}
      </div>
      <div className="ov-menu__items" key={current.id}>
        {current.items.map(row)}
      </div>
      <KeyHints
        keys={
          looking
            ? [{ cap: tree.lookKey ?? 'Shift', label: 'Back to menu' }]
            : [
                ...(trail.length > 1 ? [{ cap: 'Bksp', label: 'Back' }] : []),
                ...(tree.canLoseFocus ? [{ cap: 'Shift', label: 'Look around' }] : []),
                { cap: 'Esc', label: 'Close' },
              ]
        }
      />
    </div>
  );
}
