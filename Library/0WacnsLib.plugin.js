/**
 * @name WacnsLib
 * @description Shared library for wacns's plugins (WhoCanAccess, BulkVoiceManager and others). It does nothing on its own; keep it enabled while you use them.
 * @version 1.0.0
 * @author wacns
 * @authorId 734136730357071894
 * @website https://github.com/wacns/BetterDiscord-Plugins/tree/main/Library
 * @source https://raw.githubusercontent.com/wacns/BetterDiscord-Plugins/main/Library/0WacnsLib.plugin.js
 */

var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// Library/src/index.js
var index_exports = {};
__export(index_exports, {
  default: () => WacnsLib
});
module.exports = __toCommonJS(index_exports);

// Library/src/tokens.css
var tokens_default = "/*\n * WacnsLib theme tokens. Plugins use these instead of Discord's own variables, so a Discord rename only needs\n * fixing here. Each falls back through Discord's old and new variable names, then a dark-theme value.\n */\n:root {\n    --wlib-bg: var(--background-secondary, var(--background-base-lower, #2b2d31));\n    --wlib-bg-alt: var(--background-secondary-alt, var(--background-base-lowest, #232428));\n    --wlib-bg-floating: var(--background-floating, var(--background-surface-high, #111214));\n    --wlib-hover: var(--background-modifier-hover, rgba(78, 80, 88, 0.3));\n    --wlib-border: var(--background-modifier-accent, var(--border-subtle, rgba(78, 80, 88, 0.48)));\n    --wlib-text: var(--text-normal, var(--text-default, #dbdee1));\n    --wlib-muted: var(--text-muted, #949ba4);\n    --wlib-strong: var(--header-primary, var(--text-strong, #f2f3f5));\n    --wlib-positive: var(--status-positive, var(--green-360, #23a55a));\n    --wlib-danger: var(--status-danger, var(--red-400, #f23f43));\n    --wlib-warning: var(--status-warning, var(--yellow-300, #f0b232));\n    --wlib-accent: var(--brand-500, var(--brand-experiment, #5865f2));\n    --wlib-scrollbar: var(--scrollbar-auto-thumb, var(--scrollbar-thin-thumb, rgba(26, 27, 30, 0.9)));\n}\n\n.wlib-status p { color: var(--wlib-text); margin: 0 0 8px; }\n";

// Library/src/disposer.js
function createDisposer(logError) {
  let entries = [];
  let disposed = false;
  const add = (fn) => {
    if (typeof fn !== "function") return () => {
    };
    if (disposed) {
      try {
        fn();
      } catch (e) {
        logError("Cleanup failed", e);
      }
      return () => {
      };
    }
    const entry = { fn };
    entries.push(entry);
    return () => {
      const i = entries.indexOf(entry);
      if (i === -1) return;
      entries.splice(i, 1);
      try {
        fn();
      } catch (e) {
        logError("Cleanup failed", e);
      }
    };
  };
  return {
    add,
    get disposed() {
      return disposed;
    },
    /** addEventListener with automatic removal. */
    listen(target, type, handler, options) {
      if (disposed) return () => {
      };
      target.addEventListener(type, handler, options);
      return add(() => target.removeEventListener(type, handler, options));
    },
    /**
     * Subscribes to a Discord (Flux) store. With `throttle` (ms), bursts of changes call `handler` once,
     * at the end of the window.
     */
    storeListener(store, handler, { throttle = 0 } = {}) {
      if (disposed || typeof store?.addChangeListener !== "function") return () => {
      };
      let timer = null;
      const onChange = throttle > 0 ? () => {
        if (timer) return;
        timer = setTimeout(() => {
          timer = null;
          handler();
        }, throttle);
      } : handler;
      store.addChangeListener(onChange);
      return add(() => {
        clearTimeout(timer);
        store.removeChangeListener(onChange);
      });
    },
    /** setTimeout that is cleared on dispose. The returned function cancels it. */
    timeout(fn, ms) {
      if (disposed) return () => {
      };
      let id = null;
      const cancel = add(() => clearTimeout(id));
      id = setTimeout(() => {
        cancel();
        fn();
      }, ms);
      return cancel;
    },
    interval(fn, ms) {
      if (disposed) return () => {
      };
      const id = setInterval(fn, ms);
      return add(() => clearInterval(id));
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      const list = entries;
      entries = [];
      for (let i = list.length - 1; i >= 0; i--) {
        try {
          list[i].fn();
        } catch (e) {
          logError("Cleanup failed", e);
        }
      }
    }
  };
}

// Library/src/settings.js
function mergeSettings(defaults, saved) {
  const out = {};
  const source = saved && typeof saved === "object" ? saved : {};
  for (const key of Object.keys(defaults)) {
    out[key] = typeof source[key] === typeof defaults[key] ? source[key] : defaults[key];
  }
  return out;
}
function fillValues(schema, settings) {
  return schema.map((item) => {
    if (item.type === "category" && Array.isArray(item.settings)) return { ...item, settings: fillValues(item.settings, settings) };
    if (item.value === void 0 && item.id in settings) return { ...item, value: settings[item.id] };
    return item;
  });
}
function createSettings(ctx) {
  let defaults = null;
  const api = {
    /** Loads the saved settings merged over `defaults`, keeping the types of `defaults`. */
    load(newDefaults) {
      defaults = newDefaults;
      return mergeSettings(newDefaults, ctx.bd.Data.load("settings"));
    },
    save(settings) {
      ctx.bd.Data.save("settings", settings);
    },
    /**
     * Builds the settings panel. Values come from `settings` unless the schema sets them.
     * Every change is type-coerced to match the default, saved, then passed to `onChange[id]` (and to
     * `onChange["*"]` with the id) for side effects. With `changelog`, a "What's new" button is added.
     */
    panel(settings, schema, { onChange = {}, changelog = null } = {}) {
      const items = fillValues(schema, settings);
      if (changelog) {
        items.push({
          type: "button",
          id: "wacnslib-whats-new",
          name: "What's new",
          note: `See what changed in version ${ctx.meta.version}.`,
          children: "Show changelog",
          onClick: () => ctx.Changelog.show(changelog)
        });
      }
      return BdApi.UI.buildSettingsPanel({
        settings: items,
        onChange: (_category, id, value) => {
          if (!(id in settings)) return;
          const base = defaults?.[id] ?? settings[id];
          if (typeof base === "number") {
            value = Number(value);
            if (!Number.isFinite(value)) return;
          } else if (typeof base === "boolean") value = !!value;
          if (Object.is(settings[id], value)) return;
          settings[id] = value;
          api.save(settings);
          ctx.guard(`settings change "${id}"`, () => {
            onChange[id]?.(value);
            onChange["*"]?.(id, value);
          });
        }
      });
    }
  };
  return api;
}

