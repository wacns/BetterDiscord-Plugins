/**
 * @name UsableEmojisOnly
 * @description Hides the emojis and stickers you can't use (Nitro-only, other servers' or locked ones) from the emoji and sticker pickers, so you only see what you can actually send. It only hides; it never unlocks anything.
 * @version 1.0.0
 * @author wacns
 * @authorId 734136730357071894
 * @website https://github.com/wacns/BetterDiscord-Plugins/tree/main/Plugins/UsableEmojisOnly
 * @source https://raw.githubusercontent.com/wacns/BetterDiscord-Plugins/main/Plugins/UsableEmojisOnly/UsableEmojisOnly.plugin.js
 * @wacnsLib ^1.0.0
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

// Plugins/UsableEmojisOnly/src/index.js
var index_exports = {};
__export(index_exports, {
  default: () => UsableEmojisOnly
});
module.exports = __toCommonJS(index_exports);

// Library/gate/LibGate.js
var LIB = "WacnsLib";
var LIB_URL = "https://github.com/wacns/BetterDiscord-Plugins/tree/main/Library";
var WAIT_MS = 5e3;
var NOTICE_TEXT = {
  "missing": (names) => `${names} ${verb(names)} the WacnsLib library plugin. Download it, put it in your plugins folder and enable it.`,
  "disabled": (names) => `WacnsLib is turned off, so ${names} can't run.`,
  "not-started": (names) => `WacnsLib is on but didn't start, so ${names} can't run. Check WacnsLib in Settings → Plugins for an error.`,
  "too-old": (names, r) => `${names} ${verb(names)} WacnsLib ${r.need.replace("^", "")} or newer, but you have ${r.have}. Update WacnsLib in Settings → Plugins.`,
  "plugin-too-old": (names, r) => `${names} ${names.includes(",") ? "are" : "is"} older than your WacnsLib ${r.have}. Update ${names}.`,
  "start-failed": (names) => `${names} couldn't start. See the console for details, or try updating ${names}.`,
  "other": (names, r) => `${names} couldn't connect to WacnsLib (${r.reason}). See the console for details.`
};
function verb(names) {
  return names.includes(",") ? "need" : "needs";
}
function noticeKey(result) {
  const reason = NOTICE_TEXT[result.reason] ? result.reason : "other";
  if (reason === "too-old") return `${reason}:${result.need}`;
  return reason === "other" ? `other:${result.reason}` : reason;
}
function buttonsFor(result) {
  if (result.reason === "missing") return [{ label: "Get WacnsLib", onClick: () => window.open(LIB_URL, "_blank") }];
  if (result.reason === "disabled") return [{ label: "Enable WacnsLib", onClick: () => BdApi.Plugins.enable(LIB) }];
  return [];
}
var notice = {
  find(key) {
    return document.querySelector(`[data-wacnslib-notice="${CSS.escape(key)}"]`);
  },
  add(result, name) {
    const key = noticeKey(result);
    const existing = this.find(key);
    if (existing) {
      const names = JSON.parse(existing.dataset.names || "[]");
      if (!names.includes(name)) names.push(name);
      this.render(existing, names, result);
      return;
    }
    const el = document.createElement("span");
    el.dataset.wacnslibNotice = key;
    this.render(el, [name], result);
    try {
      const close = BdApi.UI.showNotice(el, { type: result.reason === "missing" || result.reason === "disabled" ? "warning" : "error", buttons: buttonsFor(result) });
      el.wacnslibClose = typeof close === "function" ? close : null;
    } catch (e) {
      BdApi.Logger.error(name, NOTICE_TEXT[result.reason]?.(name, result) ?? result.reason, e);
    }
  },
  render(el, names, result) {
    el.dataset.names = JSON.stringify(names);
    el.dataset.result = JSON.stringify({ reason: result.reason, have: result.have, need: result.need });
    const text = NOTICE_TEXT[result.reason] ?? NOTICE_TEXT.other;
    el.textContent = text(names.join(", "), result);
  },
  remove(name) {
    for (const el of document.querySelectorAll("[data-wacnslib-notice]")) {
      const names = JSON.parse(el.dataset.names || "[]").filter((n) => n !== name);
      if (names.length === 0) {
        try {
          el.wacnslibClose?.();
        } catch {
        }
        el.remove();
        continue;
      }
      this.render(el, names, JSON.parse(el.dataset.result || "{}"));
    }
  }
};
var LibGate = class {
  /**
   * @param {object} plugin  the plugin instance: needs meta, onReady(api); may have onTeardown()
   * @param {string} range   caret range of WacnsLib versions it works with, e.g. "^1.0.0"
   */
  constructor(plugin, range) {
    this.plugin = plugin;
    this.range = range;
    this.api = null;
    this.state = "idle";
    this.problem = null;
    this.timer = null;
  }
  get name() {
    return this.plugin.meta?.name ?? "Plugin";
  }
  start() {
    this.state = "waiting";
    this.problem = null;
    if (!this.tryAcquire()) this.arm();
  }
  /** WacnsLib calls this (through the plugin) when it starts. */
  onLibraryReady(lib) {
    if (this.state === "waiting" || this.state === "blocked") this.tryAcquire(lib);
  }
  stop() {
    clearTimeout(this.timer);
    notice.remove(this.name);
    if (this.state === "ready") this.teardown();
    this.api = null;
    this.problem = null;
    this.state = "idle";
  }
  /** After a while without the library, say why instead of waiting silently. */
  arm() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (this.state === "waiting") this.block(this.classify());
    }, WAIT_MS);
  }
  classify() {
    const lib = BdApi.Plugins.get(LIB);
    if (!lib) return { ok: false, reason: "missing" };
    if (!BdApi.Plugins.isEnabled(LIB)) return { ok: false, reason: "disabled" };
    return { ok: false, reason: "not-started" };
  }
  tryAcquire(lib = BdApi.Plugins.get(LIB)?.instance) {
    if (typeof lib?.request !== "function") return false;
    let result;
    try {
      result = lib.request(this.plugin.meta, this.range, { onLost: () => this.lost() });
    } catch (e) {
      result = { ok: false, reason: "request-failed", have: String(lib.version), need: this.range };
      BdApi.Logger.error(this.name, "Asking WacnsLib for its API failed", e);
    }
    if (result?.reason === "stopped") return false;
    if (!result?.ok) {
      this.block(result ?? { ok: false, reason: "request-failed" });
      return true;
    }
    clearTimeout(this.timer);
    notice.remove(this.name);
    this.problem = null;
    this.api = result.api;
    this.state = "ready";
    try {
      this.plugin.onReady(this.api);
    } catch (e) {
      BdApi.Logger.error(this.name, "Starting failed", e);
      BdApi.UI.showToast(`${this.name} couldn't start. See the console for details.`, { type: "error" });
      this.teardown();
      this.state = "blocked";
      this.problem = { ok: false, reason: "start-failed" };
    }
    return true;
  }
  block(result) {
    notice.remove(this.name);
    this.state = "blocked";
    this.problem = result;
    notice.add(result, this.name);
  }
  /** The library is stopping (disabled, reloaded or updated). Drop everything and wait for it to come back. */
  lost() {
    if (this.state !== "ready") return;
    try {
      this.plugin.onTeardown?.();
    } catch (e) {
      BdApi.Logger.error(this.name, "Stopping failed", e);
    }
    this.api = null;
    this.state = "waiting";
    this.arm();
  }
  teardown() {
    try {
      this.plugin.onTeardown?.();
    } catch (e) {
      BdApi.Logger.error(this.name, "Stopping failed", e);
    }
    try {
      this.api?.release();
    } catch (e) {
      BdApi.Logger.error(this.name, "Releasing WacnsLib failed", e);
    }
    this.api = null;
  }
  /** A settings panel that explains the problem, for while the plugin can't run. */
  panel() {
    const { React } = BdApi;
    const result = this.problem ?? this.classify();
    const text = (NOTICE_TEXT[result.reason] ?? NOTICE_TEXT.other)(this.name, { have: "?", need: this.range, ...result });
    const buttons = buttonsFor(result);
    return React.createElement(
      "div",
      { style: { color: "var(--text-normal, #dbdee1)", lineHeight: 1.4 } },
      React.createElement("p", { style: { marginTop: 0 } }, text),
      buttons.map((b) => React.createElement("button", {
        key: b.label,
        type: "button",
        onClick: b.onClick,
        style: { background: "var(--brand-500, #5865f2)", color: "#fff", border: 0, borderRadius: 4, padding: "6px 14px", cursor: "pointer" }
      }, b.label))
    );
  }
};

