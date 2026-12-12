import type {
  ConfirmOptions,
  InputOptions,
  CharacterSummary,
  Gender,
  ListMenus,
  SpawnPoint,
  MenuItem,
  MenuTree,
  NotifyIcon,
  NotifyType,
  ProgressResult,
} from '@openv/contracts';
import type { PromptPart } from '../domain/prompt.ts';
import type { HudBuffData, HudBuffDefData, HudStatusData, HudVitals } from '../domain/hud.ts';
import type { MinimapAnchor } from '../domain/minimap.ts';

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
  /** `lookKey`: the player's key for the look-around bind. */
  'ui:menu': MenuTree & { lookKey?: string };
  'ui:characters': Empty;
}
export type ViewId = keyof ViewProps;

export interface UiPushes {
  'notify:add': ShownNotification;
  'notify:remove': { id: string };
  'notify:clear': Empty;
  /** openv-ui's own views (`ViewId`) and module views (any declared id). */
  'views:open': { key: number; viewId: string; props: unknown; keyboard: boolean };
  /** A module's `view.push(type, payload)` to its open view. */
  'view:message': { key: number; type: string; payload: unknown };
  'views:close': { key: number };
  'progress:start': { key: number; label: string; duration: number };
  'progress:end': { key: number; result: ProgressResult };
  'action:show': { parts: PromptPart[] };
  'action:hide': Empty;
  'info:show': { title: string; description?: string };
  'info:close': Empty;
  'views:suspend': { key: number; suspended: boolean };
  'menu:update': { key: number; menu: string; item: MenuItem };
  'menu:remove': { key: number; menu: string; item: string };
  /** Seconds until the AFK kick on character selection. */
  'characters:afk': { seconds: number };
  'characters:intro': { active: boolean };
  'characters:screen': { open: boolean };
  'characters:reset': Record<string, never>;
  'screen:spawn': { name: string; spawns: { id: string; label: string; minutes: number }[] };
  'ui:reset': Empty;
  /** The status HUD is on screen (a character in play, not hidden with F11, no pause menu). */
  'hud:visible': { visible: boolean };
  'hud:vitals': HudVitals;
  /** Every status and running buff; `leftMs` counts down from when the page receives it. */
  'hud:state': {
    statuses: HudStatusData[];
    defs: Record<string, HudBuffDefData>;
    buffs: (Omit<HudBuffData, 'endsAt'> & { leftMs?: number })[];
  };
  /** The radar shows (the dock moves right of it); the compass tape shows (in a vehicle). */
  'hud:minimap': { radar: boolean; compass: boolean; anchor: MinimapAnchor };
  /** Heading in degrees clockwise from north, its point, streets, the zone's name and the game clock. */
  'hud:location': {
    heading: number;
    direction: string;
    street: string;
    cross: string;
    area: string;
    time: string;
  };
  /** Degrees right of straight ahead and miles to the waypoint, or null without one. */
  'hud:waypoint': { offset: number; miles: string } | null;
}

/** A character call's result: a character failure or an RPC failure (`timeout`, …) as `reason`. */
export type Outcome<T> = { ok: true; value: T } | { ok: false; reason: string };

export interface UiRequests {
  /** The page loaded and listens; it reports its browser so the Chromium version can be recorded. */
  'ui:ready': { input: { userAgent: string }; output: null };
  /** A view answered (confirm: `{ accepted }`, input: `{ values }`, list: `{ value }`); the view closes. */
  'views:answer': { input: { key: number; value: unknown }; output: null };
  /** A menu item changed or was pressed; the client checks the value against the item. */
  'menu:select': { input: { key: number; menu: string; item: string; value: unknown }; output: null };
  /** The page entered a submenu (or went back to one). */
  'menu:open': { input: { key: number; menu: string; back: boolean }; output: null };
  /** Shift in a menu that allows looking around. */
  'menu:look': { input: { key: number }; output: null };
  /** Character screen: each calls the character service; the server validates everything. */
  'characters:list': { input: Empty; output: Outcome<{ characters: CharacterSummary[]; max: number }> };
  'characters:create': {
    input: { firstName: string; lastName: string; dob: string; gender: Gender };
    output: Outcome<CharacterSummary>;
  };
  'characters:delete': { input: { id: number }; output: Outcome<null> };
  'characters:select': { input: { id: number }; output: Outcome<SpawnPoint[]> };
  'characters:spawn': { input: { spawnPointId: string }; output: Outcome<null> };
  'characters:deselect': { input: Empty; output: Outcome<null> };
  'characters:focus': { input: { id: number | null }; output: Outcome<null> };
  'characters:skipIntro': { input: Empty; output: Outcome<null> };
  'screen:ready': { input: Empty; output: Outcome<null> };
  /** A module view asks its opening resource (answered by its `onRequest`). */
  'view:request': { input: { key: number; name: string; payload: unknown }; output: unknown };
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