// Library/src/version.js
var STRICT = /^(\d+)\.(\d+)\.(\d+)$/;
function parseVersion(text) {
  const m = STRICT.exec(String(text ?? "").trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}
function compareParsed(a, b) {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}
function compareVersions(a, b) {
  const pa = String(a).split(".").map(Number);
  const pb = String(b).split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff) return diff;
  }
  return 0;
}
function checkRange(have, range) {
  const need = String(range ?? "").trim();
  const fail = (reason) => ({ ok: false, reason, have: String(have), need });
  if (!need.startsWith("^")) return fail("bad-range");
  const wanted = parseVersion(need.slice(1));
  if (!wanted) return fail("bad-range");
  const current = parseVersion(have);
  if (!current) return fail("bad-version");
  if (current[0] > wanted[0]) return fail("plugin-too-old");
  if (current[0] < wanted[0] || compareParsed(current, wanted) < 0) return fail("too-old");
  return { ok: true };
}

// Library/src/changelog.js
function pickChanges(changelog, current, since = null) {
  const versions = Object.keys(changelog ?? {}).filter((v) => compareVersions(v, current) <= 0).filter((v) => since ? compareVersions(v, since) > 0 : compareVersions(v, current) === 0).sort((a, b) => compareVersions(b, a));
  return versions.flatMap((v) => changelog[v].map((section) => ({
    ...section,
    title: versions.length > 1 ? `${section.title} (v${v})` : section.title
  })));
}
function createChangelog(ctx) {
  const api = {
    /** Shows what changed since `since` (exclusive); without it, just this version. Returns false if empty. */
    show(changelog, since = null) {
      const changes = pickChanges(changelog, ctx.meta.version, since);
      if (changes.length === 0) return false;
      BdApi.UI.showChangelogModal({ title: ctx.name, subtitle: `Version ${ctx.meta.version}`, changes });
      return true;
    },
    /** After an update (not on first install), shows everything new since the last version seen. */
    showIfUpdated(changelog) {
      const last = ctx.bd.Data.load("version");
      ctx.bd.Data.save("version", ctx.meta.version);
      if (!last || compareVersions(last, ctx.meta.version) >= 0) return false;
      return api.show(changelog, last);
    }
  };
  return api;
}

// Library/src/notify.js
function createNotify(ctx) {
  let enabled = () => true;
  return {
    /** Shows a toast unless the plugin turned toasts off. `force` shows it anyway (for problems). */
    toast(text, { type = "info", force = false } = {}) {
      if (!force && !enabled()) return;
      BdApi.UI.showToast(text, { type });
    },
    /** Lets the plugin's setting decide whether non-forced toasts show. */
    setEnabled(getter) {
      enabled = typeof getter === "function" ? getter : () => !!getter;
    },
    /** Logs under the plugin's name and shows "<Plugin>: <what>. See the console." */
    error(what, err) {
      ctx.bd.Logger.error(what, err);
      BdApi.UI.showToast(`${ctx.name}: ${what}. See the console for details.`, { type: "error" });
    }
  };
}

// Library/src/contextMenu.js
function insertItems(tree, built, position = "end") {
  if (!tree?.props || built.length === 0) return false;
  let children = tree.props.children;
  if (!Array.isArray(children)) {
    children = children === void 0 || children === null ? [] : [children];
    tree.props.children = children;
  }
  const at = position === "beforeLast" ? Math.max(children.length - 1, 0) : children.length;
  children.splice(at, 0, ...built);
  return true;
}
function createContextMenu(ctx) {
  const api = {
    /**
     * Patches a menu by its navId ("channel-context", "user-context", ...). `build(tree, props)` returns the items
     * to add, or null/[] for none.
     * Options: position "end" (default) or "beforeLast"; group: wrap the items in their own group;
     * separator: put a separator before them.
     * @returns a function that removes the patch (also done automatically on release).
     */
    patch(navId, build, { position = "end", group = false, separator = false } = {}) {
      const unpatch = BdApi.ContextMenu.patch(navId, (tree, props) => {
        const items = ctx.guard(`building the "${navId}" menu`, () => build(tree, props));
        if (!Array.isArray(items) || items.length === 0) return;
        let built;
        try {
          built = group ? [BdApi.ContextMenu.buildItem({ type: "group", items })] : items.map((item) => BdApi.ContextMenu.buildItem(item));
          if (separator && !group) built.unshift(BdApi.ContextMenu.buildItem({ type: "separator" }));
        } catch (e) {
          ctx.bd.Logger.error(`Couldn't build the "${navId}" menu items`, e);
          return;
        }
        insertItems(tree, built, position);
      });
      return ctx.disposer.add(() => unpatch?.());
    },
    /** Shortcut for the channel menu: `build(channel, props)` only runs when there is a channel. */
    patchChannel(build, opts) {
      return api.patch("channel-context", (tree, props) => props?.channel ? build(props.channel, props, tree) : null, opts);
    },
    /** An onContextMenu handler that opens a menu with `items()` (plain item objects). */
    handler(items) {
      return (e) => {
        e.preventDefault();
        e.stopPropagation();
        const list = ctx.guard("building a menu", () => items(e));
        if (!Array.isArray(list) || list.length === 0) return;
        BdApi.ContextMenu.open(e, BdApi.ContextMenu.buildMenu(list));
      };
    }
  };
  return api;
}

