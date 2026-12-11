import { actionPromptSchema, infoOverlaySchema } from '@openv/contracts';
import { Keybinds } from '@openv/sdk-client';
import { parsePrompt } from '../../domain/prompt.ts';
import { push } from '../nui/bridge.ts';

// Sandbox's action prompt (sandbox-hud `client/action.lua`) and info overlay (`client/infooverlay.lua`).
let prompt: { id: string; opener: string } | null = null;
let overlayOpener: string | null = null;

export function actionShow(id: unknown, message: unknown, opener: string): boolean {
  const parsed = actionPromptSchema.safeParse({ id, message });
  if (!parsed.success) {
    console.warn(
      `[openv-ui] ${opener}: action prompt refused: ${parsed.error.issues[0]?.message ?? 'invalid'}`,
    );
    return false;
  }
  prompt = { id: parsed.data.id, opener };
  push('action:show', { parts: parsePrompt(parsed.data.message, (bind) => Keybinds.keyOf(bind)) });
  return true;
}

export function actionHide(id: string): void {
  if (prompt?.id !== String(id)) return;
  prompt = null;
  push('action:hide', {});
}

export function actionHideAll(): void {
  prompt = null;
  push('action:hide', {});
}

export function infoShow(title: unknown, description: unknown, opener: string): boolean {
  const parsed = infoOverlaySchema.safeParse({ title, description: description ?? undefined });
  if (!parsed.success) {
    console.warn(
      `[openv-ui] ${opener}: info overlay refused: ${parsed.error.issues[0]?.message ?? 'invalid'}`,
    );
    return false;
  }
  overlayOpener = opener;
  push('info:show', parsed.data);
  return true;
}

export function infoClose(): void {
  overlayOpener = null;
  push('info:close', {});
}

export const infoIsOpen = (): boolean => overlayOpener !== null;

/** What a stopping resource showed goes with it; `null` (logout, reset) clears both. */
export function hudReleaseFor(opener: string | null): void {
  if (prompt && (opener === null || prompt.opener === opener)) actionHideAll();
  if (overlayOpener !== null && (opener === null || overlayOpener === opener)) infoClose();
}
