# openv-ui

The only NUI host of [OpenV](https://github.com/OpenV-FiveM/openv): one page, the focus stack, notifications and
dialogs for every resource. Other resources never touch NUI; they call `Ui` in `@openv/sdk-client` (or
`@openv/sdk-server` for one player), and the page is never a trust boundary.

Built so far: the page bridge, views and the focus stack (game input kept only if every open view agrees, Escape
closes the top view, everything a resource opened closes when it stops), notifications, confirm, input, list and
settings menus, progress bars (server-checked when the server starts them), action prompts, the character screen
and bus stop spawn screen, and the status HUD (health, armour, statuses and buffs other resources add, through
`Hud` in the client SDK), with the location panel, compass and minimap.

`pnpm ui:dev` (in the hub's `framework/`) previews the page in a browser with a mock client.
Reference: [UI](https://openv-fivem.github.io/openv/reference/ui/).

Fonts: Barlow Condensed and Inter (SIL OFL 1.1). Icons: Lucide (ISC). Licences in `licenses/`.

MIT licensed, except the streamed minimap files in `stream/` (licence unknown, see
`licenses/NOTICE-minimap.txt`).