// Library/src/modals.js
var SIZES = { small: "bd-modal-small", medium: "bd-modal-medium", large: "bd-modal-large" };
function createModals(ctx) {
  let modalActions;
  const closeModal = (key) => {
    if (key === null || key === void 0) return false;
    if (modalActions === void 0) {
      try {
        const { Webpack } = BdApi;
        modalActions = Webpack.getBySource("?.stackNextByDefault", {
          map: { closeModal: Webpack.Filters.byStrings(".setState", ".getState()[") }
        }) ?? null;
      } catch {
        modalActions = null;
      }
    }
    if (typeof modalActions?.closeModal !== "function") return false;
    try {
      modalActions.closeModal(key);
      return true;
    } catch {
      return false;
    }
  };
  const api = {
    /** A yes/no dialog. Resolves true on confirm, false on cancel or dismiss, and false if the plugin stops. */
    confirm({ title, body, confirmText = "Okay", cancelText = "Cancel", danger = false }) {
      return new Promise((resolve) => {
        let settled = false;
        let forget = () => {
        };
        const done = (value) => {
          if (settled) return;
          settled = true;
          forget();
          resolve(value);
        };
        if (ctx.disposer.disposed) return done(false);
        try {
          const key = BdApi.UI.showConfirmationModal(title, body, {
            confirmText,
            cancelText,
            danger,
            onConfirm: () => done(true),
            onCancel: () => done(false),
            onClose: () => done(false)
          });
          forget = ctx.disposer.add(() => {
            if (settled) return;
            closeModal(key);
            done(false);
          });
        } catch (e) {
          ctx.bd.Logger.error("Couldn't open a dialog", e);
          done(false);
        }
      });
    },
    /**
     * Opens `Component` in a window titled `title`. The component gets `props` plus `modal`: a handle with
     * close(), `stopped`, and subscribe(fn) to hear when the plugin stops.
     * @returns the handle, or null if the window couldn't open.
     */
    open(title, Component, props = {}, { size = "large", closeText = "Close" } = {}) {
      const listeners = /* @__PURE__ */ new Set();
      const handle = {
        key: null,
        stopped: false,
        closed: false,
        close: () => closeModal(handle.key),
        subscribe(fn) {
          listeners.add(fn);
          return () => listeners.delete(fn);
        }
      };
      let removeFromDisposer = () => {
      };
      const content = BdApi.React.createElement(Component, { ...props, modal: handle });
      const Boundary = BdApi.Components?.ErrorBoundary;
      try {
        handle.key = BdApi.UI.showConfirmationModal(title, Boundary ? BdApi.React.createElement(Boundary, { id: ctx.name, name: ctx.name }, content) : content, {
          confirmText: closeText,
          cancelText: null,
          size: SIZES[size] ?? SIZES.large,
          onClose: () => {
            handle.closed = true;
            removeFromDisposer();
          }
        });
      } catch (e) {
        ctx.Notify.error("couldn't open the window", e);
        return null;
      }
      removeFromDisposer = ctx.disposer.add(() => {
        if (handle.closed) return;
        handle.stopped = true;
        for (const fn of [...listeners]) {
          try {
            fn();
          } catch (e) {
            ctx.bd.Logger.error("Window stop listener failed", e);
          }
        }
        handle.close();
      });
      return handle;
    }
  };
  return api;
}

