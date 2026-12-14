/**
 * The filtering itself, as plain functions over the data Discord's picker code produces. No Discord lookups here,
 * so all of it is tested on its own.
 *
 * The one rule: these only ever REMOVE emojis, stickers or sections. They never change what Discord considers
 * usable, so nothing locked can become selectable (that is what Nitro-spoofing plugins do; this isn't one).
 */

/**
 * Which grid sections may be filtered and dropped. Discord links the picker's side list to grid sections by POSITION,
 * so the grid may only lose a section when the side list loses the matching entry too:
 *   - server, "top emojis" and favorites sections: the side list drops these itself when they have nothing usable
 *     (once the plugin removes locked emojis from its summary), so the grid can drop them;
 *   - "recently used": Discord always keeps it in the grid, so it stays (emptied if need be);
 *   - pinned emoji packs: the side list adds them without checking, so they are left exactly as Discord shows them;
 *   - search: the "Get Nitro" section is the last one, so dropping it shifts nothing (and only if that setting is on).
 *
 * @param {object} types  Discord's section type values: { GUILD, TOP_GUILD_EMOJI, FAVORITES, PACK, PREMIUM_UPSELL }
 */
export function sectionRules(types, { hideUpsells = true } = {}) {
    const droppable = new Set([types.GUILD, types.TOP_GUILD_EMOJI, types.FAVORITES]);
    if (hideUpsells) droppable.add(types.PREMIUM_UPSELL);
    return {
        /** Whether to remove unusable emojis from this section at all. */
        filters: section => section?.type !== types.PACK && (hideUpsells || section?.type !== types.PREMIUM_UPSELL),
        /** Whether this section may disappear when nothing is left in it. */
        droppable: section => droppable.has(section?.type)
    };
}

/**
 * Wraps the grid builder's `sortSectionEmojis(emojis, section)` option so each section keeps only usable emojis.
 * The wrapper keeps one identity per (original sort, key): the grid builder memoizes on it, and a new function each
 * render would rebuild the grid every render. It reads the live check from `holder.current`, which the caller updates
 * on every call, so it never holds on to an old channel.
 */
export function createSortWrapperCache() {
    const byOriginal = new WeakMap();
    const NO_SORT = {};
    return function wrap(original, key, holder) {
        const owner = typeof original === "function" ? original : NO_SORT;
        let byKey = byOriginal.get(owner);
        if (!byKey) byOriginal.set(owner, byKey = new Map());
        let wrapper = byKey.get(key);
        if (!wrapper) {
            wrapper = function usableOnly(emojis, section) {
                const sorted = typeof original === "function" ? original.call(this, emojis, section) : emojis;
                const { isUsable, rules } = holder.current ?? {};
                if (!Array.isArray(sorted) || !isUsable || (rules && !rules.filters(section))) return sorted;
                return sorted.filter(isUsable);
            };
            byKey.set(key, wrapper);
        }
        return wrapper;
    };
}

/**
 * The grid builder returns { emojiGrid, rowCountBySection, sectionDescriptors, columnCounts }. Droppable sections whose
 * emojis were all removed are left with no rows and a count of 0: drop them so no empty headers remain.
 * Returns a new object, or the input unchanged when nothing needs removing.
 */
