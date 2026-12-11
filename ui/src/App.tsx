import type { ConfirmOptions, InputOptions, ListMenus, MenuTree } from '@openv/contracts';
import { useEffect, useState } from 'react';
import type { UiPushes } from '../../src/shared/protocol.ts';
import { Characters } from './characters/Characters.tsx';
import { Confirm } from './confirm/Confirm.tsx';
import { Hud } from './hud/Hud.tsx';
import { InputDialog } from './input/InputDialog.tsx';
import { ListMenu } from './list/ListMenu.tsx';
import { Menu } from './menu/Menu.tsx';
import { hasModuleView, ModuleHost } from './ModuleHost.tsx';
import { Notifications } from './notify/Notifications.tsx';
import { Progress } from './progress/Progress.tsx';
import { onPush, request } from './nui.ts';

type OpenView = UiPushes['views:open'];

export function App() {
  const [views, setViews] = useState<OpenView[]>([]);

  useEffect(() => {
    const offs = [
      onPush('views:open', (view) => setViews((list) => [...list, view])),
      onPush('views:close', ({ key }) => setViews((list) => list.filter((v) => v.key !== key))),
      onPush('ui:reset', () => setViews([])),
    ];
    void request('ui:ready', { userAgent: navigator.userAgent });
    return () => {
      for (const off of offs) off();
    };
  }, []);

  // The client decides what Escape closes (the top closable view), so the page only reports it.
  const keyboard = views.some((v) => v.keyboard);
  useEffect(() => {
    if (!keyboard) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') void request('views:escape', {});
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [keyboard]);

  return (
    <>
      {/* Full screen: under notifications and everything else. */}
      {views.some((v) => v.viewId === 'ui:characters') && <Characters />}
      <Hud />
      <Notifications />
      <Progress />
      {views.map((view) => {
        const reply = (value: unknown) => void request('views:answer', { key: view.key, value });
        switch (view.viewId) {
          case 'ui:confirm':
            return (
              <Confirm
                key={view.key}
                options={view.props as ConfirmOptions}
                answer={(accepted) => reply({ accepted })}
              />
            );
          case 'ui:input':
            return (
              <InputDialog
                key={view.key}
                options={view.props as InputOptions}
                answer={(values) => reply({ values })}
                cancel={() => void request('views:close', { key: view.key })}
              />
            );
          case 'ui:list':
            return (
              <ListMenu key={view.key} menus={view.props as ListMenus} choose={(value) => reply({ value })} />
            );
          case 'ui:menu':
            return (
              <Menu key={view.key} viewKey={view.key} tree={view.props as MenuTree & { lookKey?: string }} />
            );
          default:
            return hasModuleView(view.viewId) ? (
              <ModuleHost key={view.key} viewKey={view.key} viewId={view.viewId} props={view.props} />
            ) : null;
        }
      })}
    </>
  );
}
