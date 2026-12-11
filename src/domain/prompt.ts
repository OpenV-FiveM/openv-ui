/** A piece of an action prompt: plain text or a key cap. */
export type PromptPart = { text: string } | { key: string };

const TOKEN = /\{keybind\}([^{}]{1,64})\{\/keybind\}|\{key\}([^{}]{1,24})\{\/key\}/g;

/**
 * Splits Sandbox's prompt markup into text and key caps. `{keybind}id{/keybind}` asks `keyOf` for the player's key
 * ("Unknown" when the bind has none, like Sandbox); `{key}X{/key}` is shown as written. Never HTML.
 */
export function parsePrompt(message: string, keyOf: (bindId: string) => string | null): PromptPart[] {
  const parts: PromptPart[] = [];
  let last = 0;
  for (const match of message.matchAll(TOKEN)) {
    if (match.index > last) parts.push({ text: message.slice(last, match.index) });
    parts.push({ key: match[1] !== undefined ? (keyOf(match[1]) ?? 'Unknown') : match[2]! });
    last = match.index + match[0].length;
  }
  if (last < message.length) parts.push({ text: message.slice(last) });
  return parts;
}
