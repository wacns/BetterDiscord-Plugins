export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/** Compares dotted version strings numerically: negative if a < b, 0 if equal, positive if a > b. */
export function compareVersions(a, b) {
    const pa = String(a).split(".").map(Number);
    const pb = String(b).split(".").map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const diff = (pa[i] || 0) - (pb[i] || 0);
        if (diff) return diff;
    }
    return 0;
}

const userIdCache = new WeakMap();

/** Finds the user a voice-list row belongs to, via BdApi.ReactUtils. Results are cached per element. */
export function getUserIdFromElement(element) {
    if (userIdCache.has(element)) return userIdCache.get(element);
    let fiber = BdApi.ReactUtils.getInternalInstance(element);
    let id = null;
    for (let i = 0; fiber && i < 40; i++, fiber = fiber.return) {
        const props = fiber.memoizedProps;
        if (props?.user?.id) { id = props.user.id; break; }
        if (typeof props?.userId === "string") { id = props.userId; break; }
    }
    if (id) userIdCache.set(element, id);
    return id;
}

/** Channel rows carry `data-list-item-id="channels___<id>"`. */
export function getChannelIdFromRow(row) {
    return row?.getAttribute("data-list-item-id")?.replace("channels___", "") || null;
}
