import { LibGate } from "wacnslib/gate";
import CHANGELOG from "./changelog.js";
import { findModules, intentions, sectionTypes } from "./discord.js";
import {
    sectionRules, createSortWrapperCache, dropEmptySections, removeLockedItems, withoutDisabledEmojis, withoutLockedSearch,
    filterStickerCategories, withoutPremiumStickers, memoBy
} from "./filters.js";

const DEFAULT_SETTINGS = {
    hideInChat: true,
    hideInReactions: true,
    hideInStatus: true,
    hideUpsells: true,
    hideStickers: true
};

/** What the settings page reports, per feature. */
const FEATURES = {
    grid: "Emoji picker",
    sidebar: "Server list in the emoji picker",
    search: "Nitro section in emoji search",
    stickers: "Sticker picker",
    stickerSearch: "Nitro section in sticker search"
};

/**
 * Hides emojis and stickers you can't use. Runs on WacnsLib; every patch goes through the library's Patcher for this
 * plugin, so stopping the plugin (or the library) removes all of them.
 */
export default class UsableEmojisOnly {
    constructor(meta) {
        this.meta = meta;
        this.gate = new LibGate(this, __WACNSLIB_RANGE__);
        this.lib = null;
        this.status = {};
    }

    start() { this.gate.start(); }
    stop() { this.gate.stop(); }
    onLibraryReady(lib) { this.gate.onLibraryReady(lib); }

    onReady(lib) {
        this.lib = lib;
        this.settings = lib.Settings.load(DEFAULT_SETTINGS);
        this.version = 0; // bumped on every settings change, so cached results are recomputed
        this.modules = findModules();
        this.intent = intentions(this.modules.EmojiIntention);
        this.types = sectionTypes(this.modules.SectionTypes);
        this.status = Object.fromEntries(Object.keys(FEATURES).map(k => [k, "missing"]));

        this.patchEmojiGrid();
        this.patchSidebar();
        this.patchEmojiSearch();
        this.patchStickers();

        const missing = Object.entries(this.status).filter(([, s]) => s !== "on").map(([k]) => FEATURES[k]);
        if (missing.length) lib.bd.Logger.warn(`Not available in this Discord version: ${missing.join(", ")}.`);
        lib.Changelog.showIfUpdated(CHANGELOG);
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
        }
        catch {
            return null; // when unsure, keep the emoji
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
        }
        catch (e) {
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
        const holders = new Map(); // one live-context holder per wrapper key
        const finish = memoBy((grid, rules) => removeLockedItems(dropEmptySections(grid, rules), rules));
        const rules = () => sectionRules(this.types, { hideUpsells: this.settings.hideUpsells });

        // Before: give each section a filter that keeps only usable emojis, ahead of Discord's own sorting.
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
            // Always the current channel and settings; the wrapper itself keeps its identity.
            holder.current = { isUsable: emoji => this.reasonFor(emoji, context) == null, rules: rules() };
            args[0] = { ...props, sortSectionEmojis: wrap(props.sortSectionEmojis, cacheKey, holder) };
        });

        // After: drop sections left empty; if anything greyed out slipped through, remove it from the built grid.
        this.patch("grid", "after", mod, key, (_, args, ret) => {
            if (!ret || !this.activeFor(args[0]?.pickerIntention)) return ret;
            return finish(ret, this.version, rules());
        });
    }

    patchSidebar() {
        const utils = this.modules.EmojiUtils;
        if (!utils) return;
        // Always together with the grid: the side list must lose exactly the sections the grid loses.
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
        if (StickerCategories && getStickerSendability && SENDABLE !== undefined) {
            const [mod, key] = StickerCategories;
            const filter = memoBy((categories, channel) => {
                const user = UserStore?.getCurrentUser?.();
                if (!user) return categories;
                return filterStickerCategories(categories, sticker => {
                    try { return getStickerSendability(sticker, user, channel) === SENDABLE; }
                    catch { return true; } // when unsure, keep the sticker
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
        const bump = () => { this.version++; };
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
                    { type: "switch", id: "hideUpsells", name: "Nitro sections", note: "The \"Get Nitro\" results in emoji and sticker search, and \"boost this server\" sticker prompts. (The sticker ones only while the sticker picker is cleaned up.)" }
                ]
            },
            { type: "custom", id: "status", name: "Status", children: this.statusElement() }
        ], { onChange: { "*": bump }, changelog: CHANGELOG });
    }

    statusElement() {
        const { React } = BdApi;
        const rows = Object.entries(FEATURES).map(([key, label]) => {
            const state = this.status[key];
            const text = state === "on" ? "working" : state === "failed" ? "couldn't be changed" : "not found in this Discord version";
            return React.createElement("li", { key, style: { color: state === "on" ? "var(--text-normal, #dbdee1)" : "var(--text-muted, #949ba4)" } },
                `${state === "on" ? "✓" : "✕"} ${label}: ${text}`);
        });
        return React.createElement("div", { style: { color: "var(--text-normal, #dbdee1)" } },
            React.createElement("ul", { style: { listStyle: "none", padding: 0, margin: "0 0 8px", lineHeight: 1.7 } }, rows),
            React.createElement("p", { style: { color: "var(--text-muted, #949ba4)", margin: 0, fontSize: 13 } },
                "Changes apply the next time you open a picker. Servers with nothing you can use disappear from the picker and its side list together. Emoji packs you pinned are left as Discord shows them. The \":\" suggestions already leave out what you can't use, so they need nothing."));
    }
}
