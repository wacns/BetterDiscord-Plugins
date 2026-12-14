// Copied from WacnsLib 1.0.0 (gate/LibGate.js) by `npm run sync`. Edit it there, not here.
/**
 * LibGate: connects a plugin to WacnsLib. Each plugin bundles a copy of this file (it is not loaded at runtime from
 * anywhere), so a plugin can always explain what is wrong even when the library is missing.
 *
 * Usage in a plugin:
 *   constructor(meta) { this.meta = meta; this.gate = new LibGate(this, "^1.0.0"); }
 *   start() { this.gate.start(); }            // never throws
 *   stop() { this.gate.stop(); }
 *   onLibraryReady(lib) { this.gate.onLibraryReady(lib); }   // WacnsLib calls this when it starts
 *   onReady(api) { ...set everything up through api... }       // everything is undone by api.release()
 *   onTeardown() { ...drop plugin-local state... }
 *   getSettingsPanel() { return this.lib ? ... : this.gate.panel(); }
 *
 * It never downloads, installs or updates anything itself: BetterDiscord's guidelines leave that to BetterDiscord.
 */

const LIB = "WacnsLib";
const LIB_URL = "https://github.com/wacns/WacnsLib";
const WAIT_MS = 5000;

const NOTICE_TEXT = {
    "missing": names => `${names} ${verb(names)} the WacnsLib library plugin. Download it, put it in your plugins folder and enable it.`,
    "disabled": names => `WacnsLib is turned off, so ${names} can't run.`,
    "not-started": names => `WacnsLib is on but didn't start, so ${names} can't run. Check WacnsLib in Settings → Plugins for an error.`,
    "too-old": (names, r) => `${names} ${verb(names)} WacnsLib ${r.need.replace("^", "")} or newer, but you have ${r.have}. Update WacnsLib in Settings → Plugins.`,
    "plugin-too-old": (names, r) => `${names} ${names.includes(",") ? "are" : "is"} older than your WacnsLib ${r.have}. Update ${names}.`,
    "start-failed": names => `${names} couldn't start. See the console for details, or try updating ${names}.`,
    "other": (names, r) => `${names} couldn't connect to WacnsLib (${r.reason}). See the console for details.`
};

function verb(names) {
    return names.includes(",") ? "need" : "needs";
}

function noticeKey(result) {
    const reason = NOTICE_TEXT[result.reason] ? result.reason : "other";
    if (reason === "too-old") return `${reason}:${result.need}`;
    return reason === "other" ? `other:${result.reason}` : reason;
}

function buttonsFor(result) {
    if (result.reason === "missing") return [{ label: "Get WacnsLib", onClick: () => window.open(LIB_URL, "_blank") }];
    if (result.reason === "disabled") return [{ label: "Enable WacnsLib", onClick: () => BdApi.Plugins.enable(LIB) }];
    return [];
}

/**
 * One notice per problem, shared by every wacns plugin that has it: each adds its name to the list. The shared
 * state lives on the notice's own element (no globals).
 */
const notice = {
    find(key) {
        return document.querySelector(`[data-wacnslib-notice="${CSS.escape(key)}"]`);
    },

    add(result, name) {
        const key = noticeKey(result);
        const existing = this.find(key);
        if (existing) {
            const names = JSON.parse(existing.dataset.names || "[]");
            if (!names.includes(name)) names.push(name);
            this.render(existing, names, result);
            return;
        }
        const el = document.createElement("span");
        el.dataset.wacnslibNotice = key;
        this.render(el, [name], result);
        try {
            const close = BdApi.UI.showNotice(el, { type: result.reason === "missing" || result.reason === "disabled" ? "warning" : "error", buttons: buttonsFor(result) });
            el.wacnslibClose = typeof close === "function" ? close : null;
        }
        catch (e) {
            BdApi.Logger.error(name, NOTICE_TEXT[result.reason]?.(name, result) ?? result.reason, e);
        }
    },

    render(el, names, result) {
        el.dataset.names = JSON.stringify(names);
        el.dataset.result = JSON.stringify({ reason: result.reason, have: result.have, need: result.need });
        const text = NOTICE_TEXT[result.reason] ?? NOTICE_TEXT.other;
        el.textContent = text(names.join(", "), result);
    },

    remove(name) {
        for (const el of document.querySelectorAll("[data-wacnslib-notice]")) {
            const names = JSON.parse(el.dataset.names || "[]").filter(n => n !== name);
            if (names.length === 0) {
                try { el.wacnslibClose?.(); } catch { /* already closed */ }
                el.remove();
                continue;
            }
            this.render(el, names, JSON.parse(el.dataset.result || "{}"));
        }
    }
};

