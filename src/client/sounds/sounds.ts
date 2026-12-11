import { UI_VIEWS } from '@openv/contracts';

// Sandbox's UI sounds (sandbox-hud confirm/list/input, sandbox-menu): the game's frontend set.
const SET = 'HUD_FRONTEND_DEFAULT_SOUNDSET';
const DIALOGS = new Set<string>([UI_VIEWS.confirm.id, UI_VIEWS.input.id, UI_VIEWS.list.id]);

export type UiSound = 'SELECT' | 'BACK' | 'CANCEL';

export function playUi(sound: UiSound): void {
  PlaySoundFrontend(-1, sound, SET, true);
}

/** Confirm, input and list dialogs: SELECT when answered, BACK when closed without an answer. */
export const isDialog = (viewId: string): boolean => DIALOGS.has(viewId);
