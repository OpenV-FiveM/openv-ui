// Preview stand-ins for the Control Plane Roles section; the real checks run in openv-core.
const ROLES = [
  { name: 'moderator', label: 'Moderator', parent: null, grants: [] },
  {
    name: 'admin',
    label: 'Admin',
    parent: 'moderator',
    grants: [{ pattern: 'system.rbac.grants.manage', effect: 'allow' }],
  },
  { name: 'owner', label: 'Owner', parent: 'admin', grants: [{ pattern: '*', effect: 'allow' }] },
];

interface Override {
  pattern: string;
  effect: 'allow' | 'deny';
  expiresAt: number | null;
  grantedBy: string;
  reason: string;
}
const DAY = 86_400_000;
const CHARACTERS: Record<number, unknown[]> = {
  11: [
    {
      id: 1,
      stateId: 1042,
      firstName: 'Marcus',
      lastName: 'Reid',
      dob: '1991-04-12',
      gender: 'male',
      lastPlayedAt: Date.now(),
      deletedAt: null,
    },
  ],
  13: [
    {
      id: 4,
      stateId: 1187,
      firstName: 'Elena',
      lastName: 'Voss',
      dob: '1996-09-03',
      gender: 'female',
      lastPlayedAt: Date.now(),
      deletedAt: null,
    },
    {
      id: 5,
      stateId: 1203,
      firstName: 'Jack',
      lastName: 'Harlow',
      dob: '1988-01-22',
      gender: 'male',
      lastPlayedAt: Date.now() - 3 * DAY,
      deletedAt: null,
    },
    {
      id: 6,
      stateId: 1210,
      firstName: 'Rosa',
      lastName: 'Diaz',
      dob: '1999-06-30',
      gender: 'female',
      lastPlayedAt: Date.now() - 20 * DAY,
      deletedAt: Date.now() - 9 * DAY,
    },
  ],
};
const MIN = 60_000;
const activityOf = (accountId: number) => {
  const at = Date.now();
  const rows: [string, string, number, string | null, Record<string, unknown> | null][] = [
    ['characters:spawned', 'world_activity', 38, `character:4`, { stateId: 1187, point: 'lsia' }],
    [
      'rbac:granted',
      'config_audit',
      52,
      'account:11',
      {
        pattern: 'system.diagnostics.doctor.read',
        effect: 'allow',
        reason: 'Helping with tonight’s restart',
      },
    ],
    ['rpc:rejected', 'security_telemetry', 55, `account:${accountId}`, { failure: 'rate_limited' }],
    ['session:started', 'world_activity', 61, `account:${accountId}`, { name: NAMES[accountId] ?? 'Player' }],
    ['session:ended', 'world_activity', 26 * 60, `account:${accountId}`, { reason: 'dropped' }],
    [
      'characters:created',
      'world_activity',
      27 * 60,
      `account:${accountId}`,
      { stateId: 1203, name: 'Jack Harlow' },
    ],
    ['rbac:roleAssigned', 'config_audit', 28 * 60, 'account:11', { role: 'moderator' }],
  ];
  return rows.map(([name, stream, ago, actor, data], i) => ({
    id: 900 - i,
    stream,
    name,
    correlationId: `01KC0Q4M3V7X8Y9Z0A1B2C3F${i}0`,
    actor,
    subject: `account:${accountId}`,
    data: data ? JSON.stringify(data) : null,
    at: at - ago * MIN,
  }));
};
const NAMES: Record<number, string> = { 11: 'Preview', 13: 'Nova', 14: 'Kestrel' };
const LOG = [11, 13, 12]
  .flatMap((id) => activityOf(id))
  .sort((x, y) => y.at - x.at)
  .map((e, i) => Object.assign(e, { id: 2000 - i, correlationId: `01KC0Q4M3V7X8Y9Z0A1B2C${2000 - i}` }));