// Library/src/discord.js
var VOICE_TYPES = /* @__PURE__ */ new Set([2, 13]);
function createDiscordCache({ retryMs = 3e4, now = () => Date.now() } = {}) {
  const cache = /* @__PURE__ */ new Map();
  const lookups = /* @__PURE__ */ new Map();
  const cached = (key) => {
    const hit = cache.get(key);
    if (!hit) return void 0;
    if (hit.value === null && now() - hit.at > retryMs) return void 0;
    return hit.value;
  };
  const remember = (key, value, probe = false) => {
    const found = value ?? null;
    if (probe && !found) {
      cache.set(key, { value: null, at: now() });
      return null;
    }
    if (!found && !lookups.has(key)) {
      BdApi.Logger.warn("WacnsLib", `Couldn't find Discord's "${key}". Features that need it stay off until it shows up.`);
    }
    cache.set(key, { value: found, at: now() });
    lookups.set(key, found ? "ok" : "missing");
    return found;
  };
  return {
    store(name) {
      const key = `store:${name}`;
      const hit = cached(key);
      if (hit !== void 0) return hit;
      let value = null;
      try {
        value = BdApi.Webpack.getStore(name);
      } catch {
      }
      return remember(key, value);
    },
    /**
     * Finds a webpack module by trying each strategy in turn: a filter function, { keys: [...] } or
     * { strings: [...] }. The first hit wins and is cached under `key`. With `probe`, a miss isn't logged or
     * reported (use it when the caller has another lookup to fall back on).
     */
    module(key, strategies, { searchExports = false, probe = false } = {}) {
      const id = `module:${key}`;
      const hit = cached(id);
      if (hit !== void 0) return hit;
      const { Webpack } = BdApi;
      let value = null;
      for (const s of strategies) {
        try {
          if (typeof s === "function") value = Webpack.getModule(s, { searchExports });
          else if (s?.keys) value = Webpack.getModule(Webpack.Filters.byKeys(...s.keys), { searchExports });
          else if (s?.strings) value = Webpack.getModule(Webpack.Filters.byStrings(...s.strings), { searchExports });
        } catch {
          value = null;
        }
        if (value) break;
      }
      return remember(id, value, probe);
    },
    /** { key: "ok" | "missing" } for everything looked up so far. */
    status() {
      return Object.fromEntries(lookups);
    },
    clear() {
      cache.clear();
      lookups.clear();
    }
  };
}
function createDiscord(shared) {
  const store = (name) => shared.store(name);
  const api = {
    store,
    module: (key, strategies, opts) => shared.module(key, strategies, opts),
    /** Discord's REST client ({ get, post, put, patch, del }), or null. */
    RestAPI() {
      return shared.module("RestAPI", [(m) => ["get", "post", "put", "patch", "del"].every((k) => typeof m?.[k] === "function")], { searchExports: true });
    },
    /** Discord's voice moderation actions ({ setChannel, setServerMute, setServerDeaf }), or null. */
    VoiceActions() {
      return shared.module("VoiceActions", [
        (m) => typeof m?.setChannel === "function" && typeof m?.setServerMute === "function",
        { keys: ["setChannel", "setServerDeaf"] }
      ]);
    },
    currentGuildId() {
      return store("SelectedGuildStore")?.getGuildId?.() ?? null;
    },
    getGuild: (id) => store("GuildStore")?.getGuild?.(id) ?? null,
    getChannel: (id) => store("ChannelStore")?.getChannel?.(id) ?? null,
    getUser: (id) => store("UserStore")?.getUser?.(id) ?? null,
    currentUser: () => store("UserStore")?.getCurrentUser?.() ?? null,
    getMember: (guildId, userId) => store("GuildMemberStore")?.getMember?.(guildId, userId) ?? null,
    /** Members Discord has loaded for a guild. Never asks Discord for more. */
    getMembers(guildId) {
      const members = store("GuildMemberStore")?.getMembers?.(guildId);
      return Array.isArray(members) ? members.filter((m) => m?.userId) : [];
    },
    /** All roles of a guild as a Map by id, whichever API this Discord build has. */
    getRoles(guildId) {
      const roles = store("GuildRoleStore");
      const guilds = store("GuildStore");
      const raw = roles?.getRolesSnapshot?.(guildId) ?? roles?.getUnsafeMutableRoles?.(guildId) ?? roles?.getSortedRoles?.(guildId) ?? guilds?.getRoles?.(guildId) ?? guilds?.getGuild?.(guildId)?.roles ?? {};
      const list = Array.isArray(raw) ? raw : Object.values(raw);
      return new Map(list.filter((r) => r?.id).map((r) => [r.id, r]));
    },
    /** The server's member count, or null if Discord doesn't know it. */
    memberCount(guildId) {
      const count = store("GuildMemberCountStore")?.getMemberCount?.(guildId) ?? store("GuildStore")?.getGuild?.(guildId)?.memberCount;
      return typeof count === "number" && count > 0 ? count : null;
    },
    /** A guild's channels, optionally only some types, in Discord's order. */
    guildChannels(guildId, { types = null } = {}) {
      const wanted = types ? new Set(types) : null;
      const keep = (c) => c && (!wanted || wanted.has(c.type));
      const vocalOnly = wanted && [...wanted].every((t) => VOICE_TYPES.has(t));
      if (vocalOnly) {
        const vocal = store("GuildChannelStore")?.getChannels?.(guildId)?.VOCAL;
        if (Array.isArray(vocal)) return vocal.map((entry) => entry.channel ?? entry).filter(keep);
      }
      const all = store("ChannelStore")?.getMutableGuildChannelsForGuild?.(guildId) ?? {};
      return Object.values(all).filter(keep).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    },
    /** A role's display colour as CSS, or null for "no colour". Old and new (gradient) colour fields. */
    roleColor(role) {
      if (!role) return null;
      const primary = role.colorStrings?.primaryColor ?? role.colorString;
      if (primary) return primary;
      const value = role.colors?.primary_color ?? role.colors?.primaryColor ?? role.color;
      return typeof value === "number" && value > 0 ? `#${value.toString(16).padStart(6, "0")}` : null;
    }
  };
  return api;
}

