import { NOTIFY_DEFAULT_MS, notifyOptionsSchema, type NotifyOptions } from '@openv/contracts';
import { push } from '../nui/bridge.ts';

let next = 0;

/** False when the options don't match the contract (logged); the page never sees unchecked input. */
export function notify(options: NotifyOptions, from: string): boolean {
  const parsed = notifyOptionsSchema.safeParse(options);
  if (!parsed.success) {
    console.warn(`[openv-ui] ${from}: notification refused: ${parsed.error.issues[0]?.message ?? 'invalid'}`);
    return false;
  }
  const { id, duration, ...rest } = parsed.data;
  push('notify:add', {
    ...rest,
    key: `n${++next}`,
    id,
    duration: id ? null : (duration ?? NOTIFY_DEFAULT_MS),
  });
  return true;
}

export const notifyRemove = (id: string): void => push('notify:remove', { id: String(id) });
export const notifyClear = (): void => push('notify:clear', {});
