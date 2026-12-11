import {
  NOTIFY_DEFAULT_MS,
  type ConfirmOptions,
  type InputOptions,
  type CharacterSummary,
  type ListMenus,
  type SpawnPoint,
  type MenuTree,
  type NotifyOptions,
} from '@openv/contracts';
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

function show(viewId: string, props: unknown): void {
  const key = nextKey++;
  open.push(key);
  deliver({ type: 'views:open', payload: { key, viewId, props: props as never, keyboard: true } });
}
const confirm = (props: ConfirmOptions) => show('ui:confirm', props);

const GIVE_CASH: InputOptions = {
  title: 'Give cash',
  label: 'Amount to give',
  fields: [
    { id: 'target', type: 'number', label: 'Target', value: 1042, disabled: true },
    { id: 'amount', type: 'number', label: 'Amount', min: 1, max: 9_999_999, required: true },
    {
      id: 'reason',
      type: 'select',
      label: 'Reason',
      options: [
        { value: 'gift', label: 'Gift' },
        { value: 'debt', label: 'Paying a debt' },
      ],
    },
    { id: 'note', type: 'multiline', label: 'Note', placeholder: 'Optional' },
  ],
};

const SETTINGS: MenuTree = {
  root: 'root',
  canLoseFocus: true,
  menus: [
    {
      id: 'root',
      label: 'Vehicle settings',
      items: [
        { type: 'text', id: 'root-item0', text: 'Paint', style: ['heading'] },
        { type: 'colorPicker', id: 'root-item1', value: { r: 47, g: 212, b: 193 } },
        {
          type: 'colorList',
          id: 'root-item2',
          label: 'Pearlescent',
          value: 1,
          colors: [
            { label: 'White', hex: '#f1f3f5' },
            { label: 'Black', hex: '#0d0f12' },
            { label: 'Red', hex: '#d93b3b' },
            { label: 'Blue', hex: '#3b6fd9' },
          ],
        },
        { type: 'slider', id: 'root-item3', label: 'Window tint', min: 0, max: 100, step: 5, value: 40 },
        {
          type: 'ticker',
          id: 'root-item4',
          label: 'Wheels',
          min: 0,
          max: 3,
          value: 0,
          choices: ['Stock', 'Sport', 'Muscle', 'Offroad'],
        },
        { type: 'checkbox', id: 'root-item5', label: 'Neon lights', checked: true },
        {
          type: 'select',
          id: 'root-item6',
          label: 'Plate style',
          value: 'blue',
          options: [
            { value: 'blue', label: 'Blue on white' },
            { value: 'yellow', label: 'Yellow on black' },
          ],
        },
        { type: 'input', id: 'root-item7', label: 'Plate text', maxLength: 8, value: 'OPENV' },
        { type: 'number', id: 'root-item8', label: 'Livery', min: 0, max: 10, value: 2 },
        { type: 'submenu', id: 'root-item9', label: 'Extras', menu: 'extras' },
        { type: 'advanced', id: 'root-item10', label: 'Repair', secondary: '$250' },
        { type: 'button', id: 'root-item11', label: 'Save', tone: 'success' },
        { type: 'button', id: 'root-item12', label: 'Reset', tone: 'danger', disabled: true },
      ],
    },
    {
      id: 'extras',
      label: 'Extras',
      items: [
        { type: 'checkbox', id: 'extras-item0', label: 'Roof rack', checked: false },
        { type: 'back', id: 'extras-item1', label: 'Back' },
      ],
    },
  ],
};