// Library/src/users.js
function createUsers(ctx) {
  const { discord } = ctx;
  const profileFn = () => discord.module("openUserProfileModal", [
    // Exported by name on most builds; otherwise the function that dispatches the profile action (as Vencord does).
    (m) => typeof m?.openUserProfileModal === "function"
  ], { probe: true })?.openUserProfileModal ?? discord.module("openUserProfileModal:byCode", [{ strings: ['"USER_PROFILE_MODAL_OPEN"'] }], { searchExports: true });
  const dmModule = () => discord.module("PrivateChannelActions", [{ keys: ["openPrivateChannel"] }]);
  const api = {
    /** Server nickname, then display name, then username. */
    displayName(member, user) {
      return member?.nick || user?.globalName || user?.global_name || user?.username || member?.userId || user?.id || "Unknown";
    },
    avatarUrl(user, guildId = null, size = 64) {
      try {
        return user?.getAvatarURL?.(guildId, size) ?? null;
      } catch {
        return null;
      }
    },
    /** Opens Discord's profile popup. Returns false if this Discord build doesn't expose it. */
    openProfile(userId, { guildId, channelId } = {}) {
      const open = profileFn();
      if (typeof open !== "function") return false;
      try {
        Promise.resolve(open({ userId, guildId, channelId })).catch((e) => ctx.bd.Logger.error("Couldn't open the profile", e));
        return true;
      } catch (e) {
        ctx.bd.Logger.error("Couldn't open the profile", e);
        return false;
      }
    },
    /** Opens (or creates) the DM with a user. Resolves to false if it couldn't. */
    async openDM(userId) {
      const dm = dmModule();
      if (!dm) return false;
      try {
        await dm.openPrivateChannel({ recipientIds: [userId] });
        return true;
      } catch (first) {
        try {
          const id = await dm.getOrEnsurePrivateChannel?.(userId);
          const select = discord.module("ChannelActions:selectPrivateChannel", [{ keys: ["selectPrivateChannel"] }]);
          if (!id || typeof select?.selectPrivateChannel !== "function") throw first;
          select.selectPrivateChannel(id);
          return true;
        } catch (e) {
          ctx.bd.Logger.error("Couldn't open the DM", e);
          return false;
        }
      }
    },
    /** Copies text with Discord's native clipboard, else the browser's, and shows a toast. */
    copy(text, toastText = "Copied") {
      let ok = true;
      try {
        globalThis.DiscordNative.clipboard.copy(String(text));
      } catch {
        try {
          navigator.clipboard.writeText(String(text));
        } catch {
          ok = false;
        }
      }
      BdApi.UI.showToast(ok ? toastText : "Couldn't copy", { type: ok ? "success" : "error" });
      return ok;
    },
    /**
     * The usual items for a person: Open profile, Message, Copy username, Copy user ID.
     * `beforeDM` runs before the DM opens (e.g. to close a window that would cover it). Message is left out for you.
     */
    menuItems(user, { guildId, channelId, beforeDM } = {}) {
      const userId = user?.id;
      if (!userId) return [];
      const isSelf = discord.currentUser()?.id === userId;
      return [
        {
          label: "Open profile",
          action: () => {
            if (!api.openProfile(userId, { guildId, channelId })) BdApi.UI.showToast("Couldn't open their profile.", { type: "error" });
          }
        },
        isSelf ? null : {
          label: "Message",
          action: async () => {
            ctx.guard("beforeDM", () => beforeDM?.());
            if (!await api.openDM(userId)) BdApi.UI.showToast("Couldn't open a DM.", { type: "error" });
          }
        },
        { type: "separator" },
        { label: "Copy username", action: () => api.copy(user.username ?? api.displayName(null, user), "Copied username") },
        { label: "Copy user ID", action: () => api.copy(userId, "Copied user ID") }
      ].filter(Boolean);
    }
  };
  return api;
}

// Library/src/permissions.js
var bit = (n) => 1n << BigInt(n);
var FLAGS = Object.freeze({
  CREATE_INSTANT_INVITE: bit(0),
  KICK_MEMBERS: bit(1),
  BAN_MEMBERS: bit(2),
  ADMINISTRATOR: bit(3),
  MANAGE_CHANNELS: bit(4),
  MANAGE_GUILD: bit(5),
  ADD_REACTIONS: bit(6),
  VIEW_AUDIT_LOG: bit(7),
  PRIORITY_SPEAKER: bit(8),
  STREAM: bit(9),
  VIEW_CHANNEL: bit(10),
  SEND_MESSAGES: bit(11),
  SEND_TTS_MESSAGES: bit(12),
  MANAGE_MESSAGES: bit(13),
  EMBED_LINKS: bit(14),
  ATTACH_FILES: bit(15),
  READ_MESSAGE_HISTORY: bit(16),
  MENTION_EVERYONE: bit(17),
  USE_EXTERNAL_EMOJIS: bit(18),
  VIEW_GUILD_INSIGHTS: bit(19),
  CONNECT: bit(20),
  SPEAK: bit(21),
  MUTE_MEMBERS: bit(22),
  DEAFEN_MEMBERS: bit(23),
  MOVE_MEMBERS: bit(24),
  USE_VAD: bit(25),
  CHANGE_NICKNAME: bit(26),
  MANAGE_NICKNAMES: bit(27),
  MANAGE_ROLES: bit(28),
  MANAGE_WEBHOOKS: bit(29),
  MANAGE_GUILD_EXPRESSIONS: bit(30),
  USE_APPLICATION_COMMANDS: bit(31),
  REQUEST_TO_SPEAK: bit(32),
  MANAGE_EVENTS: bit(33),
  MANAGE_THREADS: bit(34),
  CREATE_PUBLIC_THREADS: bit(35),
  CREATE_PRIVATE_THREADS: bit(36),
  USE_EXTERNAL_STICKERS: bit(37),
  SEND_MESSAGES_IN_THREADS: bit(38),
  USE_EMBEDDED_ACTIVITIES: bit(39),
  MODERATE_MEMBERS: bit(40),
  VIEW_CREATOR_MONETIZATION_ANALYTICS: bit(41),
  USE_SOUNDBOARD: bit(42),
  CREATE_GUILD_EXPRESSIONS: bit(43),
  CREATE_EVENTS: bit(44),
  USE_EXTERNAL_SOUNDS: bit(45),
  SEND_VOICE_MESSAGES: bit(46),
  SET_VOICE_CHANNEL_STATUS: bit(48),
  SEND_POLLS: bit(49),
  USE_EXTERNAL_APPS: bit(50),
  PIN_MESSAGES: bit(51),
  BYPASS_SLOWMODE: bit(52)
});
var ChannelTypes = Object.freeze({
  TEXT: 0,
  DM: 1,
  VOICE: 2,
  GROUP_DM: 3,
  CATEGORY: 4,
  ANNOUNCEMENT: 5,
  ANNOUNCEMENT_THREAD: 10,
  PUBLIC_THREAD: 11,
  PRIVATE_THREAD: 12,
  STAGE: 13,
  DIRECTORY: 14,
  FORUM: 15,
  MEDIA: 16
});
function toBig(value) {
  if (typeof value === "bigint") return value;
  if (value === null || value === void 0 || value === "") return 0n;
  try {
    return BigInt(value);
  } catch {
    return 0n;
  }
}
function has(perms, flag) {
  return (toBig(perms) & toBig(flag)) !== 0n;
}
function isMemberOverwrite(overwrite) {
  return overwrite?.type === 1 || overwrite?.type === "member" || overwrite?.type === "1";
}
function isTimedOut(member, now = Date.now()) {
  const until = member?.communicationDisabledUntil;
  if (!until) return false;
  const end = typeof until === "number" ? until : Date.parse(until);
  return Number.isFinite(end) && end > now;
}
function isQuarantined(member) {
  return ((Number(member?.flags) || 0) & (1 << 7 | 1 << 10)) !== 0;
}
function isObfuscated(channel) {
  return ((Number(channel?.flags) || 0) & 1 << 17) !== 0;
}
function compareIds(a, b) {
  a = String(a);
  b = String(b);
  return a.length - b.length || (a < b ? -1 : a > b ? 1 : 0);
}
function createPermissions(discord) {
  return {
    FLAGS,
    ChannelTypes,
    toBig,
    has,
    isMemberOverwrite,
    isTimedOut,
    isQuarantined,
    isObfuscated,
    compareIds,
    /**
     * Whether Discord says *you* have `flag` in `channel` (or a guild): true, false, or null when it can't tell.
     * Outside a server (DMs) there are no permissions to check, so that is true.
     */
    selfCan(flag, channel) {
      if (channel && typeof channel.type === "number" && !channel.guild_id) return true;
      const store = discord.store("PermissionStore");
      if (typeof store?.can !== "function") return null;
      try {
        return !!store.can(flag, channel);
      } catch {
        return null;
      }
    }
  };
}

