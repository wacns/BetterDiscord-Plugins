/**
 * Small DOM helpers. Discord-specific selectors stay in each plugin on purpose: a shared selector that breaks
 * would break every plugin at once.
 */

const userIdCache = new WeakMap();

/** The user a rendered element belongs to (e.g. a voice-list row), found through React via BdApi. Cached. */
export function userIdFrom(element) {
    if (!element) return null;
    if (userIdCache.has(element)) return userIdCache.get(element);
    let fiber = null;
    try { fiber = BdApi.ReactUtils.getInternalInstance(element); } catch { fiber = null; }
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
export function channelIdFrom(row) {
    return row?.getAttribute?.("data-list-item-id")?.replace("channels___", "") || null;
}

/** True while a dialog or menu is open, when keyboard shortcuts usually shouldn't act. */
export function isOverlayOpen() {
    return !!document.querySelector('[role="dialog"], [role="menu"]');
}

export function createDom(ctx) {
    return {
        userIdFrom,
        channelIdFrom,
        isOverlayOpen,

        /**
         * MutationObserver with automatic disconnect. `throttle: "raf"` batches to one call per frame, a number to
         * one call per that many ms. The callback gets no records when throttled.
         */
        observe(target, callback, { throttle = null, ...init } = {}) {
            if (ctx.disposer.disposed || !target) return () => {};
            let pending = null;
            const run = records => ctx.guard("observer callback", () => callback(records));
            const observer = new MutationObserver(records => {
                if (!throttle) return run(records);
                if (pending !== null) return;
                pending = throttle === "raf"
                    ? requestAnimationFrame(() => { pending = null; run([]); })
                    : setTimeout(() => { pending = null; run([]); }, throttle);
            });
            observer.observe(target, { childList: true, subtree: true, ...init });
            return ctx.disposer.add(() => {
                observer.disconnect();
                if (pending !== null) (throttle === "raf" ? cancelAnimationFrame : clearTimeout)(pending);
            });
        }
    };
}
