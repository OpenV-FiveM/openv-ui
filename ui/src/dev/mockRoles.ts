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
const NAMES: Record<number, string> = { 11: 'Preview', 13: 'Nova', 14: 'Kestrel' };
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
