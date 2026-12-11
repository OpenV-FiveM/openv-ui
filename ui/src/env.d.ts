// What Vite replaces at build time (only DEV is used: it strips the dev preview from builds).
interface ImportMetaEnv {
  readonly DEV: boolean;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
declare module '*.css';
