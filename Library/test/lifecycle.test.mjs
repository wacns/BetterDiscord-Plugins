// End to end: the built 0WacnsLib.plugin.js and a plugin using LibGate, inside a fake BetterDiscord + jsdom page.
// Run `npm run build` first (npm test does not build).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LIB_CODE = fs.readFileSync(path.join(root, "0WacnsLib.plugin.js"), "utf8");

// ---- a small fake BetterDiscord ----
function setup() {
    const dom = new JSDOM("<!DOCTYPE html><body></body>");
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    globalThis.CSS = dom.window.CSS ?? { escape: s => s };
    const log = [], toasts = [], notices = [], modals = [], styles = new Map(), data = {}, patches = new Map();
    const addons = new Map(); // id -> { id, enabled, instance, meta... }

    const scoped = name => ({
        Data: { load: k => data[name]?.[k], save: (k, v) => { (data[name] ??= {})[k] = v; }, delete: k => { delete data[name]?.[k]; } },
        Logger: Object.fromEntries(["error", "warn", "info", "debug", "log"].map(l => [l, (...a) => log.push([l, name, ...a])])),
        DOM: { addStyle: (id, css) => (css === undefined ? styles.set(name, id) : styles.set(id, css)), removeStyle: (id = name) => styles.delete(id) },
        Patcher: { unpatchAll: () => log.push(["unpatchAll", name]) }
    });

    class BdApi {
        constructor(name) { Object.assign(this, scoped(name)); }
    }
    BdApi.React = {
        createElement: (type, props, ...children) => ({ type, props: { ...props, children } }),
        Fragment: "Fragment"
    };
    BdApi.Components = {};
    BdApi.Logger = Object.fromEntries(["error", "warn", "info", "debug", "log"].map(l => [l, (name, ...a) => log.push([l, name, ...a])]));
    BdApi.DOM = { addStyle: (id, css) => styles.set(id, css), removeStyle: id => styles.delete(id) };
    BdApi.Data = { load: (n, k) => data[n]?.[k], save: (n, k, v) => { (data[n] ??= {})[k] = v; } };
    BdApi.UI = {
        showToast: (text, opts) => toasts.push([text, opts?.type]),
        showNotice: (el, opts) => {
            const box = document.createElement("div");
            box.className = "notice";
            box.append(el);
            document.body.append(box);
            notices.push({ el, opts });
            return () => box.remove();
        },
        showConfirmationModal: (title, content, opts) => { const key = `m${modals.length}`; modals.push({ key, title, content, opts, open: true }); return key; },
        showChangelogModal: o => log.push(["changelog", o]),
        buildSettingsPanel: o => o
    };
    BdApi.ContextMenu = {
        patch: (navId, cb) => { patches.set(cb, navId); return () => patches.delete(cb); },
        buildItem: i => i,
        buildMenu: i => i,
        open: () => {}
    };
    BdApi.Webpack = {
        getStore: name => ({ PermissionStore: { can: () => true }, UserStore: { getCurrentUser: () => ({ id: "me" }) } })[name] ?? null,
        getModule: () => null,
        getBySource: () => null,
        Filters: { byKeys: () => () => false, byStrings: () => () => false }
    };
    BdApi.Plugins = {
        get: id => addons.get(id),
        getAll: () => [...addons.values()],
        isEnabled: id => !!addons.get(id)?.enabled,
        enable: id => { const a = addons.get(id); if (!a || a.enabled) return; a.enabled = true; startAddon(a); }
    };
    globalThis.BdApi = BdApi;

    // How BetterDiscord 1.14 runs a plugin: evaluate on start, construct with meta, call start().
    function startAddon(addon) {
        if (!addon.instance) {
            if (addon.code) {
                const module = { exports: {} };
                new Function("module", "exports", "require", addon.code)(module, module.exports, () => ({}));
                addon.instance = new module.exports(addon);
            }
            else {
                addon.instance = new addon.Class(addon);
            }
        }
        addon.instance.start();
    }
    function stopAddon(addon) {
        addon.instance?.stop();
    }
    const addLib = (version = "1.0.0", enabled = true) => {
        const addon = { id: "WacnsLib", name: "WacnsLib", version, enabled, code: LIB_CODE };
        addons.set(addon.id, addon);
        return addon;
    };
    const addPlugin = (name, Class, range = "^1.0.0") => {
        const addon = { id: name, name, version: "1.0.0", enabled: true, wacnsLib: range, Class };
        addons.set(name, addon);
        return addon;
    };
    return { log, toasts, notices, modals, styles, data, patches, addons, startAddon, stopAddon, addLib, addPlugin };
}

