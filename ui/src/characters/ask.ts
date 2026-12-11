import type { Outcome, UiRequests } from '../../../src/shared/protocol.ts';
import { request } from '../nui.ts';

type CharacterRequest = Extract<keyof UiRequests, `characters:${string}`>;

/** A character request; no answer (no game client) counts as a failure. */
export async function ask<K extends CharacterRequest>(
  name: K,
  input: UiRequests[K]['input'],
): Promise<UiRequests[K]['output']> {
  const result = (await request(name, input)) as Outcome<unknown> | null;
  return (result ?? { ok: false, reason: 'no_client' }) as UiRequests[K]['output'];
}
