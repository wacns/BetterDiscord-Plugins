# BulkVoiceManager

A [BetterDiscord](https://betterdiscord.app) plugin for moderators: select several people in voice and **move, mute, deafen or disconnect them all at once**.

Needs the [WacnsLib](https://github.com/wacns/WacnsLib) library plugin, a small shared library for wacns's plugins. If it's missing or turned off, BulkVoiceManager shows a notice with a link to get it (or a button to turn it on) and stays off until it's there. Nothing is downloaded automatically.

![BulkVoiceManager: three people selected in a voice channel, the right-click menu with group actions, and the selection bar](assets/screenshot.png)

<sub>Mockup with made-up names. Source: [`assets/mockup.html`](assets/mockup.html).</sub>

## Features

- **Select people in voice**
  - `Ctrl`/`Shift` + click a person to add or remove them
  - `Ctrl`/`Shift` + click a voice channel's name to select everyone in it
  - `Ctrl`/`Shift` + drag to draw a selection box (right-drag removes)
- **Move a group**
  - Drag any selected person into another voice channel and the rest follow
  - Right-click a channel → **Move N selected here**
  - Right-click a channel → **Selected** / **Everyone here** → **Move to** → pick a channel
- **Mute, unmute, deafen, undeafen, disconnect**: for your selection or for everyone in a channel, from the right-click menu or the selection bar
- **Selection bar** above your user panel: who is selected, one-click Mute / Deafen / Disconnect, progress while an action runs, and a button to stop it
- Only shows actions you have permission for (Move / Mute / Deafen Members), and skips people they wouldn't change
- Handles people one at a time with a short gap, and waits out Discord's rate limits automatically

## Usage

| What you want | How |
|---|---|
| Select someone | `Ctrl`/`Shift` + click them in the voice list |
| Select a whole channel | `Ctrl`/`Shift` + click the channel name |
| Box-select | `Ctrl`/`Shift` + drag over people |
| Move everyone selected | Drag one of them to a voice channel |
| Move a whole channel elsewhere | Right-click it → **Everyone here** → **Move to** |
| Mute / deafen / disconnect a group | Right-click a channel → **Selected** or **Everyone here** |
| Clear the selection | `Esc`, or the ✕ on the selection bar |

"Everyone here" never includes you.

## Settings

| Setting | Default |
|---|---|
| Select key (Ctrl or Shift / Ctrl / Shift / Alt) | Ctrl or Shift |
| Click a channel to select everyone in it | On |
| Esc clears the selection | On |
| Drag one to move everyone | On |
| Keep the selection after moving | On |
| Delay between people (100-1000 ms) | 250 ms |
| Ask before moving a large group | Never |
| Ask before disconnecting | On |
| Highlight color | Discord blurple |
| Show the selection bar | On |
| Show a message when an action finishes | On |

## Installation

1. Download both files:
   - [`0WacnsLib.plugin.js`](https://raw.githubusercontent.com/wacns/WacnsLib/main/0WacnsLib.plugin.js), the shared library
   - [`BulkVoiceManager.plugin.js`](https://raw.githubusercontent.com/wacns/BulkVoiceManager/main/BulkVoiceManager.plugin.js)
2. Put them in your BetterDiscord plugins folder (Settings → Plugins → **Open Plugins Folder**).
3. Enable both **WacnsLib** and **BulkVoiceManager** in Settings → Plugins.

## Building from source

The plugin is written as small modules in [`src/`](src) and bundled into the single `BulkVoiceManager.plugin.js` that BetterDiscord loads. The bundled file is committed, so you only need this if you want to change the code.

Requirements: [Node.js](https://nodejs.org) 20.11 or newer.

```sh
git clone https://github.com/wacns/BulkVoiceManager.git
cd BulkVoiceManager
npm install
```

| Command | What it does |
|---|---|
| `npm run build` | Builds `BulkVoiceManager.plugin.js` in the repo folder |
| `npm run install-plugin` | Builds, then copies the plugin into your BetterDiscord plugins folder |
| `npm run dev` | Rebuilds and re-installs on every change in `src/`. BetterDiscord reloads the plugin automatically |
| `npm test` | Runs the tests in `test/` against the built plugin. Run `npm run build` first |

The plugins folder is detected for Windows, macOS and Linux. To use a different one, set `BD_PLUGINS_DIR` before running the command.

The output is not minified, so the built file stays readable as BetterDiscord's guidelines require. The version number comes from `package.json`, and so does the WacnsLib version range (`betterdiscord.wacnsLib`), which goes into the header as `@wacnsLib`.

`src/vendor/LibGate.js` (the code that connects to WacnsLib and shows the notice when it's missing) and `scripts/build.mjs` are copied from the [WacnsLib](https://github.com/wacns/WacnsLib) repo with `npm run sync` there. Change them in WacnsLib, not here.

The tests load the built `BulkVoiceManager.plugin.js` together with the built `0WacnsLib.plugin.js` from a WacnsLib checkout next to this one (`../WacnsLib`) in a fake BetterDiscord page. They use jsdom from that checkout, so run `npm install` and `npm run build` there first.

### Project layout

```
src/
  index.js          Plugin class: lifecycle (through WacnsLib), selecting, right-click menu, running actions
  SelectionBar.js   The floating selection bar
  settingsPanel.js  Settings layout, shown with WacnsLib's settings panel
  constants.js      Permissions, actions, default settings, selectors
  changelog.js      Release notes shown after an update
  styles.css        All styles
  vendor/LibGate.js Connects to WacnsLib (synced from WacnsLib, don't edit here)
scripts/build.mjs   esbuild bundler that writes the plugin header from package.json (synced from WacnsLib)
test/               Tests: the built plugin and WacnsLib in a fake BetterDiscord (npm test)
assets/             README screenshot and its HTML source
```

### Releasing a new version

1. Bump `version` in `package.json`.
2. Add the release notes at the top of `src/changelog.js`.
3. Run `npm run build` and commit both the source and `BulkVoiceManager.plugin.js`.

## Notes

- Actions run through Discord's own client functions, the same ones the built-in Server Mute / Disconnect / drag-to-move use. You need the matching server permissions.
- Every action is started by you; nothing runs automatically.

## Credits

Inspired by [MultiSelect](https://github.com/Torca2001/MultiSelect) by Torca. BulkVoiceManager is a from-scratch rewrite.

## License

[MIT](LICENSE) © wacns
