/**
 * Runs actions one at a time with a gap between them, retrying when Discord rate-limits (HTTP 429).
 * One request at a time with a pause keeps well within Discord's limits, as BetterDiscord's guidelines ask.
 */

/** How long Discord asked us to wait, in ms, if `err` is a rate-limit error; otherwise null. */
export function retryAfterMs(err) {
    const status = err?.status ?? err?.statusCode;
    if (status !== 429) return null;
    const seconds = Number(err?.body?.retry_after ?? err?.retryAfter ?? 1);
    return Math.max(250, (Number.isFinite(seconds) ? seconds : 1) * 1000) + 50;
}

/** Resolves after `ms`, or early when `signal` aborts. */
export function sleep(ms, signal) {
    return new Promise(resolve => {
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

/**
 * @param {object} ctx  { disposer, bd } (only the logger and disposer are used)
 */
export function createQueue(ctx) {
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
            const pause = Math.max(100, Math.min(1000, Number(gap) || 250));
            const removeCancel = ctx.disposer.add(() => controller.abort());
            const p = { done: 0, failed: 0, skipped: 0, total: items.length, current: null };
            const report = () => { try { onProgress?.({ ...p }); } catch (e) { ctx.bd.Logger.error("Progress callback failed", e); } };

            const done = (async () => {
                for (let i = 0; i < items.length && !signal.aborted; i++) {
                    const item = items[i];
                    p.current = item;
                    report();
                    let result = false;
                    let attempted = false; // the worker finished or failed for real (not just waiting out a rate limit)
                    for (let attempt = 0; attempt <= retries && !signal.aborted; attempt++) {
                        try {
                            result = await worker(item, signal);
                            attempted = true;
                            break;
                        }
                        catch (err) {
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
                    // Count what the worker reported even if a cancel arrived meanwhile: the action may have happened.
                    if (result === "skip") p.skipped++;
                    else if (result === true) p.done++;
                    else if (attempted) p.failed++; // cancelled before or during a rate-limit wait: not tried, so left
                    p.current = null;
                    report();
                    if (signal.aborted) break;
                    if (i < items.length - 1) await sleep(pause, signal);
                }
                const cancelled = signal.aborted;
                if (cancelled) report(); // a final update so the UI can clear its progress
                removeCancel(); // (runs the abort, harmless now that the loop is over)
                p.current = null;
                return { done: p.done, failed: p.failed, skipped: p.skipped, total: p.total, cancelled };
            })();

            return { cancel: () => controller.abort(), done };
        }
    };
}