export function dropEmptySections(grid, rules) {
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

// Grid items: type 0 is an emoji (isDisabled when greyed out), type 1 the "show more" button of a cut-off server.
const isDisabledEmoji = item => !!item && item.type !== 1 && item.isDisabled === true;

/** True if a section the plugin filters still shows greyed-out emojis. */
export function gridHasLockedItems(grid, rules) {
    const { emojiGrid, rowCountBySection, sectionDescriptors } = grid ?? {};
    if (!Array.isArray(emojiGrid) || !Array.isArray(rowCountBySection) || !Array.isArray(sectionDescriptors)) return false;
    let cursor = 0;
    for (let s = 0; s < rowCountBySection.length; s++) {
        const rows = emojiGrid.slice(cursor, cursor += rowCountBySection[s]);
        if (rules.filters(sectionDescriptors[s]) && rows.some(row => Array.isArray(row) && row.some(isDisabledEmoji))) return true;
    }
    return false;
}

/**
 * Fallback for when the sort option couldn't be used: removes greyed-out emojis from the built grid (only in sections
 * the plugin filters), then renumbers rows. Discord puts greyed-out emojis at the end of each section, so removing
 * them only shortens a section's last rows. A cut-off server's "show more" button stays while it still has usable
 * emojis to show; a section with nothing usable left goes (if droppable) together with its button.
 */
export function removeLockedItems(grid, rules) {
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
            // Untouched, or collapsed (no rows to inspect): keep exactly as Discord built it.
            newDescriptors.push(descriptor);
            newRowCounts.push(sectionRows.length);
            newGrid.push(...sectionRows);
            continue;
        }
        const usable = sectionRows.reduce((n, row) => n + row.filter(item => item?.type !== 1 && !isDisabledEmoji(item)).length, 0);
        const removed = sectionRows.reduce((n, row) => n + row.filter(isDisabledEmoji).length, 0);
        // With nothing usable left, the "show more" button goes too; otherwise it stays so the rest can be shown.
        const kept = sectionRows
            .map(row => row.filter(item => !isDisabledEmoji(item) && (item?.type !== 1 || usable > 0)))
            .filter(row => row.length > 0);
        const count = Math.max(0, (descriptor?.count ?? 0) - removed);
        if (usable === 0 && rules.droppable(descriptor)) continue;
        newDescriptors.push(descriptor && typeof descriptor === "object" ? { ...descriptor, count: usable === 0 ? 0 : count } : descriptor);
        newRowCounts.push(kept.length);
        newGrid.push(...kept);
    }

    // Renumber so keyboard navigation and positions line up with the remaining rows.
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
        columnCounts: Array.isArray(grid.columnCounts) ? renumbered.map(row => row.length) : grid.columnCounts
    };
}

/**
 * Discord's getEmojiUnavailableReasons() result for one category: { emojisDisabled: Set<id>, emojisUnfiltered: [] }.
 * The category sidebar skips categories whose `emojisUnfiltered` is empty, so removing the disabled ones there makes
 * servers with nothing usable disappear from the sidebar too.
 */
export function withoutDisabledEmojis(result) {
    if (!result || !Array.isArray(result.emojisUnfiltered) || !(result.emojisDisabled instanceof Set)) return result;
    if (result.emojisDisabled.size === 0) return result;
    const usable = result.emojisUnfiltered.filter(e => e?.id == null || !result.emojisDisabled.has(e.id));
    return usable.length === result.emojisUnfiltered.length ? result : { ...result, emojisUnfiltered: usable };
}

/** Emoji search returns { unlocked, locked }; `locked` becomes the "Get Nitro" section in picker search. */
export function withoutLockedSearch(result) {
    if (!result || !Array.isArray(result.locked) || result.locked.length === 0) return result;
    return { ...result, locked: [] };
}

/**
 * Sticker picker categories: [{ type, id, name, stickers: [] }]. Keeps only stickers you can send, drops categories
 * left empty, and drops the "boost this server to get stickers" upsell unless `keepUpsells`.
 */
export function filterStickerCategories(categories, isSendable, { keepUpsells = false } = {}) {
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

/** Sticker search returns { sendable, sendableWithPremium }; the second is the Nitro section. */
export function withoutPremiumStickers(result) {
    if (!result || !Array.isArray(result.sendableWithPremium) || result.sendableWithPremium.length === 0) return result;
    return { ...result, sendableWithPremium: [] };
}

/**
 * Caches a derived value per source object and settings version, so repeated renders with the same input return the
 * same output (Discord memoizes on identity), and a settings change recomputes.
 */
export function memoBy(fn) {
    const cache = new WeakMap();
    return (source, version, ...rest) => {
        if (!source || typeof source !== "object") return fn(source, ...rest);
        const hit = cache.get(source);
        if (hit && hit.version === version) return hit.value;
        const value = fn(source, ...rest);
        cache.set(source, { version, value });
        return value;
    };
}
