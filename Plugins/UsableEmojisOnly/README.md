# UsableEmojisOnly

A [BetterDiscord](https://betterdiscord.app) plugin that **hides the emojis and stickers you can't use**: Nitro-only ones, other servers' you aren't allowed to use here, and role-locked ones. The pickers show only what you can actually send.

Needs **[WacnsLib](../../Library)**, a small shared library plugin. If it's missing, turned off or too old, UsableEmojisOnly shows a notice saying so, with a link. It never downloads anything by itself.

## Features

- **Emoji picker**: locked emojis are removed from servers, favorites, recently used and top emojis, and servers with nothing you can use disappear from the picker and its side list together, so clicking a server in the side list always jumps to the right place. Emoji packs you pinned yourself are left as Discord shows them.
- **Reactions and custom status**: the same picker for reactions and for your status is cleaned up too.
- **Sticker picker**: only stickers you can send.
- **No Nitro sections**: the "Get Nitro" results in emoji and sticker search and "boost this server" sticker prompts are hidden.
- **Only hides, never unlocks**: it reads Discord's own verdict for each emoji and sticker and never changes it. It is not a Nitro workaround.
- **Shows what works**: its settings page lists each part (emoji picker, server list, searches, stickers) as working or not found, so after a Discord update you can see at a glance what still applies.

The `:` suggestions while typing already leave out what you can't use, so they need nothing.

## Settings

| Setting | Default |
|---|---|
| Emoji picker for messages | On |
| Emoji picker for reactions | On |
| Emoji picker for your custom status | On |
| Sticker picker | On |
| Also hide Nitro sections: "Get Nitro" search results, and "boost this server" sticker prompts (those only while the sticker picker is cleaned up) | On |

Changes apply the next time you open a picker.

## How it works

The older HideDisabledEmojis plugin stopped working in October 2026 ([zerebos/BetterDiscordAddons#847](https://github.com/zerebos/BetterDiscordAddons/issues/847)) because it reached into the picker's React components, which Discord rebuilt. UsableEmojisOnly instead works on the data the picker is built from:

- the function that lays out the picker's sections gets a filter that keeps only emojis Discord itself says you can use (`getEmojiUnavailableReason` returns nothing), and sections left empty are dropped;
- the side list uses Discord's per-server summary, minus the emojis you can't use. Discord links side-list entries to picker sections by position, so the plugin drops a section only where the side list drops the same entry (HideDisabledEmojis's "clicks jump to the wrong server" bug came from these two disagreeing);
- search results drop their Nitro section;
- sticker categories keep only stickers Discord says are sendable.

If Discord renames one of these, only that part stops, and the settings page says which.

## Installation

1. Download [`0WacnsLib.plugin.js`](https://raw.githubusercontent.com/wacns/BetterDiscord-Plugins/main/Library/0WacnsLib.plugin.js) (the library) and [`UsableEmojisOnly.plugin.js`](https://raw.githubusercontent.com/wacns/BetterDiscord-Plugins/main/Plugins/UsableEmojisOnly/UsableEmojisOnly.plugin.js).
2. Put both in your BetterDiscord plugins folder (Settings → Plugins → **Open Plugins Folder**).
3. Enable **WacnsLib** and **UsableEmojisOnly** in Settings → Plugins. If you use HideDisabledEmojis, turn it off.

## Building from source

This plugin lives in the [BetterDiscord-Plugins](https://github.com/wacns/BetterDiscord-Plugins) repository together with WacnsLib and the other plugins; see its README for building, testing and installing from source.

### Project layout

```
src/
  index.js      Plugin class: connects to WacnsLib, applies the patches, settings and status
  filters.js    The filtering, as plain functions (only ever removes things)
  discord.js    Finds the Discord functions it hooks into
  changelog.js  Release notes
test/           Filter tests, and the built plugin with WacnsLib against Discord-shaped fakes
```

## Credits

Replaces [HideDisabledEmojis](https://github.com/zerebos/BetterDiscordAddons/tree/master/Plugins/HideDisabledEmojis) by Zerebos, which stopped working (see #847). Written from scratch; adds stickers, reactions, status and search, which were requested there.

## License

[MIT](../../LICENSE) © wacns
