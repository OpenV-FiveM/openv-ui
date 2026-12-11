// `@openv/ui-kit`: what module views (compiled into this page, docs/03 §A.2) build with.
import type { ReactNode } from 'react';

export { Button } from './Button.tsx';
export { KeyHints } from './KeyHints.tsx';
export { ICONS, TYPE_ICON } from './icons.tsx';
export { Select } from '../input/Select.tsx';
export { Confirm } from '../confirm/Confirm.tsx';

/** What a module view component receives from openv-ui. */
export interface ModuleViewProps<P = unknown> {
  /** The props the opening resource passed to `Ui.open`. */
  props: P;
  /** Asks the opening resource's client (its `onRequest`); null when it doesn't answer. */
  request: <T = unknown>(name: string, payload?: unknown) => Promise<T | null>;
  /** Messages the opening resource sends with `view.push(type, payload)`; returns the unsubscribe. */
  onMessage: (handler: (type: string, payload: unknown) => void) => () => void;
  /** Closes this view. */
  close: () => void;
}

export type ModuleView<P = unknown> = (props: ModuleViewProps<P>) => ReactNode;
