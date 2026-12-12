import { mockMoney } from './mockMoney.ts';
import { mockRoles } from './mockRoles.ts';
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
import {
  Activity,
  Ban,
  HeartCrack,
  Sparkles,
  BellOff,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  CircleX,
  Clock,
  EyeOff,
  Image,
  Info,
  List,
  Loader,
  MessageSquare,
  MousePointerClick,
  PanelTop,
  PanelTopClose,
  Pin,
  PinOff,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
  TextCursorInput,
  TriangleAlert,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { mockConfig } from './mockConfig.ts';
import { Button } from '../kit/Button.tsx';
import { deliver, setMock } from '../nui.ts';
import './preview.css';
import type { UiPushes } from '../../../src/shared/protocol.ts';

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

const HUD_DEFS = {
  prog_mod: { icon: 'coffee', color: '#D6451A', type: 'timed' },
  heal_ticks: { icon: 'stethoscope', color: '#52984A', type: 'timed' },
  pursuit: { icon: 'zap', color: '#F5DD42', type: 'permanent' },
} as const;
const HUD_STATUSES = [
  { name: 'hunger', value: 66, max: 100, icon: 'food', color: '#F2A72E', flash: true, order: 1 },
  { name: 'thirst', value: 8, max: 100, icon: 'drink', color: '#F2A72E', flash: true, order: 2 },
  {
    name: 'stress',
    value: 12,
    max: 100,
    icon: 'brain',
    color: '#A57BFF',
    inverted: true,
    hideZero: true,
    order: 3,
  },
] as const;
let hudShown = false;
let hudHealth = 84;
function hud(buffs: UiPushes['hud:state']['buffs'] = []): void {
  deliver({ type: 'hud:state', payload: { statuses: [...HUD_STATUSES], defs: HUD_DEFS, buffs } });
}
function hudVitals(): void {
  deliver({ type: 'hud:vitals', payload: { health: hudHealth, maxHealth: 100, armour: 40, dead: false } });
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
  if (name === 'views:close') close((payload as { key: number }).key);
  if (name === 'views:escape' && open.length) close(open[open.length - 1]!);
  if (name.startsWith('menu:')) console.info(`[preview] ${name}`, payload);
  if (name === 'view:request') {
    const ask = payload as { name: string; payload: Record<string, unknown> | null };
    if (ask.name === 'doctor') return { ok: true, value: { ...MOCK_DOCTOR, generatedAt: Date.now() } };
    if (ask.name === 'sessions') return { ok: true, value: mockSessions() };
    if (ask.name === 'realtimeTicket') return { ok: false, reason: 'off' };
    const money = mockMoney(ask.name, ask.payload);
    if (money !== undefined) return money;
    const role = mockRoles(ask.name, ask.payload);
    if (role !== undefined) return role;
    return mockConfig(ask.name, ask.payload);
  }
  if (name === 'characters:list') return { ok: true, value: { characters: mockCharacters, max: 3 } };
  if (name === 'characters:select') return { ok: true, value: MOCK_SPAWNS };
  if (name === 'characters:deselect' || name === 'characters:focus') return { ok: true, value: null };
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
      id: 'rbac.roles',
      area: 'rbac',
      status: 'WARN',
      message: 'nobody holds the owner role',
      fix: 'Run role add <account id> owner in the server console.',
    },
    {
      id: 'migrations.openv-gov',
      area: 'migrations',
      status: 'PASS',
      message: 'openv-core: 9 applied, none pending',
    },
    { id: 'ledger.balance', area: 'ledger', status: 'PASS', message: '10 accounts balance to 0' },
    {
      id: 'convars.security',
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

interface Action {
  label: string;
  icon: LucideIcon;
  run: () => void;
}

const SAMPLE_ICONS = {
  success: CircleCheck,
  warn: TriangleAlert,
  error: CircleX,
  info: Info,
  standard: MessageSquare,
};

const GROUPS: { title: string; actions: Action[] }[] = [
  {
    title: 'Notifications',
    actions: [
      ...SAMPLES.map((s) => ({
        label: labelOfType(s.type),
        icon: SAMPLE_ICONS[s.type],
        run: () => notify(s),
      })),
      {
        label: 'Persistent',
        icon: Pin,
        run: () =>
          notify({
            type: 'info',
            id: 'dev:persistent',
            title: 'On duty',
            message: 'Persistent until removed',
          }),
      },
      {
        label: 'Remove persistent',
        icon: PinOff,
        run: () => deliver({ type: 'notify:remove', payload: { id: 'dev:persistent' } }),
      },
      { label: 'Clear all', icon: BellOff, run: () => deliver({ type: 'notify:clear', payload: {} }) },
    ],
  },
  {
    title: 'Progress',
    actions: [
      { label: 'Start (5 s)', icon: Loader, run: () => progress('Repairing engine', 5000) },
      { label: 'Cancel', icon: Ban, run: progressCancel },
    ],
  },
  {
    title: 'Status HUD',
    actions: [
      {
        label: 'Show or hide',
        icon: Activity,
        run: () => {
          hudShown = !hudShown;
          hudVitals();
          hud();
          deliver({
            type: 'hud:minimap',
            payload: {
              radar: true,
              compass: true,
              anchor: { leftX: 0.02, rightX: 0.1606, topY: 0.7938, bottomY: 0.97 },
            },
          });
          deliver({
            type: 'hud:location',
            payload: {
              heading: 42,
              direction: 'NE',
              street: 'Alta St',
              cross: 'Vespucci Blvd',
              area: 'Downtown',
              time: '21:40',
            },
          });
          deliver({ type: 'hud:waypoint', payload: { offset: 30, miles: '2.0' } });
          deliver({ type: 'hud:visible', payload: { visible: hudShown } });
        },
      },
      {
        label: 'Take damage',
        icon: HeartCrack,
        run: () => {
          hudHealth = hudHealth <= 10 ? 84 : hudHealth - 25;
          hudVitals();
        },
      },
      {
        label: 'Buffs',
        icon: Sparkles,
        run: () =>
          hud([
            { key: 1, id: 'prog_mod', total: 20, leftMs: 20_000 },
            { key: 2, id: 'heal_ticks', total: 30, leftMs: 8_000 },
            { key: 3, id: 'pursuit', label: 'S+' },
          ]),
      },
    ],
  },
  {
    title: 'Prompts and overlays',
    actions: [
      {
        label: 'Action prompt',
        icon: MousePointerClick,
        run: () =>
          deliver({ type: 'action:show', payload: { parts: [{ key: 'E' }, { text: ' Enter vehicle' }] } }),
      },
      { label: 'Hide prompt', icon: EyeOff, run: () => deliver({ type: 'action:hide', payload: {} }) },
      {
        label: 'Info overlay',
        icon: PanelTop,
        run: () =>
          deliver({
            type: 'info:show',
            payload: {
              title: 'Blackjack',
              description: 'Minimum bet $100\nMaximum bet $5,000\nDealer stands on 17',
            },
          }),
      },
      {
        label: 'Close overlay',
        icon: PanelTopClose,
        run: () => deliver({ type: 'info:close', payload: {} }),
      },
      {
        label: 'Idle warning',
        icon: Clock,
        run: () => deliver({ type: 'characters:afk', payload: { seconds: 252 } }),
      },
    ],
  },
  {
    title: 'Dialogs',
    actions: [
      {
        label: 'Confirm',
        icon: CircleHelp,
        run: () =>
          confirm({
            title: 'Sell vehicle?',
            description: 'Sell your Karin Futo for $4,200.00. This cannot be undone.',
            accept: 'Sell',
            deny: 'Keep it',
          }),
      },
      { label: 'Input', icon: TextCursorInput, run: () => show('ui:input', GIVE_CASH) },
      { label: 'List menu', icon: List, run: () => show('ui:list', VENDING) },
      { label: 'Settings menu', icon: Settings, run: () => show('ui:menu', SETTINGS) },
    ],
  },
  {
    title: 'Screens',
    actions: [
      { label: 'Characters', icon: Users, run: () => show('ui:characters', {}) },
      {
        label: 'Control Plane',
        icon: ShieldCheck,
        run: () =>
          show('controlPlane:panel', {
            sections: ['doctor', 'players', 'money', 'logs', 'roles', 'config'],
            actions: ['moneyAdjust', 'moneyUndo'],
            viewer: 'Preview',
          }),
      },
    ],
  },
];

function labelOfType(type: string): string {
  return type[0]!.toUpperCase() + type.slice(1);
}

const MINUTE = 60_000;
const mockSessions = () =>
  [
    {
      source: 1,
      name: 'Preview',
      state: 'active',
      ago: 95,
      character: { id: 1, stateId: 1042, name: 'Marcus Reid' },
    },
    {
      source: 3,
      name: 'Nova',
      state: 'active',
      ago: 41,
      character: { id: 4, stateId: 1187, name: 'Elena Voss' },
    },
    { source: 4, name: 'Kestrel', state: 'selecting', ago: 2, character: null },
    { source: 7, name: 'Driftwood', state: 'connecting', ago: 0, character: null },
  ].map(({ ago, ...r }, i) =>
    Object.assign(r, {
      sessionId: `01KC0Q4M3V7X8Y9Z0A1B2C3D4${i}`,
      accountId: r.source + 10,
      startedAt: Date.now() - ago * MINUTE,
      correlationId: `01KC0Q4M3V7X8Y9Z0A1B2C3E5${i}`,
    }),
  );

function Toolbar() {
  const [backdrops, setBackdrops] = useState<string[]>([]);
  const [backdrop, setBackdrop] = useState(() => localStorage.getItem('ov-backdrop') ?? '');
  const [hidden, setHidden] = useState(() => localStorage.getItem('ov-dev-hidden') === '1');
  const [last, setLast] = useState<string | null>(null);
  const [theme, setTheme] = useState(() => localStorage.getItem('ov-theme') ?? 'dark');
  useEffect(() => {
    localStorage.setItem('ov-theme', theme);
    const root = document.getElementById('root');
    if (root) root.dataset['theme'] = theme;
  }, [theme]);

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
      ? `#000 url("/backdrops/${encodeURIComponent(backdrop)}") center / cover no-repeat fixed`
      : '#3a4048';
  }, [backdrop]);

  // While the menu is open the game screen sits to its right, so the menu never covers a view.
  useEffect(() => {
    localStorage.setItem('ov-dev-hidden', hidden ? '1' : '0');
    document.body.classList.toggle('ov-dev-docked', !hidden);
  }, [hidden]);

  if (hidden)
    return (
      <button type="button" className="ov-dev-tab ov-display" onClick={() => setHidden(false)}>
        <ChevronRight size="1.25rem" /> Preview
      </button>
    );

  return (
    <aside className="ov-dev">
      <header className="ov-dev__head">
        <span className="ov-dev__brand ov-display">Preview</span>
        <button
          type="button"
          className="ov-dev__hide"
          aria-label="Hide the menu"
          onClick={() => setHidden(true)}
        >
          <ChevronLeft size="1.25rem" />
        </button>
      </header>
      <div className="ov-dev__scroll">
        {GROUPS.map((group) => (
          <section key={group.title} className="ov-dev__group">
            <div className="ov-dev__title">{group.title}</div>
            {group.actions.map(({ label, icon: Icon, run }) => (
              <button
                key={label}
                type="button"
                className={`ov-dev__item ov-display${last === label ? ' ov-dev__item--active' : ''}`}
                onClick={() => {
                  setLast(label);
                  run();
                }}
              >
                <Icon size="1.125rem" strokeWidth={1.75} />
                {label}
              </button>
            ))}
          </section>
        ))}
      </div>
      <footer className="ov-dev__foot">
        <label className="ov-dev__backdrop">
          <Image size="1rem" />
          <select value={backdrop} onChange={(e) => setBackdrop(e.target.value)}>
            <option value="">No backdrop</option>
            {backdrops.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </label>
        <Button onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
          {theme === 'light' ? <Moon size="1rem" /> : <Sun size="1rem" />}
          {theme === 'light' ? 'Dark mode' : 'Light mode'}
        </Button>
        <Button
          onClick={() => {
            setLast(null);
            [...open].forEach((key) => close(key));
          }}
        >
          <X size="1rem" /> Close all views
        </Button>
      </footer>
    </aside>
  );
}

export function mountPreview(): void {
  const host = document.createElement('div');
  document.body.appendChild(host);
  createRoot(host).render(<Toolbar />);
}
