import type {
  UiPushes,
  UiPushMessage,
  UiPushName,
  UiRequestName,
  UiRequests,
} from '../../src/shared/protocol.ts';

declare global {
  interface Window {
    GetParentResourceName?: () => string;
  }
}

/** `#screen=spawn`: this page is drawn onto a world object (a DUI), not the full-screen page. */
export const screenPage = /screen=spawn\b/.test(window.location.hash) ? 'spawn' : null;

/** Inside the game the page has GetParentResourceName (a world screen is loaded from nui://); the dev preview has neither. */
export const inGame =
  typeof window.GetParentResourceName === 'function' || window.location.protocol === 'nui:';
const resourceName = (): string => window.GetParentResourceName?.() ?? 'openv-ui';

type Listener = (message: UiPushMessage) => void;
const listeners = new Set<Listener>();

/** Delivers a push to the page (the game's messages, or the dev preview's mock client). */
export function deliver(message: UiPushMessage): void {
  for (const listener of listeners) listener(message);
}

window.addEventListener('message', (event: MessageEvent) => {
  const data = event.data as Partial<UiPushMessage> | null;
  if (data && typeof data.type === 'string') deliver(data as UiPushMessage);
});

export function onPush<K extends UiPushName>(type: K, handler: (payload: UiPushes[K]) => void): () => void {
  const listener: Listener = (message) => {
    if (message.type === type) handler(message.payload as UiPushes[K]);
  };
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

type MockHandler = (name: UiRequestName, payload: unknown) => unknown;
let mock: MockHandler | null = null;
/** The dev preview answers requests itself. */
export const setMock = (handler: MockHandler): void => void (mock = handler);

export async function request<K extends UiRequestName>(
  name: K,
  payload: UiRequests[K]['input'],
): Promise<UiRequests[K]['output'] | null> {
  if (!inGame) return (mock?.(name, payload) ?? null) as UiRequests[K]['output'] | null;
  try {
    const response = await fetch(`https://${resourceName()}/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify({ name, payload }),
    });
    return (await response.json()) as UiRequests[K]['output'];
  } catch {
    return null;
  }
}