const { LibGate } = await import("../gate/LibGate.js");

/** A minimal plugin like WhoCanAccess: a channel menu item and a window. */
function makePlugin(range = "^1.0.0", { failOnReady = false } = {}) {
    return class TestPlugin {
        constructor(meta) { this.meta = meta; this.gate = new LibGate(this, range); this.events = []; }
        start() { this.gate.start(); }
        stop() { this.gate.stop(); }
        onLibraryReady(lib) { this.gate.onLibraryReady(lib); }
        onReady(api) {
            this.events.push("ready");
            this.lib = api;
            if (failOnReady) throw new Error("bad plugin");
            this.settings = api.Settings.load({ on: true, n: 5 });
            api.bd.DOM.addStyle(".x{}");
            api.ContextMenu.patchChannel(ch => [{ label: `Item for ${ch.id}` }]);
        }
        onTeardown() { this.events.push("teardown"); this.lib = null; }
    };
}

const waitForGate = () => new Promise(r => setTimeout(r, 5100));

test("library first, then plugin: ready at once; stopping the plugin undoes its setup", () => {
    const bd = setup();
    const lib = bd.addLib();
    bd.startAddon(lib);
    assert.ok(bd.styles.has("WacnsLib"), "tokens stylesheet");
    const plugin = bd.addPlugin("Alpha", makePlugin());
    bd.startAddon(plugin);
    assert.deepEqual(plugin.instance.events, ["ready"]);
    assert.equal(bd.patches.size, 1);
    assert.ok(bd.styles.has("Alpha"));
    assert.deepEqual(lib.instance.status().consumers, ["Alpha"]);

    // The menu patch adds the item, at the end, for a channel.
    const tree = { props: { children: ["a"] } };
    [...bd.patches.keys()][0](tree, { channel: { id: "c1" } });
    assert.deepEqual(tree.props.children[1], { label: "Item for c1" });

    bd.stopAddon(plugin);
    assert.deepEqual(plugin.instance.events, ["ready", "teardown"]);
    assert.equal(bd.patches.size, 0, "menu patch removed");
    assert.ok(!bd.styles.has("Alpha"), "plugin style removed");
    assert.deepEqual(lib.instance.status().consumers, []);
});

test("plugin first: waits, then the library wakes it with a hook (no reload)", () => {
    const bd = setup();
    const lib = bd.addLib();
    const plugin = bd.addPlugin("Alpha", makePlugin());
    bd.startAddon(plugin);
    assert.deepEqual(plugin.instance.events, []);
    assert.equal(plugin.instance.gate.state, "waiting");
    bd.startAddon(lib);
    assert.deepEqual(plugin.instance.events, ["ready"]);
    bd.stopAddon(plugin);
    bd.stopAddon(lib);
});

test("library stopping and coming back: plugins tear down, then start again", () => {
    const bd = setup();
    const lib = bd.addLib();
    bd.startAddon(lib);
    const a = bd.addPlugin("Alpha", makePlugin());
    const b = bd.addPlugin("Beta", makePlugin());
    bd.startAddon(a);
    bd.startAddon(b);
    bd.stopAddon(lib);
    assert.deepEqual(a.instance.events, ["ready", "teardown"]);
    assert.deepEqual(b.instance.events, ["ready", "teardown"]);
    assert.equal(bd.patches.size, 0, "everything released by the library");
    bd.startAddon(lib);
    assert.deepEqual(a.instance.events, ["ready", "teardown", "ready"]);
    assert.deepEqual(b.instance.events, ["ready", "teardown", "ready"]);
    assert.equal(bd.patches.size, 2);
    bd.stopAddon(a); bd.stopAddon(b); bd.stopAddon(lib);
    clearTimeout(a.instance.gate.timer); clearTimeout(b.instance.gate.timer);
});

test("missing library: one shared notice naming every plugin; it goes away as they stop", async () => {
    const bd = setup();
    const a = bd.addPlugin("Alpha", makePlugin());
    const b = bd.addPlugin("Beta", makePlugin());
    bd.startAddon(a);
    bd.startAddon(b);
    await waitForGate();
    const shown = document.querySelectorAll("[data-wacnslib-notice]");
    assert.equal(shown.length, 1, "one notice for both");
    assert.match(shown[0].textContent, /Alpha, Beta need the WacnsLib library plugin/);
    assert.equal(bd.notices[0].opts.buttons[0].label, "Get WacnsLib");
    bd.stopAddon(a);
    assert.match(document.querySelector("[data-wacnslib-notice]").textContent, /^Beta needs/);
    bd.stopAddon(b);
    assert.equal(document.querySelectorAll("[data-wacnslib-notice]").length, 0, "closed when nobody needs it");
});

