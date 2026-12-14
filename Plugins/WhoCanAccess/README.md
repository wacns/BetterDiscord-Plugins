# WhoCanAccess

A [BetterDiscord](https://betterdiscord.app) plugin: right-click any channel and choose **Who can access** to see which members and roles can view it, or use any other permission there, and **exactly why**.

Needs **[WacnsLib](https://github.com/wacns/BetterDiscord-Plugins/tree/main/Library)**, a small shared library plugin. If it's missing, turned off or too old, WhoCanAccess shows a notice saying so, with a link; it never downloads anything by itself.

![WhoCanAccess: the "Who can access #staff-chat" window, listing members who can view the channel with the reason for each, one of them expanded step by step](assets/screenshot.png)

<sub>Mockup with made-up names, rendered from the real plugin. Source: [`assets/mockup.html`](assets/mockup.html).</sub>

## Features

- **Who can see this channel?** Right-click a text, voice, stage, forum, announcement or media channel, or a category, then **Who can access**.
- **Any permission.** Switch from View Channel to Send Messages, Manage Messages, Connect, Mention @everyone and so on. Voice and stage channels start on Connect ("who can join").
- **The reason for each person**, in one line: server owner, Administrator, a server role, an @everyone / role / personal override on this channel, or a rule that takes it away.
- **Step-by-step explanation**: click a member to see every step Discord applies, in order.
- **Can't tab**: who is blocked, and by what.
- **Roles tab**: each role checked on its own, always complete, even in huge servers.
- **Search** by name, username or ID. Right-click a member to open their profile, message them or copy their name or ID.
- **Updates live** when roles, overrides or members change while the window is open.

It follows Discord's own rules, including the less obvious ones:

| Rule | Effect |
|---|---|
| A role's allow beats another role's deny | Overrides are combined, not ranked by role position |
| A personal override beats role overrides | Applied last |
| No View Channel | Nothing else applies in that channel |
| No Send Messages | Also no Attach Files, Embed Links, TTS or @everyone |
| No Connect (voice and stage) | Also no Speak, Video, Move Members, Manage Channel and the like |
| Timed out | Only View Channel and Read Message History remain |
| AutoMod quarantine / rules screening not finished | Only looking around remains |
| Owner / Administrator | Everything, whatever the overrides say |

## Which members are listed

Discord doesn't load every member of a big server, mostly just the ones online or recently active. WhoCanAccess **only uses members Discord already has** and never asks it for more (that costs memory and API requests, and Discord's rules discourage it). The window always says how many members it is showing out of the server's total, and says so plainly when the list is complete.

The **Roles** tab doesn't depend on loaded members, so it is always complete.

## Privacy

- It only offers the window for channels you can see yourself, and refuses channels whose real permissions Discord hides from you.
- It reads information your Discord client already has. It sends nothing anywhere and makes no requests.

## Settings

| Setting | Default |
|---|---|
| Include apps and bots | On |

## Installation

1. Download [`0WacnsLib.plugin.js`](https://raw.githubusercontent.com/wacns/BetterDiscord-Plugins/main/Library/0WacnsLib.plugin.js) (the library) and [`WhoCanAccess.plugin.js`](https://raw.githubusercontent.com/wacns/BetterDiscord-Plugins/main/Plugins/WhoCanAccess/WhoCanAccess.plugin.js).
2. Put both in your BetterDiscord plugins folder (Settings → Plugins → **Open Plugins Folder**).
3. Enable **WacnsLib** and **WhoCanAccess** in Settings → Plugins.

## Building from source

This plugin lives in the [BetterDiscord-Plugins](https://github.com/wacns/BetterDiscord-Plugins) repository together with WacnsLib and the other plugins; see its README for building, testing and installing from source. The built `WhoCanAccess.plugin.js` is committed, so you only need that if you want to change the code.

### Project layout

```
src/
  index.jsx          Plugin class: connects to WacnsLib (via Library/gate), right-click menu item, opening the window, settings
  AccessWindow.jsx   The window (React, via BdApi.React)
  permissions.js     Discord's permission rules, re-implemented with step-by-step reasons
  model.js           Turns members and roles into the rows the window shows
  discord.js         The Discord lookups specific to this plugin (the rest come from WacnsLib)
  changelog.js       Release notes, shown after an update and from the settings
  styles.css         All styles, using Discord's theme variables
test/                Engine and model tests (including a 50,000-member timing test) and the window test
assets/              README screenshot and its HTML source
```

## Credits

The idea comes from a long-standing request on PermissionsViewer ([zerebos/BetterDiscordAddons#335](https://github.com/zerebos/BetterDiscordAddons/issues/335)): list the users who can access a channel, with search, and show each one's exact permissions including channel overrides.

## License

[MIT](../../LICENSE) © wacns