export class LibGate {
    /**
     * @param {object} plugin  the plugin instance: needs meta, onReady(api); may have onTeardown()
     * @param {string} range   caret range of WacnsLib versions it works with, e.g. "^1.0.0"
     */
    constructor(plugin, range) {
        this.plugin = plugin;
        this.range = range;
        this.api = null;
        this.state = "idle"; // idle | waiting | ready | blocked
        this.problem = null;
        this.timer = null;
    }

    get name() {
        return this.plugin.meta?.name ?? "Plugin";
    }

    start() {
        this.state = "waiting";
        this.problem = null;
        if (!this.tryAcquire()) this.arm();
    }

    /** WacnsLib calls this (through the plugin) when it starts. */
    onLibraryReady(lib) {
        if (this.state === "waiting" || this.state === "blocked") this.tryAcquire(lib);
    }

    stop() {
        clearTimeout(this.timer);
        notice.remove(this.name);
        if (this.state === "ready") this.teardown();
        this.api = null;
        this.problem = null;
        this.state = "idle";
    }

    /** After a while without the library, say why instead of waiting silently. */
    arm() {
        clearTimeout(this.timer);
        this.timer = setTimeout(() => {
            if (this.state === "waiting") this.block(this.classify());
        }, WAIT_MS);
    }

    classify() {
        const lib = BdApi.Plugins.get(LIB);
        if (!lib) return { ok: false, reason: "missing" };
        if (!BdApi.Plugins.isEnabled(LIB)) return { ok: false, reason: "disabled" };
        return { ok: false, reason: "not-started" };
    }

    tryAcquire(lib = BdApi.Plugins.get(LIB)?.instance) {
        if (typeof lib?.request !== "function") return false; // not started yet: keep waiting
        let result;
        try {
            result = lib.request(this.plugin.meta, this.range, { onLost: () => this.lost() });
        }
        catch (e) {
            result = { ok: false, reason: "request-failed", have: String(lib.version), need: this.range };
            BdApi.Logger.error(this.name, "Asking WacnsLib for its API failed", e);
        }
        if (result?.reason === "stopped") return false; // it's shutting down; wait for it to start again
        if (!result?.ok) {
            this.block(result ?? { ok: false, reason: "request-failed" });
            return true;
        }
        clearTimeout(this.timer);
        notice.remove(this.name);
        this.problem = null;
        this.api = result.api;
        this.state = "ready";
        try {
            this.plugin.onReady(this.api);
        }
        catch (e) {
            BdApi.Logger.error(this.name, "Starting failed", e);
            BdApi.UI.showToast(`${this.name} couldn't start. See the console for details.`, { type: "error" });
            this.teardown();
            this.state = "blocked";
            this.problem = { ok: false, reason: "start-failed" };
        }
        return true;
    }

    block(result) {
        notice.remove(this.name); // one notice per plugin: drop it from any earlier problem's notice
        this.state = "blocked";
        this.problem = result;
        notice.add(result, this.name);
    }

    /** The library is stopping (disabled, reloaded or updated). Drop everything and wait for it to come back. */
    lost() {
        if (this.state !== "ready") return;
        try { this.plugin.onTeardown?.(); }
        catch (e) { BdApi.Logger.error(this.name, "Stopping failed", e); }
        this.api = null; // the library releases the API itself
        this.state = "waiting";
        this.arm();
    }

    teardown() {
        try { this.plugin.onTeardown?.(); }
        catch (e) { BdApi.Logger.error(this.name, "Stopping failed", e); }
        try { this.api?.release(); }
        catch (e) { BdApi.Logger.error(this.name, "Releasing WacnsLib failed", e); }
        this.api = null;
    }

    /** A settings panel that explains the problem, for while the plugin can't run. */
    panel() {
        const { React } = BdApi;
        const result = this.problem ?? this.classify();
        const text = (NOTICE_TEXT[result.reason] ?? NOTICE_TEXT.other)(this.name, { have: "?", need: this.range, ...result });
        const buttons = buttonsFor(result);
        return React.createElement("div", { style: { color: "var(--text-normal, #dbdee1)", lineHeight: 1.4 } },
            React.createElement("p", { style: { marginTop: 0 } }, text),
            buttons.map(b => React.createElement("button", {
                key: b.label,
                type: "button",
                onClick: b.onClick,
                style: { background: "var(--brand-500, #5865f2)", color: "#fff", border: 0, borderRadius: 4, padding: "6px 14px", cursor: "pointer" }
            }, b.label)));
    }
}
