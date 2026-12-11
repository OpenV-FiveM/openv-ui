// Preview only: a sample namespace for the Control Plane's Config section, kept in memory.

const SCHEMA = {
  type: 'object',
  properties: {
    enabled: { type: 'boolean' },
    rate: { type: 'number', minimum: 0, maximum: 100 },
    category: { type: 'string', enum: ['purchase', 'salary', 'transfer'] },
    label: { type: 'string', maxLength: 40 },
    exempt: { type: 'array', items: { type: 'string' } },
    cap: { anyOf: [{ type: 'integer', minimum: 0 }, { type: 'null' }] },
  },
  required: ['enabled', 'rate', 'category', 'exempt', 'cap'],
  additionalProperties: false,
};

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
        value: { enabled: true, rate: 8, category: 'purchase', exempt: [], cap: null },
        author: 'account:1',
        reason: 'First sales tax',
        createdAt: Date.now() - 48 * HOUR,
        publishedAt: Date.now() - 48 * HOUR,
      },
      {
        version: 2,
        status: 'published',
        value: { enabled: true, rate: 10, category: 'purchase', label: 'Sales', exempt: ['food'], cap: null },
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
  'characters.rules/default': { maxCharacters: 3, deleteEnabled: true },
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
  'economy.taxRules/income': { enabled: false, rate: 5, category: 'salary', exempt: [], cap: 5000 },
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

const NAMESPACES = [
  {
    namespace: 'rbac.roles',
    info: {
      group: 'Permissions',
      label: 'Roles',
      description: 'What each staff role may do, and which role it builds on.',
    },
    jsonSchema: {
      type: 'object',
      properties: {
        label: { type: 'string', minLength: 1, maxLength: 64 },
        parent: { anyOf: [{ type: 'string', pattern: '^[a-z][a-z0-9_]{0,31}$' }, { type: 'null' }] },
        enabled: { type: 'boolean' },
        grants: {
          type: 'array',
          maxItems: 200,
          items: {
            type: 'object',
            properties: {
              pattern: { type: 'string' },
              effect: { type: 'string', enum: ['allow', 'deny'] },
            },
            required: ['pattern', 'effect'],
          },
        },
      },
      required: ['label', 'parent', 'enabled', 'grants'],
    },
  },
  {
    namespace: 'characters.spawnPoints',
    info: {
      group: 'Characters',
      label: 'Spawn points',
      description: 'Where a character can choose to wake up.',
    },
    jsonSchema: {
      type: 'object',
      properties: {
        label: { type: 'string', minLength: 1, maxLength: 64 },
        x: { type: 'number' },
        y: { type: 'number' },
        z: { type: 'number' },
        heading: { type: 'number' },
        enabled: { type: 'boolean' },
      },
      required: ['label', 'x', 'y', 'z', 'heading', 'enabled'],
    },
  },
  {
    namespace: 'spatial.zones',
    info: { group: 'World', label: 'Zones', description: 'Areas of the map other systems react to.' },
    jsonSchema: {
      type: 'object',
      properties: {
        label: { type: 'string', maxLength: 64 },
        shape: {},
        bucket: { anyOf: [{ type: 'integer', minimum: 0 }, { type: 'null' }] },
        enabled: { type: 'boolean' },
      },
      required: ['label', 'shape', 'bucket', 'enabled'],
    },
  },
  {
    namespace: 'economy.taxRules',
    info: {
      group: 'Economy',
      label: 'Tax rules',
      description: 'Taxes the ledger takes from payments, one rule per tax.',
    },
    jsonSchema: SCHEMA,
  },
  {
    namespace: 'characters.rules',
    info: {
      group: 'Characters',
      label: 'Character rules',
      description: 'How many characters a player may have and the rules for making them.',
    },
    jsonSchema: {
      type: 'object',
      properties: {
        maxCharacters: { type: 'integer', minimum: 1, maximum: 20 },
        deleteEnabled: { type: 'boolean' },
      },
      required: ['maxCharacters', 'deleteEnabled'],
    },
  },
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
      const rate = value?.['rate'];
      if (key.startsWith('economy.taxRules/') && (typeof rate !== 'number' || rate < 0 || rate > 100))
        return fail('invalid_payload', 'rate: Too big: expected number to be <=100');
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
