// What Vite replaces at build time (only DEV is used: it strips the dev preview from builds).
interface ImportMetaEnv {
  readonly DEV: boolean;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
declare module '*.css';

/** The build-time view registry (tooling `moduleViews`): every `views: true` resource's `ui/views.tsx`. */
declare module 'virtual:openv-views' {
  import type { ModuleView } from './kit/index.ts';
  export const views: Record<string, ModuleView<never>>;
}
