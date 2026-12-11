import { describe, expect, it } from 'vitest';
import { parsePrompt } from './prompt.ts';

const keys: Record<string, string> = { primary_action: 'E' };
const keyOf = (id: string) => keys[id] ?? null;

describe('parsePrompt', () => {
  it('turns keybind and key tokens into key caps', () => {
    expect(parsePrompt('{keybind}primary_action{/keybind} Use car wash', keyOf)).toEqual([
      { key: 'E' },
      { text: ' Use car wash' },
    ]);
    expect(parsePrompt('Hold {key}ALT{/key} to look', keyOf)).toEqual([
      { text: 'Hold ' },
      { key: 'ALT' },
      { text: ' to look' },
    ]);
  });

  it('shows Unknown for a bind without a key and keeps plain text as it is', () => {
    expect(parsePrompt('{keybind}nope{/keybind}', keyOf)).toEqual([{ key: 'Unknown' }]);
    expect(parsePrompt('<b>no html</b>', keyOf)).toEqual([{ text: '<b>no html</b>' }]);
  });
});