// Library/src/queue.js
function retryAfterMs(err) {
  const status = err?.status ?? err?.statusCode;
  if (status !== 429) return null;
  const seconds = Number(err?.body?.retry_after ?? err?.retryAfter ?? 1);
  return Math.max(250, (Number.isFinite(seconds) ? seconds : 1) * 1e3) + 50;
}
function sleep(ms, signal) {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve();
    const id = setTimeout(done, ms);
    function done() {
      clearTimeout(id);
      signal?.removeEventListener?.("abort", done);
      resolve();
    }
    signal?.addEventListener?.("abort", done, { once: true });
  });
}
function createQueue(ctx) {
  return {
    retryAfterMs,
    sleep,
    /**
     * Runs `worker(item, signal)` for each item in order. The worker returns true (done), false (failed) or
     * "skip"; throwing counts as failed, except rate limits, which are waited out and retried. After a cancel,
     * the item in progress still counts if its worker finishes; the rest are left (total - done - failed - skipped).
     *
     * @param {object} [opts]
     * @param {number} [opts.gap=250]       pause between items, clamped to 100-1000 ms
     * @param {number} [opts.retries=4]     rate-limit retries per item
     * @param {(p: {done, failed, skipped, total, current}) => void} [opts.onProgress]
     * @param {(item) => string} [opts.describe]  for log messages
     * @returns {{ cancel(): void, done: Promise<{done, failed, skipped, total, cancelled: boolean}> }}
     */
    run(items, worker, { gap = 250, retries = 4, onProgress, describe = String } = {}) {
      const controller = new AbortController();
      const { signal } = controller;
      const pause = Math.max(100, Math.min(1e3, Number(gap) || 250));
      const removeCancel = ctx.disposer.add(() => controller.abort());
      const p = { done: 0, failed: 0, skipped: 0, total: items.length, current: null };
      const report = () => {
        try {
          onProgress?.({ ...p });
        } catch (e) {
          ctx.bd.Logger.error("Progress callback failed", e);
        }
      };
      const done = (async () => {
        for (let i = 0; i < items.length && !signal.aborted; i++) {
          const item = items[i];
          p.current = item;
          report();
          let result = false;
          let attempted = false;
          for (let attempt = 0; attempt <= retries && !signal.aborted; attempt++) {
            try {
              result = await worker(item, signal);
              attempted = true;
              break;
            } catch (err) {
              const wait = retryAfterMs(err);
              if (wait !== null && attempt < retries) {
                await sleep(wait, signal);
                continue;
              }
              ctx.bd.Logger.error(`Action failed for ${describe(item)}`, err);
              result = false;
              attempted = true;
              break;
            }
          }
          if (result === "skip") p.skipped++;
          else if (result === true) p.done++;
          else if (attempted) p.failed++;
          p.current = null;
          report();
          if (signal.aborted) break;
          if (i < items.length - 1) await sleep(pause, signal);
        }
        const cancelled = signal.aborted;
        if (cancelled) report();
        removeCancel();
        p.current = null;
        return { done: p.done, failed: p.failed, skipped: p.skipped, total: p.total, cancelled };
      })();
      return { cancel: () => controller.abort(), done };
    }
  };
}

