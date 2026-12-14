// End to end: the built UsableEmojisOnly and WacnsLib plugin files inside a fake BetterDiscord, against fake Discord
// modules shaped like Discord's December 2026 picker code (same names, arguments and return shapes).
// `npm test` at the repository root builds everything first.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PLUGIN_CODE = fs.readFileSync(path.join(root, "UsableEmojisOnly.plugin.js"), "utf8");
const LIB_CODE = fs.readFileSync(path.join(root, "..", "..", "Library", "0WacnsLib.plugin.js"), "utf8");

const INTENT = { REACTION: 0, STATUS: 1, COMMUNITY_CONTENT: 2, CHAT: 3 };
const REASON = { DISALLOW_EXTERNAL: 0, GUILD_SUBSCRIPTION_UNAVAILABLE: 1, PREMIUM_LOCKED: 2, ROLE_SUBSCRIPTION_LOCKED: 4 };
const DISABLED = new Set([REASON.PREMIUM_LOCKED, REASON.ROLE_SUBSCRIPTION_LOCKED, REASON.GUILD_SUBSCRIPTION_UNAVAILABLE]);

/** Builds a fake Discord: emojis carry the reason Discord would give for them (null = usable). */
function fakeDiscord({ patchable = true } = {}) {
    const reasonOf = ({ emoji, intention }) => (intention === INTENT.STATUS && emoji.statusLocked ? REASON.PREMIUM_LOCKED : emoji.reason ?? null);
    const EmojiUtils = {
        getEmojiUnavailableReason: o => reasonOf(o),
        isEmojiDisabled: o => DISABLED.has(reasonOf(o)),
        getEmojiUnavailableReasons({ categoryEmojis, intention }) {
            const disabled = new Set(categoryEmojis.filter(emoji => DISABLED.has(reasonOf({ emoji, intention }))).map(x => x.id));
            return { emojisDisabled: disabled, emojisUnfiltered: categoryEmojis.filter(emoji => reasonOf({ emoji, intention }) !== REASON.DISALLOW_EXTERNAL), emojisPremiumLockedCount: disabled.size };
        }
    };
    const guilds = [
        { id: "own", emojis: [{ id: "o1" }, { id: "o2" }] },
        { id: "nitro-server", emojis: Array.from({ length: 30 }, (_, i) => ({ id: `n${i}`, reason: REASON.PREMIUM_LOCKED })) },
        { id: "mixed", emojis: [{ id: "m1" }, { id: "m2", reason: REASON.ROLE_SUBSCRIPTION_LOCKED }, { id: "m3" }] },
        { id: "external-only", emojis: [{ id: "x1", reason: REASON.DISALLOW_EXTERNAL }] },
        { id: "status-only", emojis: [{ id: "s1", statusLocked: true }] }
    ];
    const recent = [{ id: "n1", reason: REASON.PREMIUM_LOCKED }];
    const favorites = [{ id: "n2", reason: REASON.PREMIUM_LOCKED }, { id: "o1" }];
    const pinnedPack = { id: "p1", emojis: [{ id: "pk1", reason: REASON.PREMIUM_LOCKED }] };
    const FILTERED = new Set([REASON.DISALLOW_EXTERNAL]);
    // Mirrors Discord's grid builder (chunk 484333 "wu", Dec 2026): sections in Discord's order; each goes through
    // sortSectionEmojis, then usable first and greyed-out last, 3 per row, a Nitro-locked server cut to 3 rows behind a
    // "show more" button. Server sections are skipped when Discord's own filter leaves nothing; Recent is always added;
    // Favorites only when not empty; pinned packs as they are; search gives SEARCH_RESULTS and PREMIUM_UPSELL.
    const EmojiGridModule = {
        wu(o) {
            /* isEmojiDisabled sortSectionEmojis getGroupedCustomEmoji */
            const emojiGrid = [], rowCountBySection = [], sectionDescriptors = [];
            const add = (list, descriptor) => {
                const m = o.sortSectionEmojis?.(list, descriptor) ?? list;
                const usable = m.filter(emoji => !EmojiUtils.isEmojiDisabled({ emoji, intention: o.pickerIntention }));
                const locked = m.filter(emoji => EmojiUtils.isEmojiDisabled({ emoji, intention: o.pickerIntention }));
                let items = [...usable, ...locked].map(emoji => ({ type: 0, emoji, isDisabled: locked.includes(emoji) }));
                const cut = items.length > 9 && descriptor.isNitroLocked;
                if (cut) items = [...items.slice(0, 8), { type: 1 }];
                const rows = [];
                for (let i = 0; i < items.length; i += 3) rows.push(items.slice(i, i + 3));
                const collapsed = o.collapsedSections?.has(descriptor.sectionId);
                sectionDescriptors.push({ ...descriptor, count: m.length });
                rowCountBySection.push(collapsed ? 0 : rows.length);
                if (!collapsed) emojiGrid.push(...rows);
            };
            if (o.emojiSearchResults) {
                const r = o.emojiSearchResults;
                if (r.unlocked.length) add(r.unlocked, { type: "SEARCH_RESULTS", sectionId: "SEARCH_RESULTS" });
                if (r.locked.length) add(r.locked, { type: "PREMIUM_UPSELL", sectionId: "PREMIUM_UPSELL", isNitroLocked: true });
            }
            else {
                add(recent, { type: "RECENT", sectionId: "RECENT" });
                const fav = favorites.filter(emoji => !FILTERED.has(reasonOf({ emoji, intention: o.pickerIntention })));
                if (fav.length) add(fav, { type: "FAVORITES", sectionId: "FAVORITES" });
                add(pinnedPack.emojis, { type: "PACK", sectionId: "pack:p1", isNitroLocked: true });
                for (const g of guilds) {
                    const list = g.emojis.filter(emoji => !FILTERED.has(reasonOf({ emoji, intention: o.pickerIntention })));
                    if (!list.length) continue;
                    add(list, { type: "GUILD", sectionId: g.id, guild: { id: g.id }, isNitroLocked: list.every(emoji => EmojiUtils.isEmojiDisabled({ emoji, intention: o.pickerIntention })) });
                }
            }
            return { emojiGrid, rowCountBySection, sectionDescriptors, columnCounts: emojiGrid.map(r => r.length) };
        }
    };
    // Mirrors the side list (chunk 822123 "ss" plus pinned packs): Recent and Favorites when not empty, pinned packs
    // as they are, then servers with something left in emojisUnfiltered.
    const sideList = intention => {
        const c = list => EmojiUtils.getEmojiUnavailableReasons({ categoryEmojis: list, intention }).emojisUnfiltered;
        const out = [];
        if (c(recent).length) out.push("RECENT");
        if (c(favorites).length) out.push("FAVORITES");
        out.push("pack:p1");
        for (const g of guilds) if (c(g.emojis).length) out.push(g.id);
        return out;
    };
    const stickers = [{ id: "st1", ok: true }, { id: "st2" }, { id: "st3", ok: true }];
    const StickerCategoriesModule = {
        pD(channel) {
            /* EMPTY_GUILD_UPSELL getPremiumPacks stickerFrecencyWithoutFetchingLatest */
            return [{ type: "FAVORITE", stickers }, { type: "GUILD", id: "g2", stickers: [stickers[1]] }, { type: "EMPTY_GUILD_UPSELL", id: "g3" }];
        }
    };
    const StickerSearchModule = { y(q) { /* queryStickers sendableWithPremium */ return { sendable: [stickers[0]], sendableWithPremium: [stickers[1]] }; } };
    const StickerSendability = { SENDABLE: 0, SENDABLE_WITH_PREMIUM: 1, NONSENDABLE: 2 };
    const getStickerSendability = function (sticker) { /* canUseCustomStickersEverywhere */ return sticker.ok ? 0 : 1; };
    const sendabilitySource = "SENDABLE_WITH_BOOSTED_GUILD canUseCustomStickersEverywhere getSelfMember";
    const EmojiStore = {
        searchWithoutFetchingLatest: o => ({ unlocked: [{ id: "o1" }], locked: [{ id: "n1" }] })
    };
    if (!patchable) Object.freeze(EmojiGridModule);
    return {
        EmojiUtils, EmojiGridModule, sideList, StickerCategoriesModule, StickerSearchModule, StickerSendability, getStickerSendability, EmojiStore,
        modules: [
            { exports: EmojiUtils },
            { exports: { EmojiIntention: INTENT } },
            { exports: { s: { GUILD: "GUILD", UNICODE: "UNICODE", RECENT: "RECENT", CUSTOM: "CUSTOM", PACK: "PACK", SEARCH_RESULTS: "SEARCH_RESULTS", FAVORITES: "FAVORITES", TOP_GUILD_EMOJI: "TOP_GUILD_EMOJI", PREMIUM_UPSELL: "PREMIUM_UPSELL", SUGGESTED: "SUGGESTED" } } },
            { exports: EmojiGridModule },
            { exports: StickerCategoriesModule },
            { exports: StickerSearchModule },
            { exports: { Ux: StickerSendability, W$: getStickerSendability }, source: sendabilitySource }
        ]
    };
}

