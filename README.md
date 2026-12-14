# BetterDiscord Plugins

[BetterDiscord](https://betterdiscord.app) plugins by wacns, and **WacnsLib**, the small library they share.

| Plugin | What it does | Download |
|---|---|---|
| [WhoCanAccess](Plugins/WhoCanAccess) | Right-click a channel to see who can view it, or use any permission there, and exactly why | [`WhoCanAccess.plugin.js`](https://raw.githubusercontent.com/wacns/BetterDiscord-Plugins/main/Plugins/WhoCanAccess/WhoCanAccess.plugin.js) |
| [UsableEmojisOnly](Plugins/UsableEmojisOnly) | Hides the emojis and stickers you can't use from the pickers | [`UsableEmojisOnly.plugin.js`](https://raw.githubusercontent.com/wacns/BetterDiscord-Plugins/main/Plugins/UsableEmojisOnly/UsableEmojisOnly.plugin.js) |
| [BulkVoiceManager](Plugins/BulkVoiceManager) | Select several people in voice and move, mute, deafen or disconnect them all at once | [`BulkVoiceManager.plugin.js`](https://raw.githubusercontent.com/wacns/BetterDiscord-Plugins/main/Plugins/BulkVoiceManager/BulkVoiceManager.plugin.js) |
| [WacnsLib](Library) | The shared library. Needed by every plugin here | [`0WacnsLib.plugin.js`](https://raw.githubusercontent.com/wacns/BetterDiscord-Plugins/main/Library/0WacnsLib.plugin.js) |

## Installation

1. Download **`0WacnsLib.plugin.js`** and the plugins you want from the table above.
2. Put them in your BetterDiscord plugins folder (Settings → Plugins → **Open Plugins Folder**).
3. Enable **WacnsLib** and your plugins in Settings → Plugins.

If WacnsLib is missing, turned off or too old, the plugins show a notice saying so, with a link here. They never download anything by themselves.

## Repository layout

```
Library/                WacnsLib: src/, gate/LibGate.js (bundled into each plugin), tests, 0WacnsLib.plugin.js
Plugins/<Name>/         One folder per plugin: src/, test/, assets/, README, the built <Name>.plugin.js
scripts/build.mjs       Builds everything (esbuild), writing each plugin's meta header from its package.json
package.json            Commands and the development tools shared by all projects
```

Each project's `package.json` holds its version and BetterDiscord meta (name, description, `wacnsLib` range). The built `.plugin.js` files are committed, so users can download them straight from here.

## Building from source

Requirements: [Node.js](https://nodejs.org) 22 or newer.

```sh
git clone https://github.com/wacns/BetterDiscord-Plugins.git
cd BetterDiscord-Plugins
npm install
```

| Command | What it does |
|---|---|
| `npm run build` | Builds the library and every plugin. Add names to build only some: `npm run build -- WhoCanAccess` |
| `npm run install-plugins` | Builds, then copies them into your BetterDiscord plugins folder (Windows, macOS and Linux; set `BD_PLUGINS_DIR` to use another) |
| `npm run dev` | Rebuilds and re-installs on every change |
| `npm test` | Builds, then runs every test (Node's built-in runner). The plugin tests run the built plugin together with the built library in a simulated BetterDiscord |

The output is never minified, as BetterDiscord's guidelines require.

### Adding a plugin

1. Create `Plugins/<Name>/` with `src/index.js` (or `index.jsx`) and a `package.json` like the existing ones (`version` and a `betterdiscord` block with `name`, `author`, `authorId`, `description` and `wacnsLib`).
2. In the plugin class, connect through the gate: `import { LibGate } from "wacnslib/gate"` (see [Library/README.md](Library/README.md#for-plugin-authors)).
3. Add tests in `Plugins/<Name>/test/` (`*.test.mjs`).

### Releasing a version

1. Bump `version` in the project's `package.json` and add release notes at the top of its `src/changelog.js`.
2. Run `npm test` and commit the source together with the rebuilt `.plugin.js`.
3. Changing WacnsLib: a new minor version only adds things, a patch only fixes them; anything removed waits for a new major version. Raise a plugin's `wacnsLib` range only when it needs something new.

## License

[MIT](LICENSE) © wacns
