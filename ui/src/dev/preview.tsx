import { NOTIFY_DEFAULT_MS, type ConfirmOptions, type NotifyOptions } from '@openv/contracts';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button } from '../kit/Button.tsx';
import { deliver, setMock } from '../nui.ts';
import './preview.css';

// Dev preview only: plays the game client (views, Escape, answers) so screens can be built in a browser, over one of
// the owner's local backdrops (design/ui-backdrops, served by `pnpm ui:dev`, never bundled).

let nextKey = 1;
let nextNote = 1;
const open: number[] = [];

function notify({ id, duration, ...rest }: NotifyOptions): void {
  deliver({
    type: 'notify:add',
    payload: { ...rest, key: `d${nextNote++}`, id, duration: id ? null : (duration ?? NOTIFY_DEFAULT_MS) },
  });
}

function confirm(props: ConfirmOptions): void {
  const key = nextKey++;
  open.push(key);
  deliver({ type: 'views:open', payload: { key, viewId: 'ui:confirm', props, keyboard: true } });
}

let progressKey = 0;
let progressTimer = 0;
function progress(label: string, duration: number): void {
  window.clearTimeout(progressTimer);
  const key = ++progressKey;
  deliver({ type: 'progress:start', payload: { key, label, duration } });
  progressTimer = window.setTimeout(
    () => deliver({ type: 'progress:end', payload: { key, result: 'done' } }),
    duration,
  );
}
function progressCancel(): void {
  window.clearTimeout(progressTimer);
  deliver({ type: 'progress:end', payload: { key: progressKey, result: 'cancel' } });
}

function close(key: number, value?: unknown): void {
  const at = open.indexOf(key);
  if (at === -1) return;
  open.splice(at, 1);
  deliver({ type: 'views:close', payload: { key } });
  console.info('[preview] view', key, 'closed with', value);
}

setMock((name, payload) => {
  if (name === 'views:answer') {
    const { key, value } = payload as { key: number; value: unknown };
    close(key, value);
  }
  if (name === 'views:escape' && open.length) close(open[open.length - 1]!);
  return null;
});

const SAMPLES: NotifyOptions[] = [
  { type: 'success', title: 'Wage paid', message: '$250.00 into bank, after tax', icon: 'bank' },
  { type: 'warn', title: 'You are thirsty', message: 'Drink something soon', icon: 'drop' },
  { type: 'error', message: 'Not enough money in your bank account' },
  { type: 'info', title: 'Vehicle locked', message: 'Your Karin Futo is locked', icon: 'car' },
  { type: 'standard', message: 'You picked up 2× Water Bottle' },
];

function Toolbar() {
  const [backdrops, setBackdrops] = useState<string[]>([]);
  const [backdrop, setBackdrop] = useState(() => localStorage.getItem('ov-backdrop') ?? '');

  useEffect(() => {
    const load = async () => {
      const response = await fetch('/backdrops/index.json');
      const list = response.ok ? ((await response.json()) as string[]) : [];
      setBackdrops(list);
      setBackdrop((current) => current || list[0] || '');
    };
    void load();
  }, []);

  useEffect(() => {
    localStorage.setItem('ov-backdrop', backdrop);
    const body = document.body.style;
    body.background = backdrop
      ? `#000 url("/backdrops/${encodeURIComponent(backdrop)}") center / cover`
      : '#3a4048';
  }, [backdrop]);

  return (
    <div className="ov-dev ov-panel">
      <select value={backdrop} onChange={(e) => setBackdrop(e.target.value)}>
        <option value="">no backdrop</option>
        {backdrops.map((b) => (
          <option key={b}>{b}</option>
        ))}
      </select>
      {SAMPLES.map((s) => (
        <Button key={s.type} onClick={() => notify(s)}>
          {s.type}
        </Button>
      ))}
      <Button
        onClick={() =>
          notify({
            type: 'info',
            id: 'dev:persistent',
            title: 'On duty',
            message: 'Persistent until removed',
          })
        }
      >
        persistent
      </Button>
      <Button onClick={() => deliver({ type: 'notify:remove', payload: { id: 'dev:persistent' } })}>
        remove
      </Button>
      <Button onClick={() => deliver({ type: 'notify:clear', payload: {} })}>clear</Button>
      <Button onClick={() => progress('Repairing engine', 5000)}>progress</Button>
      <Button onClick={progressCancel}>cancel</Button>
      <Button
        variant="primary"
        onClick={() =>
          confirm({
            title: 'Sell vehicle?',
            description: 'Sell your Karin Futo for $4,200.00. This cannot be undone.',
            accept: 'Sell',
            deny: 'Keep it',
          })
        }
      >
        confirm
      </Button>
    </div>
  );
}

export function mountPreview(): void {
  const host = document.createElement('div');
  document.body.appendChild(host);
  createRoot(host).render(<Toolbar />);
}
