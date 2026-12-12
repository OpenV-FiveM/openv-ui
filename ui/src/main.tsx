import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/barlow-condensed/600-italic.css';
import '@fontsource/barlow-condensed/700-italic.css';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './kit/kit.css';
import { inGame, screenPage } from './nui.ts';
import { SpawnScreen } from './screen/SpawnScreen.tsx';
import { watchScale } from './scale.ts';
import './tokens.css';

watchScale();
// The same page drawn onto a world object (a DUI) shows only that screen.
createRoot(document.getElementById('root')!).render(screenPage === 'spawn' ? <SpawnScreen /> : <App />);

// The dev preview (pnpm ui:dev) only: a mock client and the owner's local backdrops. Removed from builds.
if (import.meta.env.DEV && !inGame && screenPage === null)
  void import('./dev/preview.tsx').then(({ mountPreview }) => mountPreview());