const accounts = new Map<number, { roles: string[]; overrides: Override[] }>([
  [11, { roles: ['owner'], overrides: [] }],
  [
    13,
    {
      roles: ['moderator'],
      overrides: [
        {
          pattern: 'system.diagnostics.doctor.read',
          effect: 'allow',
          expiresAt: Date.now() + 6 * 3_600_000,
          grantedBy: 'account:11',
          reason: 'Helping with tonight’s restart',
        },
      ],
    },
  ],
]);

const accountOf = (target: string): number | null => {
  const account = /^account:(\d+)$/.exec(target);
  if (account) return Number(account[1]);
  return /^\d+$/.test(target) ? Number(target) + 10 : null;
};
const entry = (id: number) => {
  if (!accounts.has(id)) accounts.set(id, { roles: [], overrides: [] });
  return accounts.get(id)!;
};

export function mockRoles(name: string, payload: Record<string, unknown> | null): unknown {
  const p = payload ?? {};
  if (name === 'roles') return { ok: true, value: ROLES };
  if (name === 'events') {
    const q = p as {
      stream: string | null;
      name: string | null;
      correlationId: string | null;
      who: string | null;
      before: number | null;
      after: number | null;
    };
    if (q.after !== null && Math.random() < 0.5) {
      const id = Math.max(q.after, ...LOG.map((e) => e.id)) + 1;
      LOG.unshift({
        id,
        stream: 'security_telemetry',
        name: 'rpc:rejected',
        correlationId: `01KC0Q4M3V7X8Y9Z0A1B2C${id}`,
        actor: 'account:13',
        subject: 'account:13',
        data: JSON.stringify({ rpc: 'controlPlane:roles', failure: 'rate_limited' }),
        at: Date.now(),
      });
    }
    const events = LOG.filter(
      (e) =>
        (!q.stream || e.stream === q.stream) &&
        (!q.name || e.name === q.name) &&
        (!q.correlationId || e.correlationId === q.correlationId) &&
        (!q.who || e.actor === q.who || e.subject === q.who) &&
        (q.before === null || e.id < q.before) &&
        (q.after === null || e.id > q.after),
    );
    return { ok: true, value: { events: events.slice(0, 50), more: false } };
  }
  if (name === 'activity') {
    const stream = p.stream as string | null;
    const events = activityOf(Number(p.accountId)).filter((e) => !stream || e.stream === stream);
    return { ok: true, value: { events, more: false } };
  }
  if (name === 'characters') return { ok: true, value: CHARACTERS[Number(p.accountId)] ?? [] };
  if (name === 'access') {
    const id = accountOf(String(p.target));
    if (id === null || id > 99) return { ok: false, reason: 'unknown_account' };
    return { ok: true, value: { accountId: id, name: NAMES[id] ?? null, ...entry(id) } };
  }
  const id = Number(p.accountId);
  const account = entry(id);
  if (name === 'roleSet') {
    account.roles = p.member
      ? [...new Set([...account.roles, String(p.role)])]
      : account.roles.filter((r) => r !== p.role);
    return { ok: true, value: true };
  }
  if (name === 'permGrant') {
    account.overrides = account.overrides.filter((o) => o.pattern !== p.pattern);
    account.overrides.push({
      pattern: String(p.pattern),
      effect: p.effect === 'deny' ? 'deny' : 'allow',
      expiresAt: p.durationMs === null ? null : Date.now() + Number(p.durationMs),
      grantedBy: 'account:11',
      reason: String(p.reason),
    });
    return { ok: true, value: true };
  }
  if (name === 'permRevoke') {
    const before = account.overrides.length;
    account.overrides = account.overrides.filter((o) => o.pattern !== p.pattern);
    return account.overrides.length < before ? { ok: true, value: true } : { ok: false, reason: 'not_found' };
  }
  if (name === 'permCheck') {
    const node = String(p.node);
    const hit = account.overrides.find((o) => o.pattern === node);
    if (hit)
      return {
        ok: true,
        value: { allowed: hit.effect === 'allow', source: `personal_${hit.effect}`, matched: node },
      };
    if (account.roles.includes('owner'))
      return { ok: true, value: { allowed: true, source: 'role_allow', matched: '*' } };
    return { ok: true, value: { allowed: false, source: 'default_deny', matched: null } };
  }
  return undefined;
}