// Library/src/hooks.js
function createHooks() {
  return {
    /**
     * Returns `factory()` and recomputes it when any of `stores` change (at most once per `throttle` ms) or
     * when `deps` change. Missing stores are skipped. Re-renders only when the value actually changes.
     */
    useStores(stores, factory, deps = [], { throttle = 0 } = {}) {
      const { useState, useEffect, useRef } = BdApi.React;
      const factoryRef = useRef(factory);
      factoryRef.current = factory;
      const [value, setValue] = useState(() => factory());
      const mounted = useRef(false);
      useEffect(() => {
        if (!mounted.current) {
          mounted.current = true;
          return;
        }
        const next = factoryRef.current();
        setValue((prev) => Object.is(prev, next) ? prev : next);
      }, deps);
      useEffect(() => {
        let timer = null;
        const update = () => {
          timer = null;
          const next = factoryRef.current();
          setValue((prev) => Object.is(prev, next) ? prev : next);
        };
        const onChange = throttle > 0 ? () => {
          if (!timer) timer = setTimeout(update, throttle);
        } : update;
        const live = (stores ?? []).filter((s) => typeof s?.addChangeListener === "function");
        live.forEach((s) => s.addChangeListener(onChange));
        update();
        return () => {
          clearTimeout(timer);
          live.forEach((s) => s.removeChangeListener(onChange));
        };
      }, [throttle, ...stores ?? []]);
      return value;
    },
    /** True once `modal` (from Modals.open) reports the plugin stopped. */
    useModalStopped(modal) {
      const { useState, useEffect } = BdApi.React;
      const [stopped, setStopped] = useState(!!modal?.stopped);
      useEffect(() => modal?.subscribe?.(() => setStopped(true)), [modal]);
      return stopped;
    }
  };
}

// Library/src/theme.js
function createTheme(ctx) {
  const vars = /* @__PURE__ */ new Map();
  const styleId = `${ctx.name}-vars`;
  let registered = false;
  const render = () => {
    BdApi.DOM.removeStyle(styleId);
    if (vars.size === 0) return;
    const body = [...vars].map(([k, v]) => `${k}: ${String(v).replace(/[;{}<>]/g, "")};`).join(" ");
    BdApi.DOM.addStyle(styleId, `:root { ${body} }`);
  };
  return {
    /** Sets `--name` to `value` on :root. */
    setVar(name, value) {
      if (!/^--[\w-]+$/.test(name)) throw new Error(`Not a CSS variable name: ${name}`);
      if (ctx.disposer.disposed) return;
      if (!registered) {
        registered = true;
        ctx.disposer.add(() => {
          vars.clear();
          BdApi.DOM.removeStyle(styleId);
        });
      }
      if (value === null || value === void 0) vars.delete(name);
      else vars.set(name, value);
      render();
    }
  };
}

// Library/src/dom.js
var userIdCache = /* @__PURE__ */ new WeakMap();
function userIdFrom(element) {
  if (!element) return null;
  if (userIdCache.has(element)) return userIdCache.get(element);
  let fiber = null;
  try {
    fiber = BdApi.ReactUtils.getInternalInstance(element);
  } catch {
    fiber = null;
  }
  let id = null;
  for (let i = 0; fiber && i < 40; i++, fiber = fiber.return) {
    const props = fiber.memoizedProps;
    if (props?.user?.id) {
      id = props.user.id;
      break;
    }
    if (typeof props?.userId === "string") {
      id = props.userId;
      break;
    }
  }
  if (id) userIdCache.set(element, id);
  return id;
}
function channelIdFrom(row) {
  return row?.getAttribute?.("data-list-item-id")?.replace("channels___", "") || null;
}
function isOverlayOpen() {
  return !!document.querySelector('[role="dialog"], [role="menu"]');
}
function createDom(ctx) {
  return {
    userIdFrom,
    channelIdFrom,
    isOverlayOpen,
    /**
     * MutationObserver with automatic disconnect. `throttle: "raf"` batches to one call per frame, a number to
     * one call per that many ms. The callback gets no records when throttled.
     */
    observe(target, callback, { throttle = null, ...init } = {}) {
      if (ctx.disposer.disposed || !target) return () => {
      };
      let pending = null;
      const run = (records) => ctx.guard("observer callback", () => callback(records));
      const observer = new MutationObserver((records) => {
        if (!throttle) return run(records);
        if (pending !== null) return;
        pending = throttle === "raf" ? requestAnimationFrame(() => {
          pending = null;
          run([]);
        }) : setTimeout(() => {
          pending = null;
          run([]);
        }, throttle);
      });
      observer.observe(target, { childList: true, subtree: true, ...init });
      return ctx.disposer.add(() => {
        observer.disconnect();
        if (pending !== null) (throttle === "raf" ? cancelAnimationFrame : clearTimeout)(pending);
      });
    }
  };
}

