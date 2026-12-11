import type { FocusState } from '../../domain/focus.ts';

let wanted: FocusState = { cursor: false, keyboard: false, keepGameInput: false };
let watchdog: ReturnType<typeof setInterval> | null = null;

function set({ cursor, keepGameInput }: FocusState): void {
  SetNuiFocus(cursor, cursor);
  SetNuiFocusKeepInput(keepGameInput);
}

/**
 * The one place that calls the focus natives (docs/03 §A.3). While a view wants the cursor, focus taken away from
 * outside (the loading screen shutting down as the player joins) is taken back.
 */
export function applyFocus(state: FocusState): void {
  wanted = state;
  set(state);
  if (state.cursor && watchdog === null)
    watchdog = setInterval(() => {
      if (wanted.cursor && !IsNuiFocused()) set(wanted);
    }, 250);
  else if (!state.cursor && watchdog !== null) {
    clearInterval(watchdog);
    watchdog = null;
  }
}

export const releaseFocus = (): void => applyFocus({ cursor: false, keyboard: false, keepGameInput: false });
