import type { ListMenus } from '@openv/contracts';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ICONS } from '../kit/icons.tsx';
import { KeyHints } from '../kit/KeyHints.tsx';
import './list.css';

/**
 * Sandbox's list menu: menus by id, opening at `main`; an item chooses its value or opens a submenu. Arrow keys
 * move, Enter chooses, Backspace goes back; Escape (handled by the client) closes it.
 */
export function ListMenu({ menus, choose }: { menus: ListMenus; choose: (value: string) => void }) {
  const [trail, setTrail] = useState<string[]>(['main']);
  const [active, setActive] = useState(0);
  const menu = menus[trail[trail.length - 1]!] ?? menus.main!;
  const items = menu.items;

  const enter = (index: number) => {
    const item = items[index];
    if (!item || item.disabled) return;
    if (item.submenu && menus[item.submenu]) {
      setTrail((t) => [...t, item.submenu!]);
      setActive(0);
    } else if (item.value) choose(item.value);
  };
  const back = () => {
    if (trail.length < 2) return;
    setTrail((t) => t.slice(0, -1));
    setActive(0);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowDown') setActive((a) => (a + 1) % items.length);
      else if (event.key === 'ArrowUp') setActive((a) => (a - 1 + items.length) % items.length);
      else if (event.key === 'Enter') enter(active);
      else if (event.key === 'Backspace') back();
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="ov-list ov-interactive" role="menu">
      <div className="ov-list__title ov-display">
        {trail.length > 1 && (
          <button type="button" className="ov-list__back" onClick={back} aria-label="Back">
            <ChevronLeft size="1.5rem" />
          </button>
        )}
        {menu.label}
      </div>
      <div className="ov-list__items">
        {items.map((item, index) => {
          const Icon = item.icon ? ICONS[item.icon] : null;
          return (
            <button
              key={`${index}-${item.label}`}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              className={`ov-list__item${index === active && !item.disabled ? ' ov-list__item--active' : ''}`}
              onMouseEnter={() => setActive(index)}
              onClick={() => enter(index)}
            >
              {Icon && <Icon className="ov-list__icon" strokeWidth={2} />}
              <span className="ov-list__text">
                <span className="ov-list__label ov-display">{item.label}</span>
                {item.description && <span className="ov-list__description">{item.description}</span>}
              </span>
              {item.submenu && <ChevronRight className="ov-list__chevron" size="1.125rem" />}
            </button>
          );
        })}
      </div>
      <KeyHints
        keys={[
          { cap: 'Enter', label: 'Choose' },
          { cap: '↑↓', label: 'Move' },
          ...(trail.length > 1 ? [{ cap: 'Bksp', label: 'Back' }] : []),
          { cap: 'Esc', label: 'Close' },
        ]}
      />
    </div>
  );
}
