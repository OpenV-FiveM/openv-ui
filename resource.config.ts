import { defineResource } from '@openv/tooling';

export default defineResource({
  description: 'The only NUI host: page, focus stack, notifications and dialogs for every resource',
  version: '0.1.0',
  dependencies: ['openv-core'],
  server: false,
  ui: true,
  // Fonts (OFL-1.1) and icons (ISC) ship with their licences.
  files: ['licenses/*.txt'],
});