test("disabled library: notice offers Enable, which starts it and the plugin", async () => {
    const bd = setup();
    const lib = bd.addLib("1.0.0", false);
    const a = bd.addPlugin("Alpha", makePlugin());
    bd.startAddon(a);
    await waitForGate();
    assert.match(document.querySelector("[data-wacnslib-notice]").textContent, /WacnsLib is turned off/);
    const enable = bd.notices[0].opts.buttons.find(x => x.label === "Enable WacnsLib");
    enable.onClick();
    assert.equal(lib.enabled, true);
    assert.deepEqual(a.instance.events, ["ready"]);
    assert.equal(document.querySelectorAll("[data-wacnslib-notice]").length, 0);
    bd.stopAddon(a); bd.stopAddon(lib);
});

test("too-old library: says which versions, and the plugin stays off", () => {
    const bd = setup();
    const lib = bd.addLib("1.0.0");
    bd.startAddon(lib);
    const a = bd.addPlugin("Alpha", makePlugin("^1.4.0"));
    bd.startAddon(a);
    assert.deepEqual(a.instance.events, []);
    assert.match(document.querySelector("[data-wacnslib-notice]").textContent, /Alpha needs WacnsLib 1\.4\.0 or newer, but you have 1\.0\.0/);
    const panel = a.instance.gate.panel();
    assert.match(JSON.stringify(panel), /1\.4\.0 or newer/);
    bd.stopAddon(a);
    bd.stopAddon(lib);
});

