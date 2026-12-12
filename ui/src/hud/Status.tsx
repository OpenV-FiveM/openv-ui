import { useEffect, useMemo, useState } from 'react';
import {
  buffElements,
  statusElements,
  vitalElements,
  type HudBuffData,
  type HudElement,
  type HudVitals,
} from '../../../src/domain/hud.ts';
import type { UiPushes } from '../../../src/shared/protocol.ts';
import { HUD_ICON } from '../kit/icons.tsx';
import { onPush } from '../nui.ts';
import './status.css';

type State = Omit<UiPushes['hud:state'], 'buffs'> & { buffs: HudBuffData[] };
const EMPTY: State = { statuses: [], defs: {}, buffs: [] };
const TOKENS: Record<string, string> = {
  accent: 'var(--ov-accent)',
  danger: 'var(--ov-danger)',
  text: 'var(--ov-info)',
};
/** Sandbox: armour in five parts, health in one. */
const PARTS: Record<string, number> = { 'vital:armour': 5, 'vital:health': 1 };

const colourOf = (element: HudElement): string => TOKENS[element.color] ?? element.color;

/**
 * Sandbox's Default status layout in OpenV's look: armour and health bars with their numbers, then a row of statuses
 * and buffs, each an icon beside a thin upright bar.
 */
export function Status() {
  const [vitals, setVitals] = useState<HudVitals | null>(null);
  const [state, setState] = useState<State>(EMPTY);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const offs = [
      onPush('hud:vitals', setVitals),
      onPush('hud:state', ({ statuses, defs, buffs }) => {
        const at = Date.now();
        setNow(at);
        setState({
          statuses,
          defs,
          buffs: buffs.map(({ leftMs, ...buff }) =>
            leftMs === undefined ? buff : { ...buff, endsAt: at + leftMs },
          ),
        });
      }),
      onPush('ui:reset', () => setState(EMPTY)),
    ];
    return () => {
      for (const off of offs) off();
    };
  }, []);

  const counting = state.buffs.some((b) => b.endsAt !== undefined);
  useEffect(() => {
    if (!counting) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [counting]);

  const dead = vitals?.dead ?? false;
  const bars = useMemo(() => (vitals ? vitalElements(vitals).reverse() : []), [vitals]);
  const elements = useMemo(
    () => [...statusElements(state.statuses, dead), ...buffElements(state.buffs, state.defs, dead, now)],
    [state, dead, now],
  );

  return (
    <div className="ov-hud">
      <div className="ov-hud__bars">
        {bars.map((bar) => (
          <Bar key={bar.key} element={bar} />
        ))}
      </div>
      {elements.length > 0 && (
        <div className="ov-hud__elements">
          {elements.map((element) => (
            <Element key={element.key} element={element} />
          ))}
        </div>
      )}
    </div>
  );
}

function Bar({ element }: { element: HudElement }) {
  const Icon = HUD_ICON[element.icon];
  const parts = PARTS[element.key] ?? 1;
  return (
    <div
      className={`ov-hud__bar ${element.blink ? 'ov-hud__bar--blink' : ''}`}
      style={{ color: colourOf(element) }}
    >
      <Icon className="ov-hud__bar-icon" strokeWidth={2.25} />
      <span className="ov-hud__bar-value">{element.text}</span>
      <div className="ov-hud__track" style={{ gridTemplateColumns: `repeat(${parts}, 1fr)` }}>
        {Array.from({ length: parts }, (_, i) => (
          <span key={i} className="ov-hud__part">
            <span
              className="ov-hud__fill"
              style={{
                transform: `scaleX(${Math.min(1, Math.max(0, ((element.fill ?? 0) - i / parts) * parts))})`,
              }}
            />
          </span>
        ))}
      </div>
    </div>
  );
}

function Element({ element }: { element: HudElement }) {
  const Icon = HUD_ICON[element.icon];
  const colour = colourOf(element);
  const buff = element.key.startsWith('buff:');
  return (
    <div className={`ov-hud__element ${element.blink ? 'ov-hud__element--blink' : ''}`}>
      {element.fill !== null && (
        <span className="ov-hud__upright">
          <span
            className="ov-hud__upright-fill"
            style={{ background: colour, transform: `scaleY(${element.fill})` }}
          />
        </span>
      )}
      {element.label ? (
        <span className="ov-hud__label ov-display" style={{ color: colour }}>
          {element.label}
        </span>
      ) : (
        <Icon className="ov-hud__icon" strokeWidth={2} style={buff ? { color: colour } : undefined} />
      )}
    </div>
  );
}
