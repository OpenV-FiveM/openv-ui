import { inputOptionsSchema, UI_VIEWS, type InputValues, type ViewDefinition } from '@openv/contracts';
import { checkInput } from '../../domain/answers.ts';
import { openView } from '../views/views.ts';

const view = UI_VIEWS.input as ViewDefinition & { id: 'ui:input' };

/** Sandbox's `Input:Show`: the checked answers, or null when cancelled. */
export function input(options: unknown, opener: string): Promise<InputValues | null> {
  const parsed = inputOptionsSchema.safeParse(options);
  if (!parsed.success) {
    console.warn(`[openv-ui] ${opener}: input refused: ${parsed.error.issues[0]?.message ?? 'invalid'}`);
    return Promise.resolve(null);
  }
  const { fields } = parsed.data;
  return new Promise((resolve) => {
    openView(view, opener, parsed.data, (answer) => {
      if (answer === undefined) return resolve(null);
      const checked = checkInput(fields, (answer as { values?: unknown }).values);
      if (!checked.ok) console.warn(`[openv-ui] input answer refused (field ${checked.field})`);
      resolve(checked.ok ? checked.values : null);
    });
  });
}