function setup(opts = {}) {
    const dom = new JSDOM("<!DOCTYPE html><body></body>");
    Object.assign(globalThis, { window: dom.window, document: dom.window.document, CSS: dom.window.CSS ?? { escape: s => s } });
    const d = fakeDiscord(opts);
    const log = [], data = {}, patches = [], addons = new Map();

    // Works like BetterDiscord's Patcher: the first patch on a function replaces it with one wrapper (carrying
    // __originalFunction); later patches, from this plugin or others, join that wrapper as children.
    const proxies = new Map(); // "obj|key" -> { obj, key, original, proxy, children: [] }
    const objIds = new WeakMap();
    let nextObj = 1;
    const slot = (obj, key) => `${objIds.get(obj) ?? (objIds.set(obj, nextObj), nextObj++)}|${key}`;
    const Patcher = name => ({
        before(obj, key, cb) { return addPatch(name, obj, key, { before: cb }); },
        after(obj, key, cb) { return addPatch(name, obj, key, { after: cb }); },
        unpatchAll() { for (const p of patches.filter(p => p.name === name).reverse()) p.undo(); }
    });
    function addPatch(name, obj, key, child) {
        const id = slot(obj, key);
        let entry = proxies.get(id);
        if (!entry) {
            const original = obj[key];
            entry = { obj, key, original, children: [] };
            entry.proxy = function (...args) {
                for (const c of entry.children) if (c.before) c.before(this, args);
                let ret = entry.original.apply(this, args);
                for (const c of entry.children) if (c.after) { const r = c.after(this, args, ret); if (r !== undefined) ret = r; }
                return ret;
            };
            entry.proxy.__originalFunction = original;
            entry.proxy.toString = () => original.toString(); // as BetterDiscord does, so code searches still match
            try { obj[key] = entry.proxy; } catch { /* read-only export: the patch silently does nothing */ }
            proxies.set(id, entry);
        }
        entry.children.push(child);
        const record = {
            name,
            undo: () => {
                entry.children.splice(entry.children.indexOf(child), 1);
                if (!entry.children.length) { if (obj[key] === entry.proxy) obj[key] = entry.original; proxies.delete(id); }
                patches.splice(patches.indexOf(record), 1);
            }
        };
        patches.push(record);
        return record.undo;
    }
    const scoped = name => ({
        Data: { load: k => data[name]?.[k], save: (k, v) => { (data[name] ??= {})[k] = v; } },
        Logger: Object.fromEntries(["error", "warn", "info", "log"].map(l => [l, (...a) => log.push([l, name, ...a])])),
        DOM: { addStyle: () => {}, removeStyle: () => {} },
        Patcher: Patcher(name)
    });
    class BdApi { constructor(name) { Object.assign(this, scoped(name)); } }
    const byStrings = (...s) => fn => typeof fn === "function" && s.every(x => String(fn).includes(x));
    Object.assign(BdApi, {
        React: { createElement: (type, props, ...children) => ({ type, props: { ...props, children } }) },
        Components: {},
        Logger: Object.fromEntries(["error", "warn", "info", "log"].map(l => [l, (n, ...a) => log.push([l, n, ...a])])),
        DOM: { addStyle: () => {}, removeStyle: () => {} },
        UI: { showToast: () => {}, showNotice: () => () => {}, showChangelogModal: () => {}, buildSettingsPanel: o => o },
        ContextMenu: { patch: () => () => {}, buildItem: i => i, buildMenu: i => i },
        Plugins: { get: id => addons.get(id), getAll: () => [...addons.values()], isEnabled: id => !!addons.get(id)?.enabled, enable: () => {} },
        Webpack: {
            Filters: { byStrings, bySource: (...s) => m => s.every(x => (m.source ?? "").includes(x)) },
            getStore: n => ({ EmojiStore: d.EmojiStore, UserStore: { getCurrentUser: () => ({ id: "me" }) } })[n] ?? null,
            getByKeys: (...keys) => d.modules.map(m => m.exports).find(x => keys.every(k => k in x)) ?? null,
            getModule(filter, o = {}) {
                for (const m of d.modules) {
                    if (o.map) {
                        if (!filter(m)) continue;
                        return Object.fromEntries(Object.entries(o.map).map(([k, f]) => [k, Object.values(m.exports).find(v => f(v))]));
                    }
                    if (filter.length === 1 && String(filter).includes("source")) { if (filter(m)) return m.exports; continue; }
                    if (o.searchExports) {
                        for (const [key, value] of Object.entries(m.exports)) {
                            if (filter(value)) return o.withKey ? [m.exports, key] : value;
                        }
                    }
                    else if (filter(m.exports)) return m.exports;
                }
                return null;
            }
        }
    });
    globalThis.BdApi = BdApi;
    const load = (id, code, extra) => {
        const module = { exports: {} };
        new Function("module", "exports", "require", code)(module, module.exports, () => ({}));
        const addon = { id, name: id, enabled: true, ...extra };
        addon.instance = new module.exports(addon);
        addons.set(id, addon);
        return addon;
    };
    if (opts.preloadedPatch) new BdApi("OtherPlugin").Patcher.after(d.EmojiGridModule, "wu", () => undefined);
    const lib = load("WacnsLib", LIB_CODE, { version: "1.0.0" });
    const plugin = load("UsableEmojisOnly", PLUGIN_CODE, { version: "1.0.0", wacnsLib: "^1.0.0" });
    lib.instance.start();
    plugin.instance.start();
    return { d, lib, plugin, log, data, patches };
}

