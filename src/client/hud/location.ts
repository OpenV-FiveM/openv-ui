import { Characters } from '@openv/sdk-client';
import { compassHeading, compassPoint, miles, waypointOffset } from '../../domain/compass.ts';
import { minimapAnchor, minimapCorner, type MinimapAnchor } from '../../domain/minimap.ts';
import { push } from '../nui/bridge.ts';
import { hudIsShown } from './status.ts';

// Sandbox's location, compass and minimap (sandbox-hud `client/hud.lua`, as in AutLaaw/sandbox-fivem): location
// every 200 ms, the waypoint every 100 ms (Sandbox: 50), the game's minimap layout with Sandbox's streamed minimap,
// the radar only in a vehicle, and the HUD placed from the minimap's box on screen.
const WAYPOINT_SPRITE = 8;
const RADAR_ZOOM = 1200;
const ALIGN_LEFT = 76; // 'L'
const ALIGN_BOTTOM = 66; // 'B'

let placed = false;
let radar: boolean | null = null;
let compass: boolean | null = null;
let anchor = '';
let location = '';
let waypoint = '';

async function placeMinimap(): Promise<void> {
  placed = true;
  SetBlipAlpha(GetNorthRadarBlip(), 0);
  SetMinimapComponentPosition('minimap', 'L', 'B', -0.0045, -0.0245, 0.15, 0.18888);
  SetMinimapComponentPosition('minimap_mask', 'L', 'B', 0.02, 0.022, 0.111, 0.159);
  SetMinimapComponentPosition('minimap_blur', 'L', 'B', -0.03, 0.002, 0.266, 0.237);
  // Sandbox's trick: opening and closing the big map makes the game apply the new layout.
  SetRadarBigmapEnabled(true, false);
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  SetRadarBigmapEnabled(false, false);
  SetRadarZoom(RADAR_ZOOM);
}

function readAnchor(): MinimapAnchor {
  const big = IsBigmapActive();
  const [x, y] = minimapCorner(big);
  SetScriptGfxAlign(ALIGN_LEFT, ALIGN_BOTTOM);
  const [rawX, rawY] = GetScriptGfxPosition(x, y);
  ResetScriptGfxAlign();
  return minimapAnchor(rawX, rawY, GetAspectRatio(false), big);
}

/** Set every tick while in play, since other resources (the select scene) switch the radar too. */
function updateRadar(): void {
  const inVehicle = IsPedInAnyVehicle(PlayerPedId(), false);
  const shown = hudIsShown();
  // Sandbox: on foot the radar shows only with a phone open or a GPS item (both later: docs/sandbox-parity.md).
  const nextRadar = shown && inVehicle;
  const nextCompass = shown && inVehicle;
  DisplayRadar(nextRadar);
  const box = readAnchor();
  const key = JSON.stringify(box);
  if (nextRadar === radar && nextCompass === compass && key === anchor) return;
  radar = nextRadar;
  compass = nextCompass;
  anchor = key;
  push('hud:minimap', { radar: nextRadar, compass: nextCompass, anchor: box });
}

function updateLocation(): void {
  const [x = 0, y = 0, z = 0] = GetEntityCoords(PlayerPedId(), true);
  const [, , rotZ = 0] = GetGameplayCamRot(0);
  const heading = Math.round(compassHeading(rotZ));
  const [streetHash, crossHash] = GetStreetNameAtCoord(x, y, z);
  const next = {
    heading,
    direction: compassPoint(heading),
    street: GetStreetNameFromHashKey(streetHash),
    cross: crossHash ? GetStreetNameFromHashKey(crossHash) : '',
    area: GetLabelText(GetNameOfZone(x, y, z)),
    time: `${String(GetClockHours()).padStart(2, '0')}:${String(GetClockMinutes()).padStart(2, '0')}`,
  };
  const key = JSON.stringify(next);
  if (key === location) return;
  location = key;
  push('hud:location', next);
}

function updateWaypoint(): void {
  const blip = GetFirstBlipInfoId(WAYPOINT_SPRITE);
  let next: { offset: number; miles: string } | null = null;
  if (blip !== 0) {
    const [bx = 0, by = 0] = GetBlipCoords(blip);
    const [px = 0, py = 0] = GetEntityCoords(PlayerPedId(), true);
    const [, , rotZ = 0] = GetGameplayCamRot(0);
    next = {
      offset: Math.round(waypointOffset(GetHeadingFromVector_2d(bx - px, by - py), rotZ)),
      miles: miles(Math.hypot(bx - px, by - py)),
    };
  }
  const key = JSON.stringify(next);
  if (key === waypoint) return;
  waypoint = key;
  push('hud:waypoint', next);
}

/** After a UI reset the page starts empty. */
export function locationResend(): void {
  location = '';
  waypoint = '';
  radar = null;
  compass = null;
  anchor = '';
}

setInterval(() => {
  const inPlay = Characters.local() !== null;
  if (inPlay && !placed) void placeMinimap();
  if (!inPlay) placed = false;
  else updateRadar();
  if (hudIsShown()) updateLocation();
}, 200);

setInterval(() => {
  if (hudIsShown()) updateWaypoint();
}, 100);

on('onResourceStop', (resource: string) => {
  if (resource !== GetCurrentResourceName()) return;
  DisplayRadar(true);
});