// Plugins/UsableEmojisOnly/src/changelog.js
var changelog_default = {
  "1.0.0": [
    {
      title: "First release",
      type: "added",
      items: [
        "Hides emojis you can't use in the emoji picker for messages, reactions and your status, including whole servers with nothing usable.",
        "Hides stickers you can't send in the sticker picker.",
        "Hides the Nitro sections in emoji and sticker search.",
        "Only hides things: it never unlocks Nitro features.",
        "Uses WacnsLib, a small shared library plugin: keep it installed and enabled."
      ]
    }
  ]
};

// Plugins/UsableEmojisOnly/src/discord.js
var find = (fn) => {
  try {
    return fn() ?? null;
  } catch {
    return null;
  }
};
function functionExport(...strings) {
  const { Webpack } = BdApi;
  const found = find(() => Webpack.getModule(Webpack.Filters.byStrings(...strings), { searchExports: true, withKey: true }));
  return Array.isArray(found) && found[0] && typeof found[0][found[1]] === "function" ? found : null;
}
function findModules() {
  const { Webpack } = BdApi;
  const modules = {};
  modules.EmojiUtils = find(() => Webpack.getByKeys("getEmojiUnavailableReason", "getEmojiUnavailableReasons", "isEmojiDisabled"));
  modules.EmojiIntention = find(() => Webpack.getModule((m) => m?.CHAT !== void 0 && m?.REACTION !== void 0 && m?.STATUS !== void 0, { searchExports: true }));
  modules.SectionTypes = find(() => Webpack.getModule((m) => ["GUILD", "PACK", "RECENT", "FAVORITES", "TOP_GUILD_EMOJI", "SEARCH_RESULTS", "PREMIUM_UPSELL"].every((k) => m?.[k] !== void 0), { searchExports: true }));
  modules.EmojiStore = find(() => Webpack.getStore("EmojiStore"));
  modules.UserStore = find(() => Webpack.getStore("UserStore"));
  modules.EmojiGrid = functionExport("isEmojiDisabled", "sortSectionEmojis", "getGroupedCustomEmoji");
  modules.StickerCategories = functionExport("EMPTY_GUILD_UPSELL", "getPremiumPacks", "stickerFrecencyWithoutFetchingLatest");
  modules.StickerSearch = functionExport("queryStickers", "sendableWithPremium");
  const sendability = find(() => Webpack.getModule(Webpack.Filters.bySource("SENDABLE_WITH_BOOSTED_GUILD", "canUseCustomStickersEverywhere", "getSelfMember"), {
    map: {
      StickerSendability: (m) => m?.SENDABLE !== void 0 && m?.SENDABLE_WITH_PREMIUM !== void 0,
      getStickerSendability: (m) => typeof m === "function" && String(m).includes("canUseCustomStickersEverywhere")
    }
  }));
  modules.StickerSendability = sendability?.StickerSendability ?? null;
  modules.getStickerSendability = typeof sendability?.getStickerSendability === "function" ? sendability.getStickerSendability : null;
  return modules;
}
function sectionTypes(SectionTypes) {
  const keys = ["GUILD", "PACK", "RECENT", "FAVORITES", "TOP_GUILD_EMOJI", "SEARCH_RESULTS", "PREMIUM_UPSELL"];
  return Object.fromEntries(keys.map((k) => [k, SectionTypes?.[k] ?? k]));
}
function intentions(EmojiIntention) {
  const known = { REACTION: 0, STATUS: 1, CHAT: 3 };
  const read = (key) => typeof EmojiIntention?.[key] === "number" ? EmojiIntention[key] : known[key];
  return { REACTION: read("REACTION"), STATUS: read("STATUS"), CHAT: read("CHAT") };
}

