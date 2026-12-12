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
  text: 'var(--ov-text)',
};
const RADIUS = 18;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Sandbox's status HUD in OpenV's look (moodboard `hud`): a ring per value beside the minimap, its number below. */
export function Status() {
  const [visible, setVisible] = useState(false);
  const [vitals, setVitals] = useState<HudVitals | null>(null);
  const [state, setState] = useState<State>(EMPTY);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const offs = [
      onPush('hud:visible', (push) => setVisible(push.visible)),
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
      onPush('ui:reset', () => {
        setVisible(false);
        setState(EMPTY);
      }),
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
  const elements = useMemo(
    () => [
      ...(vitals ? vitalElements(vitals) : []),
      ...statusElements(state.statuses, dead),
      ...buffElements(state.buffs, state.defs, dead, now),
    ],
    [vitals, state, dead, now],
  );

  return (
    <div className={`ov-hud ${visible ? '' : 'ov-hud--hidden'}`} aria-hidden={!visible}>
      {elements.map((element) => (
        <Ring key={element.key} element={element} />
      ))}
    </div>
  );
}

function Ring({ element }: { element: HudElement }) {
  const Icon = HUD_ICON[element.icon];
  const colour = TOKENS[element.color] ?? element.color;
  return (
    <div className={`ov-hud__item ${element.blink ? 'ov-hud__item--blink' : ''}`} style={{ color: colour }}>
      <div className="ov-hud__ring">
        <svg className="ov-hud__gauge" viewBox="0 0 40 40" aria-hidden>
          <circle className="ov-hud__track" cx="20" cy="20" r={RADIUS} />
          {element.fill !== null && (
            <circle
              className="ov-hud__arc"
              cx="20"
              cy="20"
              r={RADIUS}
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE * (1 - element.fill)}
            />
          )}
        </svg>
        <span className="ov-hud__face">
          {element.label ? (
            <span className="ov-hud__label ov-display" style={{ color: colour }}>
              {element.label}
            </span>
          ) : (
            <Icon className="ov-hud__icon" strokeWidth={2} />
          )}
        </span>
      </div>
      {element.text !== null && <span className="ov-hud__tag ov-display">{element.text}</span>}
    </div>
  );
}
