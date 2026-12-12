// Sandbox's compass maths (sandbox-hud `client/hud.lua`: `GetDirection`, `UpdateLocation`, the waypoint thread).

export const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
export type CompassPoint = (typeof COMPASS_POINTS)[number];

/** Degrees the camera faces, clockwise from north (0–360), from the gameplay camera's z rotation. */
export function compassHeading(camRotZ: number): number {
  return (360 - (((camRotZ % 360) + 360) % 360)) % 360;
}

/** The eight-point direction, each 45° wide and centred on its point. */
export function compassPoint(heading: number): CompassPoint {
  const h = ((heading % 360) + 360) % 360;
  return COMPASS_POINTS[Math.floor((h + 22.5) / 45) % 8]!;
}

/**
 * Where the waypoint sits on the compass: degrees right of straight ahead (negative is left), -180 to 180.
 * `targetHeading` is the game heading of the vector to it (`GetHeadingFromVector_2d`), `camRotZ` the camera's.
 */
export function waypointOffset(targetHeading: number, camRotZ: number): number {
  let diff = (targetHeading - camRotZ) % 360;
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  return diff === 0 ? 0 : -diff;
}

/** Sandbox shows the distance to the waypoint in miles, one decimal. */
export const miles = (metres: number): string => (metres * 0.000621371).toFixed(1);

/** `A x B`, or `A` without a cross street (Sandbox). */
export const streetLabel = (street: string, cross: string): string =>
  cross ? `${street} x ${cross}` : street;
