import type { UiFocus, UiLayer, ViewDefinition } from '@openv/contracts';

/** One open view: its definition, the resource that opened it and when (docs/03 §A.2–A.3). */
export interface OpenView {
  key: number;
  def: Pick<ViewDefinition, 'id' | 'focus' | 'keepGameInput' | 'layer' | 'closable'>;
  /** The resource that asked for it; its views close when it stops. */
  opener: string;
  /** Still shown, but not taking focus (a menu's look-around). */
  suspended?: boolean;
}

export interface FocusState {
  cursor: boolean;
  keyboard: boolean;
  keepGameInput: boolean;
}

const LAYER_ORDER: Record<UiLayer, number> = { hud: 0, panel: 1, modal: 2, system: 3 };
const focusing = (focus: UiFocus) => focus !== 'none';

/** Bottom to top: by layer, then by open order. */
export function ordered(views: readonly OpenView[]): OpenView[] {
  return [...views].sort((a, b) => LAYER_ORDER[a.def.layer] - LAYER_ORDER[b.def.layer] || a.key - b.key);
}

/** Game input is kept only if every focusing view asks for it, so one modal never leaks input. */
export function focusOf(views: readonly OpenView[]): FocusState {
  const focused = views.filter((v) => focusing(v.def.focus) && !v.suspended);
  const cursor = focused.length > 0;
  return {
    cursor,
    keyboard: focused.some((v) => v.def.focus === 'cursor+keyboard'),
    keepGameInput: cursor && focused.every((v) => v.def.keepGameInput),
  };
}

/** What Escape closes: the top-most closable view, or null. */
export function escapeTarget(views: readonly OpenView[]): OpenView | null {
  const top = ordered(views).filter((v) => v.def.closable);
  return top[top.length - 1] ?? null;
}

/** On logout every view except `system` ones closes. */
export const closedOnLogout = (views: readonly OpenView[]): OpenView[] =>
  views.filter((v) => v.def.layer !== 'system');

export const openedBy = (views: readonly OpenView[], resource: string): OpenView[] =>
  views.filter((v) => v.opener === resource);
