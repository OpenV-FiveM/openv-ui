// Preview only: a sample namespace for the Control Plane's Config section, kept in memory.

import {
  accessRulesSchema,
  characterRulesSchema,
  CHARACTER_RULE_DEFAULTS,
  KERNEL_CONFIG_INFO,
  queueRulesSchema,
  QUEUE_RULE_DEFAULTS,
  roleRecordSchema,
  spawnPointRecordSchema,
  taxRulePayloadSchema,
  zoneDefinitionSchema,
} from '@openv/contracts';
import { z } from 'zod/mini';

const json = (schema: z.ZodMiniType) => z.toJSONSchema(schema, { unrepresentable: 'any' });

interface Version {
  version: number;
  status: 'draft' | 'published' | 'superseded' | 'discarded';
  value: unknown;
  author: string;
  reason: string | null;
  createdAt: number;
  publishedAt: number | null;
}

const HOUR = 3_600_000;
const store = new Map<string, Version[]>([
  [
    'economy.taxRules/sales',
    [
      {
        version: 1,
        status: 'superseded',
        value: { category: 'purchase.retail', rateBps: 800, treasury: 3, enabled: true },
        author: 'account:1',
        reason: 'First sales tax',
        createdAt: Date.now() - 48 * HOUR,
        publishedAt: Date.now() - 48 * HOUR,
      },
      {
        version: 2,
        status: 'published',
        value: { category: 'purchase.retail', rateBps: 1000, maxTax: 50000, treasury: 3, enabled: true },
        author: 'account:1',
        reason: 'Raised after the council vote',
        createdAt: Date.now() - 2 * HOUR,
        publishedAt: Date.now() - 2 * HOUR,
      },
    ],
  ],
  ['economy.taxRules/income', []],
  [
    'spatial.zones/legion',
    [
      {
        version: 1,
        status: 'published',
        value: {
          label: 'Legion Square',
          shape: {
            type: 'box',
            center: { x: 195, y: -933, z: 30 },
            length: 80,
            width: 60,
            heading: 50,
            minZ: 20,
            maxZ: 60,
          },
          bucket: 0,
          enabled: true,
        },
        author: 'account:1',
        reason: 'First zone',
        createdAt: Date.now() - 24 * HOUR,
        publishedAt: Date.now() - 24 * HOUR,
      },
      {
        version: 2,
        status: 'draft',
        value: {
          label: 'Legion Square',
          shape: {
            type: 'box',
            center: { x: 210, y: -920, z: 30 },
            length: 80,
            width: 60,
            heading: 50,
            minZ: 20,
            maxZ: 60,
          },
          bucket: 0,
          enabled: true,
        },
        author: 'account:1',
        reason: null,
        createdAt: Date.now() - HOUR,
        publishedAt: null,
      },
    ],
  ],
  [
    'characters.spawnPoints/alta',
    [
      {
        version: 1,
        status: 'draft',
        value: { label: 'Alta Street', x: -250.1, y: -940.3, z: 31.2, heading: 205, enabled: true },
        author: 'account:1',
        reason: null,
        createdAt: Date.now() - HOUR,
        publishedAt: null,
      },
    ],
  ],
]);
const DEFAULTS: Record<string, unknown> = {
  'characters.spawnPoints/lsia': {
    label: 'LSIA',
    x: -1037.7,
    y: -2737.8,
    z: 20.2,
    heading: 330,
    enabled: true,
  },
  'characters.spawnPoints/alta': {
    label: 'Alta Street',
    x: -266.5,
    y: -955.8,
    z: 31.2,
    heading: 205,
    enabled: true,
  },
  'rbac.roles/moderator': { label: 'Moderator', parent: null, enabled: true, grants: [] },
  'rbac.roles/admin': {
    label: 'Admin',
    parent: 'moderator',
    enabled: true,
    grants: [{ pattern: 'system.rbac.grants.manage', effect: 'allow' }],
  },
  'rbac.roles/owner': {
    label: 'Owner',
    parent: 'admin',
    enabled: true,
    grants: [{ pattern: '*', effect: 'allow' }],
  },
  'economy.taxRules/income': {
    category: 'payroll.wage',
    payeeType: 'character',
    rateBps: 500,
    treasury: 3,
    enabled: true,
  },
  'characters.rules/default': CHARACTER_RULE_DEFAULTS,
  'access.queue/default': QUEUE_RULE_DEFAULTS,
  'access.rules/default': { whitelist: false },
};

const fail = (reason: string, message?: string) => ({ ok: false, reason, ...(message ? { message } : {}) });
const live = (key: string) => store.get(key)?.find((v) => v.status === 'published');
const draftOf = (key: string) => store.get(key)?.find((v) => v.status === 'draft');
const versions = (key: string) => {
  if (!store.has(key)) store.set(key, []);
  return store.get(key)!;
};

function changes(
  before: unknown,
  after: unknown,
  path = '',
): { path: string; before: unknown; after: unknown }[] {
  const plain = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);
  if (plain(before) && plain(after))
    return [...new Set([...Object.keys(before), ...Object.keys(after)])]
      .sort()
      .flatMap((k) => changes(before[k], after[k], path ? `${path}.${k}` : k));
  return JSON.stringify(before) === JSON.stringify(after) ? [] : [{ path, before, after }];
}