const ids = grid => grid.emojiGrid.flat().map(i => i.emoji?.id ?? "[more]");
const sectionIds = grid => grid.sectionDescriptors.map(s => s.sectionId);

test("chat picker: locked emojis and all-locked servers are gone; the side list matches the grid", () => {
    const { d, plugin, lib } = setup();
    const before = d.EmojiGridModule.wu.__originalFunction({ pickerIntention: INTENT.CHAT });
    assert.ok(ids(before).includes("n0"), "Discord on its own greys them out");
    const grid = d.EmojiGridModule.wu({ pickerIntention: INTENT.CHAT, channel: { id: "c" } });
    assert.deepEqual(ids(grid), ["o1", "pk1", "o1", "o2", "m1", "m3", "s1"]);
    assert.deepEqual(sectionIds(grid), ["RECENT", "FAVORITES", "pack:p1", "own", "mixed", "status-only"]);
    assert.deepEqual(grid.sectionDescriptors.map(s => s.count), [0, 1, 1, 2, 2, 1]);
    // Recent stays in the grid (Discord always keeps it) and is the one entry the side list doesn't have, exactly as
    // Discord does it on its own; everything else lines up one to one.
    assert.deepEqual(d.sideList(INTENT.CHAT), ["FAVORITES", "pack:p1", "own", "mixed", "status-only"]);
    assert.deepEqual(sectionIds(grid).filter(id => id !== "RECENT"), d.sideList(INTENT.CHAT));
    assert.equal(grid.emojiGrid.flat().some(i => i.type === 1), false);
    assert.deepEqual(Object.values(plugin.instance.status), ["on", "on", "on", "on", "on"]);
    plugin.instance.stop(); lib.instance.stop();
});

