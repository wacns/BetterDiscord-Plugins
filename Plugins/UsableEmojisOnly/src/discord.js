/**
 * Finds the Discord functions the plugin hooks into. Each lookup is independent and may come back empty after a
 * Discord update: the feature that needs it is then simply off, and the settings page says so.
 *
 * Names like `getEmojiUnavailableReason` are Discord's own; the picker hooks have mangled export names, so they are
 * found by strings in their code (checked against Discord's December 2026 build) and returned as [module, key].
 */

const find = fn => {
    try { return fn() ?? null; }
    catch { return null; }
};

/** [module, exportKey] for a function export whose code contains all `strings`, or null. */
function functionExport(...strings) {
    const { Webpack } = BdApi;
    const found = find(() => Webpack.getModule(Webpack.Filters.byStrings(...strings), { searchExports: true, withKey: true }));
    return Array.isArray(found) && found[0] && typeof found[0][found[1]] === "function" ? found : null;
}

export function findModules() {
    const { Webpack } = BdApi;
    const modules = {};

    // Discord's single source of truth for "can I use this emoji here": getEmojiUnavailableReason returns null when
    // usable, else a reason (Nitro, other server, locked role, ...). getEmojiUnavailableReasons feeds the sidebar.
    modules.EmojiUtils = find(() => Webpack.getByKeys("getEmojiUnavailableReason", "getEmojiUnavailableReasons", "isEmojiDisabled"));

    // The intention enum (chat, reaction, status...). Its numbers differ between Discord builds, so read it at runtime.
    modules.EmojiIntention = find(() => Webpack.getModule(m => m?.CHAT !== undefined && m?.REACTION !== undefined && m?.STATUS !== undefined, { searchExports: true }));

    // The picker's section types (server, favorites, pack, search...). Read at runtime; the names are Discord's.
    modules.SectionTypes = find(() => Webpack.getModule(m => ["GUILD", "PACK", "RECENT", "FAVORITES", "TOP_GUILD_EMOJI", "SEARCH_RESULTS", "PREMIUM_UPSELL"].every(k => m?.[k] !== undefined), { searchExports: true }));

    modules.EmojiStore = find(() => Webpack.getStore("EmojiStore"));
    modules.UserStore = find(() => Webpack.getStore("UserStore"));

    // The hook that builds the emoji picker's grid of sections and rows.
    modules.EmojiGrid = functionExport("isEmojiDisabled", "sortSectionEmojis", "getGroupedCustomEmoji");

    // Stickers: categories for the picker, the picker's search, and Discord's "can I send this sticker" check.
    modules.StickerCategories = functionExport("EMPTY_GUILD_UPSELL", "getPremiumPacks", "stickerFrecencyWithoutFetchingLatest");
    modules.StickerSearch = functionExport("queryStickers", "sendableWithPremium");
    const sendability = find(() => Webpack.getModule(Webpack.Filters.bySource("SENDABLE_WITH_BOOSTED_GUILD", "canUseCustomStickersEverywhere", "getSelfMember"), {
        map: {
            StickerSendability: m => m?.SENDABLE !== undefined && m?.SENDABLE_WITH_PREMIUM !== undefined,
            getStickerSendability: m => typeof m === "function" && String(m).includes("canUseCustomStickersEverywhere")
        }
    }));
    modules.StickerSendability = sendability?.StickerSendability ?? null;
    modules.getStickerSendability = typeof sendability?.getStickerSendability === "function" ? sendability.getStickerSendability : null;

    return modules;
}

/** Section type values: Discord's enum if found, else its names (it is a string enum in current builds). */
export function sectionTypes(SectionTypes) {
    const keys = ["GUILD", "PACK", "RECENT", "FAVORITES", "TOP_GUILD_EMOJI", "SEARCH_RESULTS", "PREMIUM_UPSELL"];
    return Object.fromEntries(keys.map(k => [k, SectionTypes?.[k] ?? k]));
}

/** Intention numbers to use, from Discord's enum, or the values shared by every build we know of. */
export function intentions(EmojiIntention) {
    const known = { REACTION: 0, STATUS: 1, CHAT: 3 };
    const read = key => (typeof EmojiIntention?.[key] === "number" ? EmojiIntention[key] : known[key]);
    return { REACTION: read("REACTION"), STATUS: read("STATUS"), CHAT: read("CHAT") };
}
