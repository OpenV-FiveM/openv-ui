const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
export const MONTH_NAMES = MONTHS;

/** `1994-03-14` → `14 Mar 1994`. */
export function formatDob(dob: string): string {
  const [y, m, d] = dob.split('-').map(Number);
  return y && m && d && MONTHS[m - 1] ? `${String(d).padStart(2, '0')} ${MONTHS[m - 1]} ${y}` : dob;
}

/** A real calendar date as `YYYY-MM-DD`, or null. */
export function composeDob(day: number, month: number, year: number): string | null {
  if (![day, month, year].every(Number.isInteger) || year < 1000 || year > 9999) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day)
    return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** "Last played 2 days ago", "Never played". */
export function lastPlayed(at: number | null, now: number): string {
  if (at === null) return 'Never played';
  const minutes = Math.max(0, Math.floor((now - at) / 60_000));
  const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'} ago`;
  if (minutes < 1) return 'Last played just now';
  if (minutes < 60) return `Last played ${unit(minutes, 'minute')}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Last played ${unit(hours, 'hour')}`;
  return `Last played ${unit(Math.floor(hours / 24), 'day')}`;
}

/** `m:ss`, for the AFK countdown. */
export const clock = (seconds: number): string =>
  `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.max(0, seconds) % 60).padStart(2, '0')}`;

const MESSAGES: Record<string, string> = {
  no_session: 'Still connecting to the server…',
  invalid_dob: "That date of birth isn't allowed on this server",
  limit_reached: 'You have no free character slots',
  not_found: 'That character no longer exists',
  in_use: 'That character is already in use',
  unavailable: "The server couldn't do that right now. Try again",
  already_playing: 'You are already playing a character',
  not_selected: 'Choose a character first',
  unknown_spawn: "That spawn point isn't available any more",
  rate_limited: 'Slow down a little and try again',
  timeout: "The server didn't answer. Try again",
  no_client: 'Not connected to the game',
  invalid_input: 'Check the details: names are 2–20 letters (hyphens and apostrophes inside)',
};

/** What a failure reason means to the player. */
export const failureMessage = (reason: string): string =>
  MESSAGES[reason] ?? `Something went wrong (${reason})`;

/** Sandbox's bus stop: whole minutes to get from `from` to a spawn point at `speed` metres per second (at least 1). */
export function travelMinutes(
  from: { x: number; y: number; z: number },
  to: { x: number; y: number; z: number },
  speed: number,
): number {
  const metres = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  return Math.max(1, Math.ceil(metres / Math.max(speed, 0.1) / 60));
}
