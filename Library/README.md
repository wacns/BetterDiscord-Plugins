# WacnsLib

The shared library plugin for wacns's [BetterDiscord](https://betterdiscord.app) plugins ([WhoCanAccess](../Plugins/WhoCanAccess), [BulkVoiceManager](../Plugins/BulkVoiceManager) and future ones). It does nothing by itself; keep it installed and enabled while you use them.

## Installation

1. Download [`0WacnsLib.plugin.js`](https://raw.githubusercontent.com/wacns/BetterDiscord-Plugins/main/Library/0WacnsLib.plugin.js).
2. Put it in your BetterDiscord plugins folder (Settings → Plugins → **Open Plugins Folder**).
3. Enable **WacnsLib** in Settings → Plugins.

Its settings page shows its version, which plugins are using it, and anything it couldn't find in your Discord version.

## How it is built

Lessons from older libraries (BDFDB, ZeresPluginLibrary) shaped it:

| Problem with older libraries | WacnsLib |
|---|---|
| A global object (`window.BDFDB_Global`), which BetterDiscord's guidelines now forbid | Nothing global. Plugins reach it through BetterDiscord: `BdApi.Plugins.get("WacnsLib").instance` |
| A library update or a too-old library silently breaks plugins | Every plugin declares the versions it works with (`@wacnsLib ^1.0.0`). On a mismatch it shows a notice naming both versions instead of breaking |
| Library starts by reloading every plugin, losing their state | It calls each waiting plugin's `onLibraryReady` hook instead. No reloads |
| One Discord change breaks everything | Nothing is looked up in Discord at start. Each lookup is lazy, cached, and on failure only switches off the feature that needs it |
| Crashes in a plugin get blamed on the library | Plugin callbacks run in try/catch and are logged under the plugin's own name |
| Downloads code or data from GitHub at runtime, or updates itself | Never. BetterDiscord's own updater is the only way it changes |

## For plugin authors

A plugin bundles [`gate/LibGate.js`](gate/LibGate.js) at build time (it imports it as `wacnslib/gate`), which finds the library, checks the version, waits for it to start and shows a notice when it's missing, turned off or too old:

```js
import { LibGate } from "wacnslib/gate";

export default class MyPlugin {
    constructor(meta) { this.meta = meta; this.gate = new LibGate(this, "^1.0.0"); }
    start() { this.gate.start(); }                       // never throws
    stop() { this.gate.stop(); }
    onLibraryReady(lib) { this.gate.onLibraryReady(lib); } // WacnsLib calls this when it starts

    onReady(lib) {                                       // everything set up here is undone by the library
        this.lib = lib;
        this.settings = lib.Settings.load({ showToasts: true });
        lib.bd.DOM.addStyle(CSS);
        lib.ContextMenu.patchChannel(channel => [{ label: "Hello", action: () => lib.Notify.toast(channel.name) }]);
    }
    onTeardown() { this.lib = null; /* and any other plugin-local state */ }
    getSettingsPanel() { return this.lib ? this.lib.Settings.panel(this.settings, SCHEMA) : this.gate.panel(); }
}
```

The meta header must also carry ` * @wacnsLib ^1.0.0` so the library can find the plugin; the repository's [`scripts/build.mjs`](../scripts/build.mjs) writes both the header and the gate's range from the plugin's `package.json` (`betterdiscord.wacnsLib`).

### What `lib` offers

| Module | For |
|---|---|
| `lib.bd` | BdApi bound to your plugin: `bd.Data`, `bd.DOM`, `bd.Logger`, `bd.Patcher` take no plugin name |
| `lib.disposer` | `add`, `listen`, `storeListener` (optionally throttled), `timeout`, `interval`: all undone on stop |
| `lib.Settings` | `load(defaults)` keeping types, `save`, `panel(settings, schema, { onChange, changelog })` |
| `lib.Changelog` | `showIfUpdated(changelog)` after an update (not on first install), `show(changelog)` |
| `lib.Notify` | `toast` (can follow a setting via `setEnabled`), `error(what, err)` |
| `lib.ContextMenu` | `patch(navId, build, opts)`, `patchChannel(build, opts)`, `handler(items)` for your own menus |
| `lib.Modals` | `confirm({...})` → Promise<boolean>, `open(title, Component, props)` (closed when the plugin stops) |
| `lib.Discord` | `store(name)`, `module(key, strategies)`, `getRoles`, `getMembers`, `memberCount`, `guildChannels`, `roleColor`, `VoiceActions`, `RestAPI`… |
| `lib.Users` | `displayName`, `avatarUrl`, `openProfile`, `openDM`, `copy`, `menuItems` |
| `lib.Permissions` | `FLAGS`, `ChannelTypes`, `selfCan`, `isTimedOut`, `isQuarantined`, `toBig`… |
| `lib.Queue` | `run(items, worker, { gap, retries, onProgress })`: one at a time, waits out rate limits, cancellable |
| `lib.Hooks` | `useStores(stores, factory, deps, { throttle })`, `useModalStopped(modal)` |
| `lib.Theme` | `setVar("--my-accent", value)`; shared `--wlib-*` colour tokens |
| `lib.DOM` | `userIdFrom(el)`, `channelIdFrom(row)`, `observe(el, cb, { throttle })`, `isOverlayOpen()` |

Versions follow semver: minor releases only add, patch releases only fix, and anything removed waits for a new major version.

## Source layout

Built with the rest of the [BetterDiscord-Plugins](https://github.com/wacns/BetterDiscord-Plugins) repository; see its README for building and testing.

```
src/
  index.js        The library plugin: handshake, plugins using it, start/stop
  api.js          Builds the API each plugin gets
  version.js      Strict version and range checks
  disposer.js … dom.js   One file per module listed above
  tokens.css      Shared colour tokens
gate/LibGate.js   Bundled into each plugin
test/             Unit tests, and lifecycle tests of the built library with a test plugin in a simulated BetterDiscord
```

## License

[MIT](../LICENSE) © wacns
