import test from "node:test";
import assert from "node:assert/strict";
import {
    sectionRules, createSortWrapperCache, dropEmptySections, gridHasLockedItems, removeLockedItems, withoutDisabledEmojis,
    withoutLockedSearch, filterStickerCategories, withoutPremiumStickers, memoBy
} from "../src/filters.js";

const e = (id, extra = {}) => ({ type: 0, emoji: { id }, isDisabled: false, ...extra });
const TYPES = { GUILD: "GUILD", PACK: "PACK", RECENT: "RECENT", FAVORITES: "FAVORITES", TOP_GUILD_EMOJI: "TOP_GUILD_EMOJI", SEARCH_RESULTS: "SEARCH_RESULTS", PREMIUM_UPSELL: "PREMIUM_UPSELL" };
const RULES = sectionRules(TYPES);

test("section rules: which sections are filtered and which may disappear", () => {
    assert.equal(RULES.filters({ type: "GUILD" }), true);
    assert.equal(RULES.filters({ type: "PACK" }), false, "pinned packs are left alone");
    assert.equal(RULES.droppable({ type: "GUILD" }), true);
    assert.equal(RULES.droppable({ type: "RECENT" }), false, "Discord always keeps Recent");
    assert.equal(RULES.droppable({ type: "PREMIUM_UPSELL" }), true);
    const keepNitro = sectionRules(TYPES, { hideUpsells: false });
    assert.equal(keepNitro.filters({ type: "PREMIUM_UPSELL" }), false);
    assert.equal(keepNitro.droppable({ type: "PREMIUM_UPSELL" }), false);
});

test("sort wrapper keeps only usable emojis, after the original sort, keeps its identity and reads live context", () => {
    const wrap = createSortWrapperCache();
    const holder = { current: { isUsable: x => !x.locked, rules: RULES } };
    const sort = list => [...list].reverse();
    const w1 = wrap(sort, "k", holder);
    assert.equal(wrap(sort, "k", holder), w1, "same inputs, same function");
    assert.notEqual(wrap(sort, "k2", holder), w1);
    assert.notEqual(wrap(undefined, "k", holder), w1);
    const guild = { type: "GUILD" };
    assert.deepEqual(w1([{ id: 1 }, { id: 2, locked: true }, { id: 3 }], guild).map(x => x.id), [3, 1]);
    assert.deepEqual(w1([{ id: 1, locked: true }], { type: "PACK" }).map(x => x.id), [1], "packs untouched");
    holder.current = { isUsable: x => x.id !== 3, rules: RULES }; // e.g. the channel changed
    assert.deepEqual(w1([{ id: 1 }, { id: 3 }], guild).map(x => x.id), [1], "uses the live check");
    holder.current = null;
    assert.deepEqual(w1([{ id: 1, locked: true }], guild).map(x => x.id), [1], "no context: nothing removed");
});

test("only droppable empty sections are dropped", () => {
    const grid = {
        emojiGrid: [[e(1)]],
        rowCountBySection: [1, 0, 0, 0, 0],
        sectionDescriptors: [{ type: "GUILD", sectionId: "a", count: 1 }, { type: "GUILD", sectionId: "empty", count: 0 }, { type: "GUILD", sectionId: "collapsed", count: 5 }, { type: "RECENT", count: 0 }, { type: "PACK", count: 0 }],
        columnCounts: [1]
    };
    const out = dropEmptySections(grid, RULES);
    assert.deepEqual(out.sectionDescriptors.map(d => d.sectionId ?? d.type), ["a", "collapsed", "RECENT", "PACK"]);
    assert.deepEqual(out.rowCountBySection, [1, 0, 0, 0]);
    assert.equal(out.emojiGrid, grid.emojiGrid);
    const clean = { ...grid, rowCountBySection: [1], sectionDescriptors: [{ type: "GUILD", count: 1 }] };
    assert.equal(dropEmptySections(clean, RULES), clean, "nothing to drop: same object");
    assert.equal(dropEmptySections(null, RULES), null);
});

