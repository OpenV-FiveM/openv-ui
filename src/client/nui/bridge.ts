import type {
  UiPushes,
  UiPushName,
  UiRequestMessage,
  UiRequestName,
  UiRequests,
} from '../../shared/protocol.ts';

// Pattern: Framework-V `fv-ui/src/client/nui/services/bridge.ts`.
type Handler<K extends UiRequestName> = (
  input: UiRequests[K]['input'],
) => UiRequests[K]['output'] | Promise<UiRequests[K]['output']>;

const handlers = new Map<string, (input: unknown) => unknown>();
/** NUI drops messages sent before the page loaded: they wait here until `ui:ready`. */
let pending: unknown[] | null = [];

export function push<K extends UiPushName>(type: K, payload: UiPushes[K]): void {
  const message = { type, payload };
  if (pending) pending.push(message);
  else SendNUIMessage(message);
}

export function onRequest<K extends UiRequestName>(name: K, handler: Handler<K>): void {
  if (handlers.has(name)) throw new Error(`ui request '${name}' already has a handler`);
  handlers.set(name, handler as (input: unknown) => unknown);
}

onRequest('ui:ready', ({ userAgent }) => {
  console.log(`[openv-ui] page ready: ${String(userAgent).slice(0, 200)}`);
  const queued = pending ?? [];
  pending = null;
  for (const message of queued) SendNUIMessage(message);
  return null;
});

RegisterNuiCallback('request', async (data: UiRequestMessage, reply: (value: unknown) => void) => {
  const handler = handlers.get(data?.name);
  if (!handler) {
    console.warn(`[openv-ui] the page sent an unknown request: ${String(data?.name)}`);
    return reply({ ok: false, reason: 'unknown_request' });
  }
  try {
    reply((await handler(data.payload ?? {})) ?? null);
  } catch (error) {
    console.error(`[openv-ui] request ${data.name} failed: ${String(error)}`);
    reply({ ok: false, reason: 'failed' });
  }
});
