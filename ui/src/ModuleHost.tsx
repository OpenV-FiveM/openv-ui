import { useMemo } from 'react';
import { views } from 'virtual:openv-views';
import type { ModuleViewProps } from './kit/index.ts';
import { onPush, request } from './nui.ts';

/** True when a resource's `ui/views.tsx` provides this view id. */
export const hasModuleView = (viewId: string): boolean => viewId in views;

/** A module view (docs/03 §A.2), wired to the resource that opened it. */
export function ModuleHost({ viewKey, viewId, props }: { viewKey: number; viewId: string; props: unknown }) {
  const View = views[viewId];
  const api = useMemo<ModuleViewProps<never>>(
    () => ({
      props: props as never,
      request: async <T,>(name: string, payload?: unknown) =>
        (await request('view:request', { key: viewKey, name, payload: payload ?? null })) as T | null,
      onMessage: (handler) =>
        onPush('view:message', (m) => {
          if (m.key === viewKey) handler(m.type, m.payload);
        }),
      close: () => void request('views:close', { key: viewKey }),
    }),
    [viewKey, props],
  );
  return View ? <View {...api} /> : null;
}
