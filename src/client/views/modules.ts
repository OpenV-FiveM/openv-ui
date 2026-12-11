import * as contracts from '@openv/contracts';
import { UI_RESOURCE, type ViewDefinition } from '@openv/contracts';
import { onRequest, push } from '../nui/bridge.ts';
import { closeView, openView, setSuspended } from './views.ts';

// Module views (docs/03 §A.2): declared in contracts by the resource that owns them, rendered from its
// `ui/views.tsx` (compiled into this page), and talking only to that resource.
const declared = new Map<string, ViewDefinition>();
for (const value of Object.values(contracts)) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
  for (const entry of Object.values(value as Record<string, unknown>)) {
    const def = entry as Partial<ViewDefinition> | null;
    if (def && typeof def === 'object' && def.kind === 'view' && typeof def.id === 'string')
      declared.set(def.id, def as ViewDefinition);
  }
}

const MAX_PROPS = 64 * 1024;

interface Entry {
  opener: string;
  onRequest: (name: string, payload: unknown) => unknown;
}
const open = new Map<number, Entry>();

export function viewOpen(
  resource: string,
  viewId: unknown,
  props: unknown,
  answer: (name: string, payload: unknown) => unknown,
  onClose: () => void,
): number | null {
  const def = declared.get(String(viewId));
  let size = Infinity;
  try {
    size = JSON.stringify(props ?? null).length;
  } catch {
    // not serialisable
  }
  const why = !def
    ? 'not declared in @openv/contracts'
    : def.owner === UI_RESOURCE || def.owner !== resource
      ? `owned by ${def.owner}`
      : size > MAX_PROPS
        ? 'props too large or not serialisable'
        : null;
  if (why || !def) {
    console.warn(`[openv-ui] ${resource}: view ${String(viewId)} refused: ${why}`);
    return null;
  }
  const key = openView(def as never, resource, (props ?? null) as never, () => {
    open.delete(key);
    try {
      onClose();
    } catch (error) {
      console.error(`[openv-ui] ${resource}: view close handler failed:`, error);
    }
  });
  open.set(key, { opener: resource, onRequest: answer });
  return key;
}

export function viewPush(resource: string, key: number, type: unknown, payload: unknown): boolean {
  if (open.get(Number(key))?.opener !== resource) return false;
  push('view:message', { key: Number(key), type: String(type), payload });
  return true;
}

export function viewSuspend(resource: string, key: number, suspended: unknown): void {
  if (open.get(Number(key))?.opener === resource) setSuspended(Number(key), suspended === true);
}

export function viewClose(resource: string, key: number): void {
  if (open.get(Number(key))?.opener === resource) closeView(Number(key));
}

onRequest('view:request', async ({ key, name, payload }) => {
  const entry = open.get(Number(key));
  if (!entry) return null;
  try {
    return (await entry.onRequest(String(name), payload)) ?? null;
  } catch (error) {
    console.error(`[openv-ui] ${entry.opener}: view request ${String(name)} failed:`, error);
    return null;
  }
});