test("without the plugin, Discord's grid and side list line up the same way", () => {
    const { d, plugin, lib } = setup();
    plugin.instance.stop();
    const grid = d.EmojiGridModule.wu({ pickerIntention: INTENT.CHAT });
    assert.deepEqual(sectionIds(grid), d.sideList(INTENT.CHAT), "Recent has emojis here, so both lists show it");
    lib.instance.stop();
});

test("status picker hides what's locked for statuses; other intentions are left alone", () => {
    const { d, plugin, lib } = setup();
    const status = d.EmojiGridModule.wu({ pickerIntention: INTENT.STATUS });
    assert.ok(!ids(status).includes("s1"));
    assert.deepEqual(sectionIds(status).filter(id => id !== "RECENT"), d.sideList(INTENT.STATUS));
    const community = d.EmojiGridModule.wu({ pickerIntention: INTENT.COMMUNITY_CONTENT });
    assert.ok(ids(community).includes("n0"), "not a picker this plugin handles: untouched");
    plugin.instance.stop(); lib.instance.stop();
});

test("collapsed sections that still have usable emojis keep their place", () => {
    const { d, plugin, lib } = setup();
    const grid = d.EmojiGridModule.wu({ pickerIntention: INTENT.CHAT, collapsedSections: new Set(["mixed", "nitro-server"]) });
    assert.deepEqual(sectionIds(grid), ["RECENT", "FAVORITES", "pack:p1", "own", "mixed", "status-only"]);
    plugin.instance.stop(); lib.instance.stop();
});

