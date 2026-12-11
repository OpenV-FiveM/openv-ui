import { useEffect, useRef, useState } from 'react';
import type { ShownNotification } from '../../../src/shared/protocol.ts';
import { ICONS, TYPE_ICON, TYPE_TITLE } from '../kit/icons.tsx';
import { onPush } from '../nui.ts';
import './notify.css';

const LEAVE_MS = 160;
/** Oldest first; past this many the oldest timed one goes. */
const MAX_SHOWN = 6;

interface Shown extends ShownNotification {
  leaving?: boolean;
}

export function Notifications() {
  const [items, setItems] = useState<Shown[]>([]);
  const timers = useRef(new Map<string, number>());

  useEffect(() => {
    const leave = (match: (n: Shown) => boolean) => {
      setItems((list) => list.map((n) => (match(n) ? { ...n, leaving: true } : n)));
      window.setTimeout(() => setItems((list) => list.filter((n) => !(n.leaving && match(n)))), LEAVE_MS);
    };
    const offs = [
      onPush('notify:add', (n) => {
        setItems((list) => {
          const kept = n.id ? list.filter((x) => x.id !== n.id) : list;
          const next = [...kept, n];
          const overflow = next.length - MAX_SHOWN;
          if (overflow <= 0) return next;
          const drop = new Set(
            next
              .filter((x) => x.duration !== null)
              .slice(0, overflow)
              .map((x) => x.key),
          );
          return next.filter((x) => !drop.has(x.key));
        });
        if (n.duration !== null) {
          const timer = window.setTimeout(() => leave((x) => x.key === n.key), n.duration);
          timers.current.set(n.key, timer);
        }
      }),
      onPush('notify:remove', ({ id }) => leave((n) => n.id === id)),
      onPush('notify:clear', () => leave(() => true)),
      onPush('ui:reset', () => setItems([])),
    ];
    const pending = timers.current;
    return () => {
      for (const off of offs) off();
      for (const timer of pending.values()) window.clearTimeout(timer);
    };
  }, []);

  return (
    <div className="ov-notify">
      {items.map((n) => {
        const Icon = ICONS[n.icon ?? TYPE_ICON[n.type]];
        return (
          <div
            key={n.key}
            className={`ov-notify__item ov-panel ov-tone-${n.type}${n.leaving ? ' ov-notify__item--leaving' : ''}`}
          >
            <Icon className="ov-notify__icon" strokeWidth={2} />
            <div>
              <div className="ov-notify__title ov-display">{n.title ?? TYPE_TITLE[n.type]}</div>
              <div className="ov-notify__message">{n.message}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
