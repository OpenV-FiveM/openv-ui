import { useEffect, useState } from 'react';
import type { UiPushes } from '../../../src/shared/protocol.ts';
import { onPush } from '../nui.ts';
import { Status } from './Status.tsx';
import './hud.css';

/** Sandbox's action prompt (bottom centre) and info overlay (left): shown without taking the cursor. */
export function Hud() {
  const [action, setAction] = useState<UiPushes['action:show'] | null>(null);
  const [info, setInfo] = useState<UiPushes['info:show'] | null>(null);

  useEffect(() => {
    const offs = [
      onPush('action:show', setAction),
      onPush('action:hide', () => setAction(null)),
      onPush('info:show', setInfo),
      onPush('info:close', () => setInfo(null)),
      onPush('ui:reset', () => {
        setAction(null);
        setInfo(null);
      }),
    ];
    return () => {
      for (const off of offs) off();
    };
  }, []);

  return (
    <>
      <Status />
      {action && (
        <div className="ov-action ov-panel ov-display">
          {action.parts.map((part, index) =>
            'key' in part ? (
              <span className="ov-key__cap" key={index}>
                {part.key}
              </span>
            ) : (
              <span key={index}>{part.text}</span>
            ),
          )}
        </div>
      )}
      {info && (
        <div className="ov-info ov-panel">
          <div className="ov-info__title ov-display">{info.title}</div>
          {info.description && <p className="ov-info__description">{info.description}</p>}
        </div>
      )}
    </>
  );
}