// Plugins/UsableEmojisOnly/src/filters.js
function sectionRules(types, { hideUpsells = true } = {}) {
  const droppable = /* @__PURE__ */ new Set([types.GUILD, types.TOP_GUILD_EMOJI, types.FAVORITES]);
  if (hideUpsells) droppable.add(types.PREMIUM_UPSELL);
  return {
    /** Whether to remove unusable emojis from this section at all. */
    filters: (section) => section?.type !== types.PACK && (hideUpsells || section?.type !== types.PREMIUM_UPSELL),
    /** Whether this section may disappear when nothing is left in it. */
    droppable: (section) => droppable.has(section?.type)
  };
}
function createSortWrapperCache() {
  const byOriginal = /* @__PURE__ */ new WeakMap();
  const NO_SORT = {};
  return function wrap(original, key, holder) {
    const owner = typeof original === "function" ? original : NO_SORT;
    let byKey = byOriginal.get(owner);
    if (!byKey) byOriginal.set(owner, byKey = /* @__PURE__ */ new Map());
    let wrapper = byKey.get(key);
    if (!wrapper) {
      wrapper = function usableOnly(emojis, section) {
        const sorted = typeof original === "function" ? original.call(this, emojis, section) : emojis;
        const { isUsable, rules } = holder.current ?? {};
        if (!Array.isArray(sorted) || !isUsable || rules && !rules.filters(section)) return sorted;
        return sorted.filter(isUsable);
      };
      byKey.set(key, wrapper);
    }
    return wrapper;
  };
}
function dropEmptySections(grid, rules) {
  const descriptors = grid?.sectionDescriptors;
  const rows = grid?.rowCountBySection;
  if (!Array.isArray(descriptors) || !Array.isArray(rows) || descriptors.length !== rows.length) return grid;
  const keep = descriptors.map((d, i) => !(rows[i] === 0 && (d?.count ?? 0) === 0 && rules.droppable(d)));
  if (keep.every(Boolean)) return grid;
  return {
    ...grid,
    sectionDescriptors: descriptors.filter((_, i) => keep[i]),
    rowCountBySection: rows.filter((_, i) => keep[i])
  };
}
var isDisabledEmoji = (item) => !!item && item.type !== 1 && item.isDisabled === true;
function gridHasLockedItems(grid, rules) {
  const { emojiGrid, rowCountBySection, sectionDescriptors } = grid ?? {};
  if (!Array.isArray(emojiGrid) || !Array.isArray(rowCountBySection) || !Array.isArray(sectionDescriptors)) return false;
  let cursor = 0;
  for (let s = 0; s < rowCountBySection.length; s++) {
    const rows = emojiGrid.slice(cursor, cursor += rowCountBySection[s]);
    if (rules.filters(sectionDescriptors[s]) && rows.some((row) => Array.isArray(row) && row.some(isDisabledEmoji))) return true;
  }
  return false;
}
function removeLockedItems(grid, rules) {
  if (!gridHasLockedItems(grid, rules)) return grid;
  const { emojiGrid, rowCountBySection, sectionDescriptors } = grid;
  const newGrid = [];
  const newRowCounts = [];
  const newDescriptors = [];
  let rowCursor = 0;
  for (let s = 0; s < rowCountBySection.length; s++) {
    const sectionRows = emojiGrid.slice(rowCursor, rowCursor + rowCountBySection[s]);
    rowCursor += rowCountBySection[s];
    const descriptor = sectionDescriptors[s];
    if (!rules.filters(descriptor) || sectionRows.length === 0) {
      newDescriptors.push(descriptor);
      newRowCounts.push(sectionRows.length);
      newGrid.push(...sectionRows);
      continue;
    }
    const usable = sectionRows.reduce((n, row) => n + row.filter((item) => item?.type !== 1 && !isDisabledEmoji(item)).length, 0);
    const removed = sectionRows.reduce((n, row) => n + row.filter(isDisabledEmoji).length, 0);
    const kept = sectionRows.map((row) => row.filter((item) => !isDisabledEmoji(item) && (item?.type !== 1 || usable > 0))).filter((row) => row.length > 0);
    const count = Math.max(0, (descriptor?.count ?? 0) - removed);
    if (usable === 0 && rules.droppable(descriptor)) continue;
    newDescriptors.push(descriptor && typeof descriptor === "object" ? { ...descriptor, count: usable === 0 ? 0 : count } : descriptor);
    newRowCounts.push(kept.length);
    newGrid.push(...kept);
  }
  const renumbered = newGrid.map((row, rowIndex) => row.map((item, columnIndex) => ({
    ...item,
    rowIndex,
    visibleRowIndex: rowIndex,
    columnIndex
  })));
  return {
    ...grid,
    emojiGrid: renumbered,
    rowCountBySection: newRowCounts,
    sectionDescriptors: newDescriptors,
    columnCounts: Array.isArray(grid.columnCounts) ? renumbered.map((row) => row.length) : grid.columnCounts
  };
}
function withoutDisabledEmojis(result) {
  if (!result || !Array.isArray(result.emojisUnfiltered) || !(result.emojisDisabled instanceof Set)) return result;
  if (result.emojisDisabled.size === 0) return result;
  const usable = result.emojisUnfiltered.filter((e) => e?.id == null || !result.emojisDisabled.has(e.id));
  return usable.length === result.emojisUnfiltered.length ? result : { ...result, emojisUnfiltered: usable };
}
function withoutLockedSearch(result) {
  if (!result || !Array.isArray(result.locked) || result.locked.length === 0) return result;
  return { ...result, locked: [] };
}
function filterStickerCategories(categories, isSendable, { keepUpsells = false } = {}) {
  if (!Array.isArray(categories)) return categories;
  let changed = false;
  const out = [];
  for (const category of categories) {
    if (category?.type === "EMPTY_GUILD_UPSELL") {
      if (keepUpsells) out.push(category);
      else changed = true;
      continue;
    }
    if (!Array.isArray(category?.stickers)) {
      out.push(category);
      continue;
    }
    const stickers = category.stickers.filter(isSendable);
    if (stickers.length !== category.stickers.length) changed = true;
    if (stickers.length === 0) continue;
    out.push(stickers.length === category.stickers.length ? category : { ...category, stickers });
  }
  return changed ? out : categories;
}
function withoutPremiumStickers(result) {
  if (!result || !Array.isArray(result.sendableWithPremium) || result.sendableWithPremium.length === 0) return result;
  return { ...result, sendableWithPremium: [] };
}
function memoBy(fn) {
  const cache = /* @__PURE__ */ new WeakMap();
  return (source, version, ...rest) => {
    if (!source || typeof source !== "object") return fn(source, ...rest);
    const hit = cache.get(source);
    if (hit && hit.version === version) return hit.value;
    const value = fn(source, ...rest);
    cache.set(source, { version, value });
    return value;
  };
}