test("search: the Get Nitro section goes, or stays when that setting is off", () => {
    const { d, plugin, lib } = setup();
    const results = { unlocked: [{ id: "o1" }], locked: [{ id: "n1", reason: REASON.PREMIUM_LOCKED }] };
    assert.deepEqual(sectionIds(d.EmojiGridModule.wu({ pickerIntention: INTENT.CHAT, emojiSearchResults: results })), ["SEARCH_RESULTS"]);
    plugin.instance.getSettingsPanel().onChange("extras", "hideUpsells", false);
    const shown = d.EmojiGridModule.wu({ pickerIntention: INTENT.CHAT, emojiSearchResults: results });
    assert.deepEqual(sectionIds(shown), ["SEARCH_RESULTS", "PREMIUM_UPSELL"]);
    assert.ok(ids(shown).includes("n1"));
    assert.equal(d.EmojiStore.searchWithoutFetchingLatest({ intention: INTENT.CHAT }).locked.length, 1);
    plugin.instance.stop(); lib.instance.stop();
});

test("sidebar summary, store search and stickers", () => {
    const { d, plugin, lib } = setup();
    const r = d.EmojiUtils.getEmojiUnavailableReasons({ categoryEmojis: [{ id: "a" }, { id: "b", reason: REASON.PREMIUM_LOCKED }], intention: INTENT.CHAT });
    assert.deepEqual(r.emojisUnfiltered.map(x => x.id), ["a"]);
    assert.deepEqual(d.EmojiStore.searchWithoutFetchingLatest({ intention: INTENT.REACTION }).locked, []);
    const cats = d.StickerCategoriesModule.pD({ id: "c" });
    assert.deepEqual(cats.map(c => c.type), ["FAVORITE"]);
    assert.deepEqual(cats[0].stickers.map(s => s.id), ["st1", "st3"]);
    assert.deepEqual(d.StickerSearchModule.y("x").sendableWithPremium, []);
    plugin.instance.stop(); lib.instance.stop();
});

