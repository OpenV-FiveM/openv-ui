// The game minimap's screen box (sandbox-hud `client/hud.lua` `GetMinimapAnchor`), as fractions of the screen.

export interface MinimapAnchor {
  leftX: number;
  rightX: number;
  topY: number;
  bottomY: number;
}

/** `rawX`, `rawY`: the box's top left from `GetScriptGfxPosition` (aligned left, bottom). */
export function minimapAnchor(rawX: number, rawY: number, aspect: number, big: boolean): MinimapAnchor {
  const width = big ? 1 / (2.52 * aspect) : 1 / (4 * aspect);
  const height = big ? 1 / 2.3374 : 1 / 5.674;
  return { leftX: rawX, rightX: rawX + width, topY: rawY, bottomY: rawY + height };
}

/** Where `GetScriptGfxPosition` is asked for the box's top left (Sandbox's numbers, from the component layout). */
export const minimapCorner = (big: boolean): [number, number] =>
  big ? [-0.003975, 0.022 - 0.460416666] : [-0.0045, -0.0245 - 0.188888];