const VENDING: ListMenus = {
  main: {
    label: 'Vending machine',
    items: [
      { label: 'Buy drink', description: '$2.00', icon: 'drop', value: 'drink' },
      { label: 'Buy snack', description: '$3.00', icon: 'food', value: 'snack' },
      { label: 'More', submenu: 'more', icon: 'info' },
      { label: 'Out of order', disabled: true, icon: 'alert' },
    ],
  },
  more: { label: 'More', items: [{ label: 'Report broken', icon: 'alert', value: 'report' }] },
};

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
  if (name === 'views:close') close((payload as { key: number }).key);
  if (name === 'views:escape' && open.length) close(open[open.length - 1]!);
  if (name.startsWith('menu:')) console.info(`[preview] ${name}`, payload);
  if (name === 'view:request') return { ok: true, value: { ...MOCK_DOCTOR, generatedAt: Date.now() } };
  if (name === 'characters:list') return { ok: true, value: { characters: mockCharacters, max: 3 } };
  if (name === 'characters:select') return { ok: true, value: MOCK_SPAWNS };
  if (name === 'characters:create') {
    const c = payload as { firstName: string; lastName: string; dob: string; gender: 'male' | 'female' };
    const created = {
      id: mockCharacters.length + 10,
      stateId: 1200 + mockCharacters.length,
      ...c,
      lastPlayedAt: null,
    };
    mockCharacters = [...mockCharacters, created];
    return { ok: true, value: created };
  }
  if (name === 'characters:delete') {
    mockCharacters = mockCharacters.filter((c) => c.id !== (payload as { id: number }).id);
    return { ok: true, value: null };
  }
  if (name === 'characters:spawn') {
    for (const key of [...open]) close(key);
    return { ok: true, value: null };
  }
  return null;
});

const MOCK_DOCTOR = {
  generatedAt: 0,
  status: 'FAIL',
  checks: [
    { id: 'database.connection', area: 'database', status: 'PASS', message: 'connected, probe 51 ms' },
    {
      id: 'rbac.owner',
      area: 'rbac',
      status: 'WARN',
      message: 'nobody holds the owner role',
      fix: 'Run role add <account id> owner in the server console.',
    },
    {
      id: 'migrations.pending',
      area: 'migrations',
      status: 'PASS',
      message: 'openv-core: 9 applied, none pending',
    },
    { id: 'ledger.balance', area: 'ledger', status: 'PASS', message: '10 accounts balance to 0' },
    {
      id: 'convars.network',
      area: 'convars',
      status: 'FAIL',
      message: 'a server-authoritative network convar is not set',
      fix: 'Sample fix text (preview only).',
    },
  ],
};

const DAY = 86_400_000;
let mockCharacters: CharacterSummary[] = [
  {
    id: 1,
    stateId: 1042,
    firstName: 'Marcus',
    lastName: 'Reid',
    dob: '1994-03-14',
    gender: 'male',
    lastPlayedAt: Date.now() - 2 * DAY,
  },
  {
    id: 2,
    stateId: 1187,
    firstName: 'Elena',
    lastName: 'Voss',
    dob: '1998-09-02',
    gender: 'female',
    lastPlayedAt: Date.now() - 6 * DAY,
  },
];
const MOCK_SPAWNS: SpawnPoint[] = [
  { id: 'last', label: 'Last Location', x: 0, y: 0, z: 0, heading: 0 },
  { id: 'lsia', label: 'LSIA', x: 0, y: 0, z: 0, heading: 0 },
  { id: 'alta', label: 'Alta Street', x: 0, y: 0, z: 0, heading: 0 },
  { id: 'sandy', label: 'Sandy Shores', x: 0, y: 0, z: 0, heading: 0 },
  { id: 'paleto', label: 'Paleto Bay', x: 0, y: 0, z: 0, heading: 0 },
];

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
        onClick={() =>
          deliver({
            type: 'action:show',
            payload: { parts: [{ key: 'E' }, { text: ' Enter vehicle' }] },
          })
        }
      >
        prompt
      </Button>
      <Button onClick={() => deliver({ type: 'action:hide', payload: {} })}>hide</Button>
      <Button
        onClick={() =>
          deliver({
            type: 'info:show',
            payload: {
              title: 'Blackjack',
              description: 'Minimum bet $100\nMaximum bet $5,000\nDealer stands on 17',
            },
          })
        }
      >
        info
      </Button>
      <Button onClick={() => deliver({ type: 'info:close', payload: {} })}>close info</Button>
      <Button onClick={() => show('ui:input', GIVE_CASH)}>input</Button>
      <Button onClick={() => show('ui:list', VENDING)}>list</Button>
      <Button onClick={() => show('ui:menu', SETTINGS)}>menu</Button>
      <Button onClick={() => show('ui:characters', {})}>characters</Button>
      <Button onClick={() => show('controlPlane:panel', { sections: ['doctor'], viewer: 'Preview' })}>
        control plane
      </Button>
      <Button onClick={() => deliver({ type: 'characters:afk', payload: { seconds: 252 } })}>afk</Button>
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