test("fallback removes greyed-out emojis, keeps 'show more' while usable emojis remain, and renumbers", () => {
    const g = (id, extra) => ({ type: "GUILD", sectionId: id, ...extra });
    const grid = {
        emojiGrid: [
            [e(1), e(2), e(3)], [e(4), e(5, { isDisabled: true }), e(6, { isDisabled: true })], // A
            [e(7, { isDisabled: true }), e(8, { isDisabled: true }), { type: 1 }],               // B: all locked, cut off
            [e(9), e(10), { type: 1 }],                                                          // C: usable, cut off
            [e(11, { isDisabled: true })],                                                       // D: a pack, untouched
            [e(12, { isDisabled: true })]                                                        // E: recent, all locked
        ],
        rowCountBySection: [2, 1, 1, 1, 1],
        sectionDescriptors: [g("A", { count: 6 }), g("B", { count: 9 }), g("C", { count: 40 }), { type: "PACK", sectionId: "D", count: 1 }, { type: "RECENT", sectionId: "E", count: 1 }],
        columnCounts: [3, 3, 3, 3, 1, 1]
    };
    assert.equal(gridHasLockedItems(grid, RULES), true);
    const out = removeLockedItems(grid, RULES);
    assert.deepEqual(out.sectionDescriptors.map(d => [d.sectionId, d.count]), [["A", 4], ["C", 40], ["D", 1], ["E", 0]]);
    assert.deepEqual(out.rowCountBySection, [2, 1, 1, 0]);
    assert.deepEqual(out.emojiGrid.map(r => r.map(i => i.emoji?.id ?? "more")), [[1, 2, 3], [4], [9, 10, "more"], [11]]);
    assert.deepEqual(out.emojiGrid.map(r => r.map(i => i.rowIndex)), [[0, 0, 0], [1], [2, 2, 2], [3]]);
    assert.deepEqual(out.columnCounts, [3, 1, 3, 1]);
    assert.equal(gridHasLockedItems(out, RULES), false);
    assert.equal(removeLockedItems(out, RULES), out, "nothing locked: same object");
});

test("fallback keeps collapsed sections exactly as Discord built them", () => {
    const grid = {
        emojiGrid: [[e(2, { isDisabled: true })]],
        rowCountBySection: [0, 1],
        sectionDescriptors: [{ type: "GUILD", sectionId: "collapsed", count: 3 }, { type: "GUILD", sectionId: "Y", count: 1 }]
    };
    const out = removeLockedItems(grid, RULES);
    assert.deepEqual(out.sectionDescriptors, [{ type: "GUILD", sectionId: "collapsed", count: 3 }]);
    assert.deepEqual(out.rowCountBySection, [0]);
});

test("sidebar: servers' usable lists lose disabled emojis", () => {
    const r = { emojisDisabled: new Set(["2"]), emojisUnfiltered: [{ id: "1" }, { id: "2" }, { name: "smile" }] };
    assert.deepEqual(withoutDisabledEmojis(r).emojisUnfiltered.map(x => x.id ?? x.name), ["1", "smile"]);
    const none = { emojisDisabled: new Set(), emojisUnfiltered: [{ id: "1" }] };
    assert.equal(withoutDisabledEmojis(none), none);
    assert.equal(withoutDisabledEmojis(undefined), undefined);
});

test("search and sticker search lose their Nitro sections", () => {
    const s = { unlocked: [1], locked: [2] };
    assert.deepEqual(withoutLockedSearch(s), { unlocked: [1], locked: [] });
    assert.deepEqual(s.locked, [2], "input not mutated");
    const st = { sendable: [1], sendableWithPremium: [2] };
    assert.deepEqual(withoutPremiumStickers(st), { sendable: [1], sendableWithPremium: [] });
    const clean = { unlocked: [], locked: [] };
    assert.equal(withoutLockedSearch(clean), clean);
});

test("sticker categories keep sendable stickers only and drop empty categories and upsells", () => {
    const cats = [
        { type: "FAVORITE", stickers: [{ id: 1 }, { id: 2, locked: true }] },
        { type: "GUILD", id: "g", stickers: [{ id: 3, locked: true }] },
        { type: "EMPTY_GUILD_UPSELL", id: "u" },
        { type: "PACK", stickers: [{ id: 4 }] }
    ];
    const ok = s => !s.locked;
    const out = filterStickerCategories(cats, ok);
    assert.deepEqual(out.map(c => c.type), ["FAVORITE", "PACK"]);
    assert.deepEqual(out[0].stickers.map(s => s.id), [1]);
    assert.equal(out[1], cats[3], "unchanged categories keep their identity");
    assert.deepEqual(filterStickerCategories(cats, ok, { keepUpsells: true }).map(c => c.type), ["FAVORITE", "EMPTY_GUILD_UPSELL", "PACK"]);
    const clean = [{ type: "PACK", stickers: [{ id: 1 }] }];
    assert.equal(filterStickerCategories(clean, ok), clean);
});

test("memo returns the same result per source and settings version", () => {
    let calls = 0;
    const m = memoBy(x => { calls++; return { ...x }; });
    const src = { a: 1 };
    const r1 = m(src, 0);
    assert.equal(m(src, 0), r1);
    assert.notEqual(m(src, 1), r1, "a settings change recomputes");
    assert.equal(calls, 2);
});
