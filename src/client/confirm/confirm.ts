import { confirmOptionsSchema, type ConfirmOptions } from '@openv/contracts';
import { confirmView, openView } from '../views/views.ts';

/** Sandbox's `Confirm:Show`: true only when the player accepts. */
export function confirm(options: ConfirmOptions, opener: string): Promise<boolean> {
  const parsed = confirmOptionsSchema.safeParse(options);
  if (!parsed.success) {
    console.warn(`[openv-ui] ${opener}: confirm refused: ${parsed.error.issues[0]?.message ?? 'invalid'}`);
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    openView(confirmView, opener, parsed.data, (value) =>
      resolve(Boolean((value as { accepted?: unknown } | undefined)?.accepted === true)),
    );
  });
}