// Library/src/api.js
function scopedBdApi(name) {
  try {
    const bound = new BdApi(name);
    if (bound?.Data && bound?.Logger && bound?.DOM && bound?.Patcher) return bound;
  } catch {
  }
  const log = (level) => (...args) => BdApi.Logger[level]?.(name, ...args);
  return {
    Data: {
      load: (key) => BdApi.Data.load(name, key),
      save: (key, value) => BdApi.Data.save(name, key, value),
      delete: (key) => BdApi.Data.delete(name, key)
    },
    Logger: { error: log("error"), warn: log("warn"), info: log("info"), debug: log("debug"), log: log("log") },
    DOM: {
      addStyle: (id, css) => css === void 0 ? BdApi.DOM.addStyle(name, id) : BdApi.DOM.addStyle(id, css),
      removeStyle: (id = name) => BdApi.DOM.removeStyle(id)
    },
    Patcher: {
      before: (...a) => BdApi.Patcher.before(name, ...a),
      after: (...a) => BdApi.Patcher.after(name, ...a),
      instead: (...a) => BdApi.Patcher.instead(name, ...a),
      unpatchAll: () => BdApi.Patcher.unpatchAll(name)
    }
  };
}
function createApi(meta, shared) {
  const name = String(meta.name);
  const bd = scopedBdApi(name);
  const logError = (what, err) => bd.Logger.error(what, err);
  const disposer = createDisposer(logError);
  let alive = true;
  const ctx = {
    name,
    meta,
    bd,
    disposer,
    /** Runs fn, logging (not throwing) any error under the plugin's name. Returns fn's result or undefined. */
    guard(what, fn) {
      try {
        return fn();
      } catch (e) {
        logError(`Error in ${what}`, e);
        return void 0;
      }
    }
  };
  ctx.discord = createDiscord(shared.discordCache);
  ctx.Notify = createNotify(ctx);
  ctx.Changelog = createChangelog(ctx);
  const api = {
    name,
    /** The library version this API came from. */
    libraryVersion: shared.version,
    /** BdApi scoped to this plugin: bd.Data / bd.DOM / bd.Logger / bd.Patcher need no plugin name. */
    bd,
    get alive() {
      return alive;
    },
    disposer,
    guard: ctx.guard,
    Settings: createSettings(ctx),
    Changelog: ctx.Changelog,
    Notify: ctx.Notify,
    ContextMenu: createContextMenu(ctx),
    Modals: null,
    Discord: ctx.discord,
    Users: createUsers(ctx),
    Permissions: createPermissions(ctx.discord),
    Queue: createQueue(ctx),
    Hooks: createHooks(),
    Theme: createTheme(ctx),
    DOM: createDom(ctx),
    /** Undoes everything this plugin set up through the library. Safe to call more than once. */
    release() {
      if (!alive) return;
      alive = false;
      disposer.dispose();
      try {
        bd.Patcher.unpatchAll();
      } catch (e) {
        logError("Unpatching failed", e);
      }
      try {
        bd.DOM.removeStyle();
      } catch (e) {
        logError("Removing styles failed", e);
      }
      shared.onRelease?.(name, api);
    }
  };
  api.Modals = createModals(ctx);
  return api;
}

// Library/src/index.js
var META_TAG = "wacnsLib";
var WacnsLib = class {
  constructor(meta) {
    this.meta = meta;
    this.alive = false;
    this.consumers = /* @__PURE__ */ new Map();
    this.discordCache = null;
  }
  /** This library's version (from its meta header). */
  get version() {
    return this.meta?.version ?? "0.0.0";
  }
  start() {
    this.alive = true;
    this.discordCache = createDiscordCache();
    BdApi.DOM.addStyle("WacnsLib", tokens_default);
    for (const addon of this.dependents()) {
      const instance = addon.instance;
      if (typeof instance?.onLibraryReady !== "function") continue;
      try {
        instance.onLibraryReady(this);
      } catch (e) {
        BdApi.Logger.error(addon.id ?? addon.name, "onLibraryReady failed", e);
      }
    }
  }
  stop() {
    this.alive = false;
    for (const [name, entry] of [...this.consumers]) {
      try {
        entry.onLost?.();
      } catch (e) {
        BdApi.Logger.error(name, "Handling the library stopping failed", e);
      }
      entry.api.release();
    }
    this.consumers.clear();
    this.discordCache?.clear();
    this.discordCache = null;
    BdApi.DOM.removeStyle("WacnsLib");
  }
  /** Enabled plugins that declare `@wacnsLib` in their meta header. */
  dependents() {
    try {
      return BdApi.Plugins.getAll().filter((p) => p?.[META_TAG] && p.id !== this.meta?.name && BdApi.Plugins.isEnabled(p.id));
    } catch {
      return [];
    }
  }
  /**
   * A plugin asks for its API. `range` is a caret range ("^1.0.0"). Asking again replaces the earlier API.
   * @returns {{ ok: true, api: object } | { ok: false, reason: string, have: string, need: string }}
   */
  request(meta, range, { onLost } = {}) {
    if (!this.alive) return { ok: false, reason: "stopped", have: this.version, need: String(range) };
    if (!meta?.name) return { ok: false, reason: "bad-meta", have: this.version, need: String(range) };
    const check = checkRange(this.version, range);
    if (!check.ok) {
      BdApi.Logger.warn(meta.name, `Needs WacnsLib ${check.need}, found ${check.have} (${check.reason}).`);
      return check;
    }
    this.consumers.get(meta.name)?.api.release();
    const api = createApi(meta, {
      discordCache: this.discordCache,
      version: this.version,
      onRelease: (name, released) => {
        if (this.consumers.get(name)?.api === released) this.consumers.delete(name);
      }
    });
    this.consumers.set(meta.name, { api, onLost });
    return { ok: true, api };
  }
  /** For troubleshooting: version, plugins using the library, and which Discord lookups worked. */
  status() {
    return {
      version: this.version,
      alive: this.alive,
      consumers: [...this.consumers.keys()],
      lookups: this.discordCache?.status() ?? {}
    };
  }
  getSettingsPanel() {
    const s = this.status();
    const missing = Object.entries(s.lookups).filter(([, v]) => v !== "ok").map(([k]) => k);
    const lines = [
      `WacnsLib ${s.version} is the shared library for wacns's plugins. It has no settings of its own.`,
      s.consumers.length ? `Used by: ${s.consumers.join(", ")}.` : "No plugin is using it right now.",
      missing.length ? `Couldn't find in this Discord version: ${missing.join(", ")}.` : "Everything it has looked up in Discord was found."
    ];
    return BdApi.React.createElement(
      "div",
      { className: "wlib-status" },
      lines.map((text, i) => BdApi.React.createElement("p", { key: i }, text))
    );
  }
};
module.exports = module.exports.default;