test("a plugin whose setup throws is torn down, reported, and doesn't affect others", () => {
    const bd = setup();
    const lib = bd.addLib();
    bd.startAddon(lib);
    const bad = bd.addPlugin("Bad", makePlugin("^1.0.0", { failOnReady: true }));
    const good = bd.addPlugin("Good", makePlugin());
    bd.startAddon(bad);
    bd.startAddon(good);
    assert.deepEqual(bad.instance.events, ["ready", "teardown"]);
    assert.deepEqual(good.instance.events, ["ready"]);
    assert.ok(bd.toasts.some(([t]) => /Bad couldn't start/.test(t)));
    assert.ok(bd.log.some(([level, name]) => level === "error" && name === "Bad"), "logged under the plugin's own name");
    assert.deepEqual(lib.instance.status().consumers, ["Good"]);
    bd.stopAddon(good); bd.stopAddon(bad); bd.stopAddon(lib);
});

test("windows are told and closed when the plugin stops; settings save with types", () => {
    const bd = setup();
    const lib = bd.addLib();
    bd.startAddon(lib);
    const a = bd.addPlugin("Alpha", makePlugin());
    bd.startAddon(a);
    const api = a.instance.lib;

    const handle = api.Modals.open("Hello", function Win() { return null; }, { x: 1 });
    assert.equal(bd.modals[0].opts.size, "bd-modal-large");
    assert.equal(bd.modals[0].opts.cancelText, null);
    let told = false;
    handle.subscribe(() => { told = true; });

    const panel = api.Settings.panel(a.instance.settings, [{ type: "switch", id: "on" }, { type: "number", id: "n" }], {
        onChange: { n: v => bd.log.push(["side effect", v]) },
        changelog: { "1.0.0": [{ title: "First", items: ["x"] }] }
    });
    assert.equal(panel.settings[0].value, true);
    assert.equal(panel.settings.at(-1).id, "wacnslib-whats-new");
    panel.onChange(null, "n", "42");
    assert.equal(a.instance.settings.n, 42, "coerced to a number");
    assert.equal(bd.data.Alpha.settings.n, 42, "saved under the plugin's name");
    assert.ok(bd.log.some(e => e[0] === "side effect" && e[1] === 42));

    bd.stopAddon(a);
    assert.equal(told, true);
    assert.equal(handle.stopped, true);
    bd.stopAddon(lib);
});

test("queue: rate limits are waited out, failures counted, and stopping cancels", async () => {
    const bd = setup();
    const lib = bd.addLib();
    bd.startAddon(lib);
    const a = bd.addPlugin("Alpha", makePlugin());
    bd.startAddon(a);
    const api = a.instance.lib;

    let calls = 0;
    const job = api.Queue.run(["a", "b", "c"], async item => {
        calls++;
        if (item === "a" && calls === 1) throw Object.assign(new Error("slow down"), { status: 429, body: { retry_after: 0.01 } });
        if (item === "b") throw new Error("nope");
        return true;
    }, { gap: 100 });
    const result = await job.done;
    assert.deepEqual(result, { done: 2, failed: 1, skipped: 0, total: 3, cancelled: false });

    const slow = api.Queue.run([1, 2, 3, 4, 5], async () => true, { gap: 1000 });
    setTimeout(() => bd.stopAddon(a), 50);
    const r2 = await slow.done;
    assert.equal(r2.cancelled, true);
    assert.ok(r2.done < 5);
    bd.stopAddon(lib);
});

test("queue: after a cancel, the item in progress still counts and progress gets a final update", async () => {
    const bd = setup();
    const lib = bd.addLib();
    bd.startAddon(lib);
    const a = bd.addPlugin("Alpha", makePlugin());
    bd.startAddon(a);
    const api = a.instance.lib;
    const updates = [];
    let job;
    job = api.Queue.run(["a", "b", "c"], async item => {
        if (item === "b") { job.cancel(); await new Promise(r => setTimeout(r, 10)); }
        return true;
    }, { gap: 100, onProgress: p => updates.push(p) });
    const r = await job.done;
    assert.deepEqual(r, { done: 2, failed: 0, skipped: 0, total: 3, cancelled: true });
    assert.equal(updates.at(-1).current, null);
    bd.stopAddon(a); bd.stopAddon(lib);
});

test("a confirmation still open when the plugin stops answers no", async () => {
    const bd = setup();
    const lib = bd.addLib();
    bd.startAddon(lib);
    const a = bd.addPlugin("Alpha", makePlugin());
    bd.startAddon(a);
    const answer = a.instance.lib.Modals.confirm({ title: "Sure?", body: "x" });
    bd.stopAddon(a);
    assert.equal(await answer, false);
    bd.stopAddon(lib);
});

test("queue: a worker that really fails after a cancel counts as failed, not left", async () => {
    const bd = setup();
    const lib = bd.addLib();
    bd.startAddon(lib);
    const a = bd.addPlugin("Alpha", makePlugin());
    bd.startAddon(a);
    let job;
    job = a.instance.lib.Queue.run(["a", "b", "c"], async item => {
        if (item === "b") { job.cancel(); throw Object.assign(new Error("forbidden"), { status: 403 }); }
        return true;
    }, { gap: 100 });
    assert.deepEqual(await job.done, { done: 1, failed: 1, skipped: 0, total: 3, cancelled: true });
    bd.stopAddon(a); bd.stopAddon(lib);
});

test("settings: duplicate change events save once; a cleared number is ignored", () => {
    const bd = setup();
    const lib = bd.addLib();
    bd.startAddon(lib);
    const a = bd.addPlugin("Alpha", makePlugin());
    bd.startAddon(a);
    let calls = 0;
    const panel = a.instance.lib.Settings.panel(a.instance.settings, [{ type: "number", id: "n" }], { onChange: { n: () => calls++ } });
    panel.onChange("cat", "n", 7);
    panel.onChange(null, "n", 7);
    assert.equal(calls, 1);
    panel.onChange(null, "n", NaN);
    assert.equal(a.instance.settings.n, 7);
    bd.stopAddon(a); bd.stopAddon(lib);
});

test("a changed problem moves the plugin to the new notice; a startup crash names the plugin", async () => {
    const bd = setup();
    const lib = bd.addLib("1.0.0", false);
    const a = bd.addPlugin("Alpha", makePlugin("^1.2.0"));
    bd.startAddon(a);
    await waitForGate();
    assert.match(document.querySelector("[data-wacnslib-notice]").textContent, /turned off/);
    bd.notices[0].opts.buttons[0].onClick(); // Enable: the library starts, but it's too old
    const all = [...document.querySelectorAll("[data-wacnslib-notice]")].map(n => n.textContent);
    assert.equal(all.length, 1, all.join(" | "));
    assert.match(all[0], /needs WacnsLib 1\.2\.0 or newer/);
    bd.stopAddon(a);

    const bad = bd.addPlugin("Bad", makePlugin("^1.0.0", { failOnReady: true }));
    bd.startAddon(bad);
    assert.match(JSON.stringify(bad.instance.gate.panel()), /Bad couldn't start/);
    bd.stopAddon(bad);
    bd.stopAddon(lib);
});
