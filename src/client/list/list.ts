import { listMenusSchema, UI_VIEWS, type ViewDefinition } from '@openv/contracts';
import { checkChoice } from '../../domain/answers.ts';
import { openView } from '../views/views.ts';

const view = UI_VIEWS.list as ViewDefinition & { id: 'ui:list' };

/** Sandbox's `ListMenu:Show`: the chosen item's value, or null when closed. */
export function listMenu(menus: unknown, opener: string): Promise<string | null> {
  const parsed = listMenusSchema.safeParse(menus);
  if (!parsed.success || !parsed.data.main) {
    const why = parsed.success ? 'no main menu' : (parsed.error.issues[0]?.message ?? 'invalid');
    console.warn(`[openv-ui] ${opener}: list menu refused: ${why}`);
    return Promise.resolve(null);
  }
  const checked = parsed.data;
  return new Promise((resolve) => {
    openView(view, opener, checked, (answer) =>
      resolve(answer === undefined ? null : checkChoice(checked, (answer as { value?: unknown }).value)),
    );
  });
}
