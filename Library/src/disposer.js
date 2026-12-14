/**
 * One cleanup registry per plugin. Everything a plugin sets up through the library registers its undo here,
 * and dispose() runs them all, newest first. A failing cleanup is logged and the rest still run.
 */
export function createDisposer(logError) {
    let entries = [];
    let disposed = false;

    const add = fn => {
        if (typeof fn !== "function") return () => {};
        if (disposed) {
            // Registered after release: undo straight away rather than leak.
            try { fn(); } catch (e) { logError("Cleanup failed", e); }
            return () => {};
        }
        const entry = { fn };
        entries.push(entry);
        // Removing runs the cleanup now and forgets it.
        return () => {
            const i = entries.indexOf(entry);
            if (i === -1) return;
            entries.splice(i, 1);
            try { fn(); } catch (e) { logError("Cleanup failed", e); }
        };
    };

    return {
        add,

        get disposed() { return disposed; },

        /** addEventListener with automatic removal. */
        listen(target, type, handler, options) {
            if (disposed) return () => {};
            target.addEventListener(type, handler, options);
            return add(() => target.removeEventListener(type, handler, options));
        },

        /**
         * Subscribes to a Discord (Flux) store. With `throttle` (ms), bursts of changes call `handler` once,
         * at the end of the window.
         */
        storeListener(store, handler, { throttle = 0 } = {}) {
            if (disposed || typeof store?.addChangeListener !== "function") return () => {};
            let timer = null;
            const onChange = throttle > 0
                ? () => {
                    if (timer) return;
                    timer = setTimeout(() => { timer = null; handler(); }, throttle);
                }
                : handler;
            store.addChangeListener(onChange);
            return add(() => {
                clearTimeout(timer);
                store.removeChangeListener(onChange);
            });
        },

        /** setTimeout that is cleared on dispose. The returned function cancels it. */
        timeout(fn, ms) {
            if (disposed) return () => {};
            let id = null;
            const cancel = add(() => clearTimeout(id));
            id = setTimeout(() => { cancel(); fn(); }, ms);
            return cancel;
        },

        interval(fn, ms) {
            if (disposed) return () => {};
            const id = setInterval(fn, ms);
            return add(() => clearInterval(id));
        },

        dispose() {
            if (disposed) return;
            disposed = true;
            const list = entries;
            entries = [];
            for (let i = list.length - 1; i >= 0; i--) {
                try { list[i].fn(); } catch (e) { logError("Cleanup failed", e); }
            }
        }
    };
}
