import type { FocusState } from '../../domain/focus.ts';

/** The one place that calls the focus natives (docs/03 §A.3). */
export function applyFocus({ cursor, keepGameInput }: FocusState): void {
  SetNuiFocus(cursor, cursor);
  SetNuiFocusKeepInput(keepGameInput);
}

export const releaseFocus = (): void => applyFocus({ cursor: false, keyboard: false, keepGameInput: false });
