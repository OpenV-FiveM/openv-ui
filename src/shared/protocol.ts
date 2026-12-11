import type {
  ConfirmOptions,
  InputOptions,
  ListMenus,
  NotifyIcon,
  NotifyType,
  ProgressResult,
} from '@openv/contracts';
import type { PromptPart } from '../domain/prompt.ts';

/**
 * The game client and the page talk over two channels (pattern: Framework-V `fv-ui/src/shared/protocol.ts`):
 * - pushes, client → page: `SendNUIMessage({ type, payload })`, queued until the page says it is ready;
 * - requests, page → client: a POST to `https://openv-ui/request` with `{ name, payload }`; every request answers.
 * Both sides import these maps. The page is never a trust boundary.
 */
type Empty = Record<string, never>;

export interface ShownNotification {
  key: string;
  type: NotifyType;
  message: string;
  title?: string;
  icon?: NotifyIcon;
  /** Milliseconds on screen, or null while persistent. */
  duration: number | null;
  id?: string;
}

/** Props per view id, for views openv-ui renders itself. */
export interface ViewProps {
  'ui:confirm': ConfirmOptions;
  'ui:input': InputOptions;
  'ui:list': ListMenus;
}
export type ViewId = keyof ViewProps;

export interface UiPushes {
  'notify:add': ShownNotification;
  'notify:remove': { id: string };
  'notify:clear': Empty;
  'views:open': { key: number; viewId: ViewId; props: ViewProps[ViewId]; keyboard: boolean };
  'views:close': { key: number };
  'progress:start': { key: number; label: string; duration: number };
  'progress:end': { key: number; result: ProgressResult };
  'action:show': { parts: PromptPart[] };
  'action:hide': Empty;
  'info:show': { title: string; description?: string };
  'info:close': Empty;
  'ui:reset': Empty;
}

export interface UiRequests {
  /** The page loaded and listens; it reports its browser so the Chromium version can be recorded. */
  'ui:ready': { input: { userAgent: string }; output: null };
  /** A view answered (confirm: `{ accepted }`, input: `{ values }`, list: `{ value }`); the view closes. */
  'views:answer': { input: { key: number; value: unknown }; output: null };
  /** The view closed without an answer (a Cancel button). */
  'views:close': { input: { key: number }; output: null };
  /** Escape was pressed in the page; the client closes the top closable view. */
  'views:escape': { input: Empty; output: null };
}

export type UiPushName = keyof UiPushes;
export type UiRequestName = keyof UiRequests;

export interface UiPushMessage<K extends UiPushName = UiPushName> {
  type: K;
  payload: UiPushes[K];
}

export interface UiRequestMessage<K extends UiRequestName = UiRequestName> {
  name: K;
  payload: UiRequests[K]['input'];
}