test("settings switch features off; stopping removes every patch", () => {
    const { d, plugin, lib, patches, data } = setup();
    const panel = plugin.instance.getSettingsPanel();
    const flat = panel.settings.flatMap(s => s.settings ?? [s]);
    assert.deepEqual(flat.filter(s => s.type === "switch").map(s => [s.id, s.value]), [
        ["hideInChat", true], ["hideInReactions", true], ["hideInStatus", true], ["hideStickers", true], ["hideUpsells", true]
    ]);
    assert.ok(flat.some(s => s.id === "status"), "status section shown");
    panel.onChange("where", "hideInChat", false);
    panel.onChange("where", "hideStickers", false);
    panel.onChange("extras", "hideUpsells", false);
    assert.equal(data.UsableEmojisOnly.settings.hideInChat, false);
    assert.ok(ids(d.EmojiGridModule.wu({ pickerIntention: INTENT.CHAT })).includes("n0"), "chat picker no longer filtered");
    assert.ok(!ids(d.EmojiGridModule.wu({ pickerIntention: INTENT.REACTION })).includes("n0"), "reactions still filtered");
    assert.equal(d.StickerCategoriesModule.pD({}).length, 3);

    plugin.instance.stop();
    assert.equal(patches.filter(p => p.name === "UsableEmojisOnly").length, 0);
    assert.equal(d.EmojiGridModule.wu.__originalFunction, undefined, "Discord's function is back");
    assert.ok(ids(d.EmojiGridModule.wu({ pickerIntention: INTENT.REACTION })).includes("n0"));
    lib.instance.stop();
});

test("status is right with BetterDiscord's Patcher, also when another plugin patched first", () => {
    const { d, plugin, lib, log } = setup({ preloadedPatch: true });
    assert.deepEqual(Object.values(plugin.instance.status), ["on", "on", "on", "on", "on"]);
    assert.ok(!log.some(([level, name]) => level === "warn" && name === "UsableEmojisOnly"), "no false warning");
    plugin.instance.stop(); lib.instance.stop();
});

test("a read-only export is reported, not crashed on; the rest still works", () => {
    const { d, plugin, lib, log } = setup({ patchable: false });
    assert.equal(plugin.instance.status.grid, "failed");
    assert.equal(plugin.instance.status.sidebar, "on");
    assert.ok(log.some(([level, name, msg]) => level === "warn" && name === "UsableEmojisOnly" && /Emoji picker/.test(msg)));
    assert.match(JSON.stringify(plugin.instance.getSettingsPanel()), /Emoji picker: couldn't be changed/);
    plugin.instance.stop(); lib.instance.stop();
});

test("it never makes anything usable: Discord's own answers are unchanged", () => {
    const { d, plugin, lib } = setup();
    const locked = { id: "n1", reason: REASON.PREMIUM_LOCKED };
    assert.equal(d.EmojiUtils.getEmojiUnavailableReason({ emoji: locked, intention: INTENT.CHAT }), REASON.PREMIUM_LOCKED);
    assert.equal(d.EmojiUtils.isEmojiDisabled({ emoji: locked, intention: INTENT.CHAT }), true);
    assert.equal(d.getStickerSendability({ id: "st2" }), 1);
    plugin.instance.stop(); lib.instance.stop();
});
