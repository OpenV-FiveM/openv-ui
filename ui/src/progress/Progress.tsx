import type { ProgressResult } from '@openv/contracts';
import { useEffect, useState } from 'react';
import { onPush } from '../nui.ts';
import './progress.css';

interface Bar {
  key: number;
  label: string;
  duration: number;
  startedAt: number;
  result?: ProgressResult;
}

const ENDED_LABEL: Record<ProgressResult, string | null> = {
  done: null,
  cancel: 'Cancelled',
  fail: 'Failed',
};
const HIDE_AFTER_MS = 750;

/** The page only shows the bar; the client times the action and the server checks its own clock. */
export function Progress() {
  const [bar, setBar] = useState<Bar | null>(null);
  const [now, setNow] = useState(() => performance.now());

  useEffect(() => {
    let hide = 0;
    const offs = [
      onPush('progress:start', ({ key, label, duration }) => {
        window.clearTimeout(hide);
        setBar({ key, label, duration, startedAt: performance.now() });
      }),
      onPush('progress:end', ({ key, result }) => {
        setBar((b) => (b && b.key === key ? { ...b, result } : b));
        hide = window.setTimeout(() => setBar((b) => (b && b.key === key ? null : b)), HIDE_AFTER_MS);
      }),
      onPush('ui:reset', () => setBar(null)),
    ];
    return () => {
      window.clearTimeout(hide);
      for (const off of offs) off();
    };
  }, []);

  const running = bar !== null && bar.result === undefined;
  useEffect(() => {
    if (!running) return;
    let frame = 0;
    const step = () => {
      setNow(performance.now());
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [running]);

  if (!bar) return null;
  const done = bar.result === 'done';
  const share = done ? 1 : Math.min(1, Math.max(0, (now - bar.startedAt) / bar.duration));
  const ended = bar.result ? ENDED_LABEL[bar.result] : null;
  return (
    <div
      className={`ov-progress ov-panel${bar.result ? ` ov-progress--ended ov-progress--${bar.result}` : ''}`}
    >
      <div className="ov-progress__head ov-display">
        <span className="ov-progress__label">{bar.label}</span>
        <span className="ov-progress__percent">{ended ?? `${Math.floor(share * 100)}%`}</span>
      </div>
      <div className="ov-progress__track">
        <div className="ov-progress__fill" style={{ transform: `scaleX(${share})` }} />
      </div>
    </div>
  );
}