function publish(key: string, value: unknown, reason: string) {
  const list = versions(key);
  for (const v of list) if (v.status === 'published') v.status = 'superseded';
  const version = list.length + 1;
  list.push({
    version,
    status: 'published',
    value,
    author: 'account:1',
    reason,
    createdAt: Date.now(),
    publishedAt: Date.now(),
  });
  return version;
}

const area = (namespace: string, schema: z.ZodMiniType) => ({
  namespace,
  info: KERNEL_CONFIG_INFO[namespace] ?? null,
  jsonSchema: json(schema),
});
const NAMESPACES = [
  area('rbac.roles', roleRecordSchema),
  area('economy.taxRules', taxRulePayloadSchema),
  area('spatial.zones', zoneDefinitionSchema),
  area('characters.rules', characterRulesSchema),
  area('characters.spawnPoints', spawnPointRecordSchema),
  area('access.rules', accessRulesSchema),
  area('access.queue', queueRulesSchema),
];

// The game client puts a new shape at the player's feet; the preview uses Legion Square.
const AT = { x: 195, y: -933, z: 30 };
const BUILDER_SHAPES: Record<string, unknown> = {
  box: { type: 'box', center: AT, length: 10, width: 10, heading: 0, minZ: 29, maxZ: 33 },
  sphere: { type: 'sphere', center: AT, radius: 5 },
  cylinder: { type: 'cylinder', center: { x: AT.x, y: AT.y }, radius: 5, minZ: 29, maxZ: 33 },
  poly: { type: 'poly', points: [] },
};

const keysOf = (namespace: string) =>
  [...new Set([...store.keys(), ...Object.keys(DEFAULTS)])]
    .filter((id) => id.startsWith(`${namespace}/`))
    .sort()
    .map((id) => id.slice(namespace.length + 1));

export function mockConfig(name: string, payload: Record<string, unknown> | null): unknown {
  const key = `${String(payload?.['namespace'] ?? '')}/${String(payload?.['key'] ?? '')}`;
  const now = live(key)?.value ?? DEFAULTS[key] ?? null;
  if (name.startsWith('builder'))
    return name === 'builderConvert'
      ? (BUILDER_SHAPES[String(payload?.['type'])] ?? null)
      : name === 'builderHere'
        ? { ...AT, heading: 90 }
        : true;
  switch (name) {
    case 'treasuries':
      return {
        ok: true,
        value: [
          { id: 3, owner: 'government:state' },
          { id: 41, owner: 'government:city' },
        ],
      };
    case 'configNamespaces':
      return {
        ok: true,
        value: NAMESPACES.map((n) => ({
          ...n,
          keys: keysOf(n.namespace).map((k) => {
            const id = `${n.namespace}/${k}`;
            return {
              key: k,
              publishedVersion: live(id)?.version ?? null,
              hasDefault: id in DEFAULTS,
              draftVersion: draftOf(id)?.version ?? null,
            };
          }),
        })),
      };
    case 'configRecord': {
      const draft = draftOf(key);
      return {
        ok: true,
        value: {
          live: now,
          publishedVersion: live(key)?.version ?? null,
          draft: draft?.value ?? null,
          draftVersion: draft?.version ?? null,
          changes: draft ? changes(now, draft.value) : [],
          history: versions(key)
            .filter((v) => v.status !== 'draft')
            .map(({ value: _value, ...rest }) => rest)
            .reverse(),
        },
      };
    }
    case 'configDraft': {
      const value = payload?.['value'] as Record<string, unknown>;
      const rate = value?.['rateBps'];
      if (key.startsWith('economy.taxRules/') && (typeof rate !== 'number' || rate < 0 || rate > 10_000))
        return fail('invalid_payload', 'rateBps: Too big: expected number to be <=10000');
      const list = versions(key);
      const open = draftOf(key);
      if (open) open.value = value;
      else
        list.push({
          version: list.length + 1,
          status: 'draft',
          value,
          author: 'account:1',
          reason: null,
          createdAt: Date.now(),
          publishedAt: null,
        });
      return { ok: true, value: { version: draftOf(key)!.version, changes: changes(now, value) } };
    }
    case 'configDiscard': {
      const open = draftOf(key);
      if (!open) return fail('no_draft');
      open.status = 'discarded';
      return { ok: true, value: true };
    }
    case 'configPublish': {
      const open = draftOf(key);
      if (!open) return fail('no_draft');
      for (const v of versions(key)) if (v.status === 'published') v.status = 'superseded';
      Object.assign(open, {
        status: 'published',
        reason: String(payload?.['reason']),
        publishedAt: Date.now(),
      });
      return { ok: true, value: { version: open.version, changes: changes(now, open.value) } };
    }
    case 'configPublishSet': {
      const records = (payload?.['records'] as { namespace: string; key: string }[]) ?? [];
      if (records.some((r) => !draftOf(r.namespace + '/' + r.key))) return fail('no_draft');
      return {
        ok: true,
        value: records.map((r) => ({
          ...r,
          ...(mockConfig('configPublish', { ...r, reason: payload?.['reason'] }) as { value: object }).value,
        })),
      };
    }
    case 'configRollback': {
      const source = versions(key).find((v) => v.version === payload?.['version']);
      if (!source) return fail('not_found');
      const version = publish(key, source.value, String(payload?.['reason']));
      return { ok: true, value: { version, changes: changes(now, source.value) } };
    }
    default:
      return null;
  }
}
