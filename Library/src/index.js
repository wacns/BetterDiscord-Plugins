import TOKENS_CSS from "./tokens.css";
import { createApi } from "./api.js";
import { createDiscordCache } from "./discord.js";
import { checkRange } from "./version.js";

const META_TAG = "wacnsLib";

/**
 * WacnsLib: the shared library plugin for wacns's BetterDiscord plugins.
 *
 * It exposes nothing globally. A plugin reaches it through BetterDiscord:
 *   BdApi.Plugins.get("WacnsLib").instance.request(meta, "^1.0.0", { onLost })
 * and gets back its own API object, which stops working when the plugin or the library stops.
 * See gate/LibGate.js for the code each plugin bundles to do this.
 */
export default class WacnsLib {
    constructor(meta) {
        this.meta = meta;
        this.alive = false;
        this.consumers = new Map(); // plugin name -> { api, onLost }
        this.discordCache = null;
    }

    /** This library's version (from its meta header). */
    get version() {
        return this.meta?.version ?? "0.0.0";
    }

    start() {
        this.alive = true;
        this.discordCache = createDiscordCache();
        BdApi.DOM.addStyle("WacnsLib", TOKENS_CSS);
        // Wake plugins that started before the library and are waiting for it. A hook, never a reload.
        for (const addon of this.dependents()) {
            const instance = addon.instance;
            if (typeof instance?.onLibraryReady !== "function") continue;
            try { instance.onLibraryReady(this); }
            catch (e) { BdApi.Logger.error(addon.id ?? addon.name, "onLibraryReady failed", e); }
        }
    }

    stop() {
        this.alive = false;
        // Tell each plugin first (so it can drop its own state), then undo what it set up through the library.
        for (const [name, entry] of [...this.consumers]) {
            try { entry.onLost?.(); }
            catch (e) { BdApi.Logger.error(name, "Handling the library stopping failed", e); }
            entry.api.release();
        }
        this.consumers.clear();
        this.discordCache?.clear();
        this.discordCache = null;
        BdApi.DOM.removeStyle("WacnsLib");
    }

    /** Enabled plugins that declare `@wacnsLib` in their meta header. */
    dependents() {
        try {
            return BdApi.Plugins.getAll().filter(p => p?.[META_TAG] && p.id !== this.meta?.name && BdApi.Plugins.isEnabled(p.id));
        }
        catch {
            return [];
        }
    }

    /**
     * A plugin asks for its API. `range` is a caret range ("^1.0.0"). Asking again replaces the earlier API.
     * @returns {{ ok: true, api: object } | { ok: false, reason: string, have: string, need: string }}
     */
    request(meta, range, { onLost } = {}) {
        if (!this.alive) return { ok: false, reason: "stopped", have: this.version, need: String(range) };
        if (!meta?.name) return { ok: false, reason: "bad-meta", have: this.version, need: String(range) };
        const check = checkRange(this.version, range);
        if (!check.ok) {
            BdApi.Logger.warn(meta.name, `Needs WacnsLib ${check.need}, found ${check.have} (${check.reason}).`);
            return check;
        }
        this.consumers.get(meta.name)?.api.release();
        const api = createApi(meta, {
            discordCache: this.discordCache,
            version: this.version,
            onRelease: (name, released) => {
                if (this.consumers.get(name)?.api === released) this.consumers.delete(name);
            }
        });
        this.consumers.set(meta.name, { api, onLost });
        return { ok: true, api };
    }

    /** For troubleshooting: version, plugins using the library, and which Discord lookups worked. */
    status() {
        return {
            version: this.version,
            alive: this.alive,
            consumers: [...this.consumers.keys()],
            lookups: this.discordCache?.status() ?? {}
        };
    }

    getSettingsPanel() {
        const s = this.status();
        const missing = Object.entries(s.lookups).filter(([, v]) => v !== "ok").map(([k]) => k);
        const lines = [
            `WacnsLib ${s.version} is the shared library for wacns's plugins. It has no settings of its own.`,
            s.consumers.length ? `Used by: ${s.consumers.join(", ")}.` : "No plugin is using it right now.",
            missing.length ? `Couldn't find in this Discord version: ${missing.join(", ")}.` : "Everything it has looked up in Discord was found."
        ];
        return BdApi.React.createElement("div", { className: "wlib-status" },
            lines.map((text, i) => BdApi.React.createElement("p", { key: i }, text)));
    }
}
