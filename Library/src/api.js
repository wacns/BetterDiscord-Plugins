import { createDisposer } from "./disposer.js";
import { createSettings } from "./settings.js";
import { createChangelog } from "./changelog.js";
import { createNotify } from "./notify.js";
import { createContextMenu } from "./contextMenu.js";
import { createModals } from "./modals.js";
import { createDiscord } from "./discord.js";
import { createUsers } from "./users.js";
import { createPermissions } from "./permissions.js";
import { createQueue } from "./queue.js";
import { createHooks } from "./hooks.js";
import { createTheme } from "./theme.js";
import { createDom } from "./dom.js";

/**
 * BdApi bound to a plugin's name (`new BdApi(name)`: Data, DOM, Logger, Patcher take no plugin name).
 * Falls back to a small hand-bound version on BetterDiscord builds without the constructor.
 */
export function scopedBdApi(name) {
    try {
        const bound = new BdApi(name);
        if (bound?.Data && bound?.Logger && bound?.DOM && bound?.Patcher) return bound;
    }
    catch { /* older BetterDiscord */ }
    const log = level => (...args) => BdApi.Logger[level]?.(name, ...args);
    return {
        Data: {
            load: key => BdApi.Data.load(name, key),
            save: (key, value) => BdApi.Data.save(name, key, value),
            delete: key => BdApi.Data.delete(name, key)
        },
        Logger: { error: log("error"), warn: log("warn"), info: log("info"), debug: log("debug"), log: log("log") },
        DOM: {
            addStyle: (id, css) => (css === undefined ? BdApi.DOM.addStyle(name, id) : BdApi.DOM.addStyle(id, css)),
            removeStyle: (id = name) => BdApi.DOM.removeStyle(id)
        },
        Patcher: {
            before: (...a) => BdApi.Patcher.before(name, ...a),
            after: (...a) => BdApi.Patcher.after(name, ...a),
            instead: (...a) => BdApi.Patcher.instead(name, ...a),
            unpatchAll: () => BdApi.Patcher.unpatchAll(name)
        }
    };
}

/**
 * Builds the API one plugin gets from the library. Everything it sets up is undone by release(), which the plugin
 * calls on stop and the library calls when it stops. Errors in the plugin's callbacks are logged under the plugin's
 * name, never the library's.
 *
 * @param {{ name: string, version: string }} meta  the plugin's meta
 * @param {object} shared  library-wide pieces: { discordCache, version, onRelease(name) }
 */
export function createApi(meta, shared) {
    const name = String(meta.name);
    const bd = scopedBdApi(name);
    const logError = (what, err) => bd.Logger.error(what, err);
    const disposer = createDisposer(logError);
    let alive = true;

    const ctx = {
        name,
        meta,
        bd,
        disposer,
        /** Runs fn, logging (not throwing) any error under the plugin's name. Returns fn's result or undefined. */
        guard(what, fn) {
            try { return fn(); }
            catch (e) { logError(`Error in ${what}`, e); return undefined; }
        }
    };
    ctx.discord = createDiscord(shared.discordCache);
    ctx.Notify = createNotify(ctx);
    ctx.Changelog = createChangelog(ctx);

    const api = {
        name,
        /** The library version this API came from. */
        libraryVersion: shared.version,
        /** BdApi scoped to this plugin: bd.Data / bd.DOM / bd.Logger / bd.Patcher need no plugin name. */
        bd,
        get alive() { return alive; },
        disposer,
        guard: ctx.guard,

        Settings: createSettings(ctx),
        Changelog: ctx.Changelog,
        Notify: ctx.Notify,
        ContextMenu: createContextMenu(ctx),
        Modals: null,
        Discord: ctx.discord,
        Users: createUsers(ctx),
        Permissions: createPermissions(ctx.discord),
        Queue: createQueue(ctx),
        Hooks: createHooks(),
        Theme: createTheme(ctx),
        DOM: createDom(ctx),

        /** Undoes everything this plugin set up through the library. Safe to call more than once. */
        release() {
            if (!alive) return;
            alive = false;
            disposer.dispose();
            try { bd.Patcher.unpatchAll(); } catch (e) { logError("Unpatching failed", e); }
            try { bd.DOM.removeStyle(); } catch (e) { logError("Removing styles failed", e); }
            shared.onRelease?.(name, api);
        }
    };
    api.Modals = createModals(ctx);
    return api;
}