// Plugins/UsableEmojisOnly/src/index.js
var DEFAULT_SETTINGS = {
  hideInChat: true,
  hideInReactions: true,
  hideInStatus: true,
  hideUpsells: true,
  hideStickers: true
};
var FEATURES = {
  grid: "Emoji picker",
  sidebar: "Server list in the emoji picker",
  search: "Nitro section in emoji search",
  stickers: "Sticker picker",
  stickerSearch: "Nitro section in sticker search"
};
var UsableEmojisOnly = class {
  constructor(meta) {
    this.meta = meta;
    this.gate = new LibGate(this, "^1.0.0");
    this.lib = null;
    this.status = {};
  }
  start() {
    this.gate.start();
  }
  stop() {
    this.gate.stop();
  }
  onLibraryReady(lib) {
    this.gate.onLibraryReady(lib);
  }
  onReady(lib) {
    this.lib = lib;
    this.settings = lib.Settings.load(DEFAULT_SETTINGS);
    this.version = 0;
    this.modules = findModules();
    this.intent = intentions(this.modules.EmojiIntention);
    this.types = sectionTypes(this.modules.SectionTypes);
    this.status = Object.fromEntries(Object.keys(FEATURES).map((k) => [k, "missing"]));
    this.patchEmojiGrid();
    this.patchSidebar();
    this.patchEmojiSearch();
    this.patchStickers();
    const missing = Object.entries(this.status).filter(([, s]) => s !== "on").map(([k]) => FEATURES[k]);
    if (missing.length) lib.bd.Logger.warn(`Not available in this Discord version: ${missing.join(", ")}.`);
    lib.Changelog.showIfUpdated(changelog_default);
  }
  onTeardown() {
    this.lib = null;
    this.modules = null;
  }
  /* ---------- which pickers are affected ---------- */
  /** Whether to hide things for this picker intention (chat, reactions or status), per the settings. */
  activeFor(intention) {
    const s = this.settings;
    if (!s) return false;
    const { CHAT, REACTION, STATUS } = this.intent;
    if (intention === CHAT) return s.hideInChat;
    if (intention === REACTION) return s.hideInReactions;
    if (intention === STATUS) return s.hideInStatus;
    return false;
  }
  /** Discord's own verdict for one emoji; null means usable. Never changed, only read. */
  reasonFor(emoji, { channel, guildId, intention, bypassPremiumEmojiEntitlement }) {
    try {
      return this.modules.EmojiUtils.getEmojiUnavailableReason({
        emoji,
        channel,
        guildId: guildId ?? channel?.getGuildId?.() ?? channel?.guild_id,
        intention,
        bypassPremiumEmojiEntitlement
      });
    } catch {
      return null;
    }
  }
  /* ---------- patches ---------- */
  /**
   * Patches `obj[key]` and checks it took: BetterDiscord replaces the function the first time anything patches it,
   * and later patches (ours or other plugins') join that same wrapper, which carries __originalFunction.
   * A feature counts as "on" when any of its patches took, "failed" when the export couldn't be replaced.
   */
  patch(feature, kind, obj, key, callback) {
    const before = obj?.[key];
    if (typeof before !== "function") return false;
    let unpatch = null;
    try {
      unpatch = this.lib.bd.Patcher[kind](obj, key, (...args) => this.lib?.guard(`${FEATURES[feature]} patch`, () => callback(...args)));
    } catch (e) {
      this.lib.bd.Logger.error(`Couldn't patch the ${FEATURES[feature]}`, e);
    }
    const took = typeof unpatch === "function" && (obj[key] !== before || typeof obj[key]?.__originalFunction === "function");
    if (took) this.status[feature] = "on";
    else if (this.status[feature] !== "on") this.status[feature] = "failed";
    return took;
  }
  patchEmojiGrid() {
    const found = this.modules.EmojiGrid;
    if (!found || !this.modules.EmojiUtils) return;
    const [mod, key] = found;
    const wrap = createSortWrapperCache();
    const holders = /* @__PURE__ */ new Map();
    const finish = memoBy((grid, rules2) => removeLockedItems(dropEmptySections(grid, rules2), rules2));
    const rules = () => sectionRules(this.types, { hideUpsells: this.settings.hideUpsells });
    this.patch("grid", "before", mod, key, (_, args) => {
      const props = args[0];
      if (!props || typeof props !== "object" || !this.activeFor(props.pickerIntention)) return;
      const cacheKey = `${this.version}|${props.pickerIntention}|${props.bypassPremiumEmojiEntitlement ? 1 : 0}`;
      let holder = holders.get(cacheKey);
      if (!holder) holders.set(cacheKey, holder = { current: null });
      const context = {
        channel: props.channel,
        guildId: props.fallbackGuildId,
        intention: props.pickerIntention,
        bypassPremiumEmojiEntitlement: props.bypassPremiumEmojiEntitlement
      };
      holder.current = { isUsable: (emoji) => this.reasonFor(emoji, context) == null, rules: rules() };
      args[0] = { ...props, sortSectionEmojis: wrap(props.sortSectionEmojis, cacheKey, holder) };
    });
    this.patch("grid", "after", mod, key, (_, args, ret) => {
      if (!ret || !this.activeFor(args[0]?.pickerIntention)) return ret;
      return finish(ret, this.version, rules());
    });
  }
  patchSidebar() {
    const utils = this.modules.EmojiUtils;
    if (!utils) return;
    this.patch("sidebar", "after", utils, "getEmojiUnavailableReasons", (_, args, ret) => {
      if (!this.activeFor(args[0]?.intention)) return ret;
      return withoutDisabledEmojis(ret);
    });
  }
  patchEmojiSearch() {
    const store = this.modules.EmojiStore;
    if (!store) return;
    this.patch("search", "after", store, "searchWithoutFetchingLatest", (_, args, ret) => {
      if (!this.settings.hideUpsells || !this.activeFor(args[0]?.intention)) return ret;
      return withoutLockedSearch(ret);
    });
  }
  patchStickers() {
    const { StickerCategories, StickerSearch, getStickerSendability, StickerSendability, UserStore } = this.modules;
    const SENDABLE = StickerSendability?.SENDABLE;
    if (StickerCategories && getStickerSendability && SENDABLE !== void 0) {
      const [mod, key] = StickerCategories;
      const filter = memoBy((categories, channel) => {
        const user = UserStore?.getCurrentUser?.();
        if (!user) return categories;
        return filterStickerCategories(categories, (sticker) => {
          try {
            return getStickerSendability(sticker, user, channel) === SENDABLE;
          } catch {
            return true;
          }
        }, { keepUpsells: !this.settings.hideUpsells });
      });
      this.patch("stickers", "after", mod, key, (_, args, ret) => {
        if (!this.settings.hideStickers) return ret;
        return filter(ret, this.version, args[0]);
      });
    }
    if (StickerSearch) {
      const [mod, key] = StickerSearch;
      this.patch("stickerSearch", "after", mod, key, (_, args, ret) => {
        if (!this.settings.hideStickers || !this.settings.hideUpsells) return ret;
        return withoutPremiumStickers(ret);
      });
    }
  }
  /* ---------- settings ---------- */
  getSettingsPanel() {
    if (!this.lib) return this.gate.panel();
    const bump = () => {
      this.version++;
    };
    return this.lib.Settings.panel(this.settings, [
      {
        type: "category",
        id: "where",
        name: "Where to hide what you can't use",
        collapsible: false,
        shown: true,
        settings: [
          { type: "switch", id: "hideInChat", name: "Emoji picker for messages" },
          { type: "switch", id: "hideInReactions", name: "Emoji picker for reactions" },
          { type: "switch", id: "hideInStatus", name: "Emoji picker for your custom status" },
          { type: "switch", id: "hideStickers", name: "Sticker picker", note: "Hides stickers from other servers or packs you can't send." }
        ]
      },
      {
        type: "category",
        id: "extras",
        name: "Also hide",
        collapsible: false,
        shown: true,
        settings: [
          { type: "switch", id: "hideUpsells", name: "Nitro sections", note: 'The "Get Nitro" results in emoji and sticker search, and "boost this server" sticker prompts. (The sticker ones only while the sticker picker is cleaned up.)' }
        ]
      },
      { type: "custom", id: "status", name: "Status", children: this.statusElement() }
    ], { onChange: { "*": bump }, changelog: changelog_default });
  }
  statusElement() {
    const { React } = BdApi;
    const rows = Object.entries(FEATURES).map(([key, label]) => {
      const state = this.status[key];
      const text = state === "on" ? "working" : state === "failed" ? "couldn't be changed" : "not found in this Discord version";
      return React.createElement(
        "li",
        { key, style: { color: state === "on" ? "var(--text-normal, #dbdee1)" : "var(--text-muted, #949ba4)" } },
        `${state === "on" ? "✓" : "✕"} ${label}: ${text}`
      );
    });
    return React.createElement(
      "div",
      { style: { color: "var(--text-normal, #dbdee1)" } },
      React.createElement("ul", { style: { listStyle: "none", padding: 0, margin: "0 0 8px", lineHeight: 1.7 } }, rows),
      React.createElement(
        "p",
        { style: { color: "var(--text-muted, #949ba4)", margin: 0, fontSize: 13 } },
        `Changes apply the next time you open a picker. Servers with nothing you can use disappear from the picker and its side list together. Emoji packs you pinned are left as Discord shows them. The ":" suggestions already leave out what you can't use, so they need nothing.`
      )
    );
  }
};
module.exports = module.exports.default;
