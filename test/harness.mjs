// Shared test setup: the BUILT BulkVoiceManager.plugin.js and the built ../WacnsLib/0WacnsLib.plugin.js, run inside a
// small fake BetterDiscord on a jsdom page with a fake voice channel list. Adapted from WacnsLib's
// test/lifecycle.test.mjs. Run `npm run build` first (npm test does not build).
//
// This file has no tests of its own; node --test just loads it.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const libRoot = path.resolve(root, "..", "WacnsLib");

export const PLUGIN_CODE = fs.readFileSync(path.join(root, "BulkVoiceManager.plugin.js"), "utf8");
export const LIB_CODE = fs.readFileSync(path.join(libRoot, "0WacnsLib.plugin.js"), "utf8");

// jsdom: this repo's own copy if installed, otherwise WacnsLib's (no extra install needed).
function loadJsdom() {
    for (const from of [path.join(root, "package.json"), path.join(libRoot, "package.json")]) {
        try { return createRequire(from)("jsdom"); }
        catch { /* try the next one */ }
    }
    throw new Error("jsdom not found: run npm install in ../WacnsLib (or add jsdom here)");
}
const { JSDOM } = loadJsdom();

/** The meta header BetterDiscord reads (`@name`, `@version`, `@wacnsLib`, ...). */
export function parseMeta(code) {
    const block = /\/\*\*([\s\S]*?)\*\//.exec(code)?.[1] ?? "";
    return Object.fromEntries([...block.matchAll(/^\s*\*\s*@(\w+)\s+(.*)$/gm)].map(m => [m[1], m[2].trim()]));
}

export const tick = (ms = 0) => new Promise(r => setTimeout(r, ms));

const PAGE = `<!DOCTYPE html><body>
<div id="channels">
  <div data-list-item-id="channels___c1">Lobby</div>
  <div class="voiceUser_abc" data-uid="u1">One</div>
  <div class="voiceUser_abc" data-uid="u2">Two</div>
  <div class="voiceUser_abc" data-uid="me">Me</div>
  <div data-list-item-id="channels___c2">AFK</div>
  <div data-list-item-id="channels___t1">general</div>
</div></body>`;

/**
 * Sets up a fresh fake BetterDiscord + Discord. Returns handles to everything a test needs to drive and inspect.
 * @param {object} [opts]
 * @param {object} [opts.settings]  saved BulkVoiceManager settings to start with
 * @param {string} [opts.lastVersion]  the BulkVoiceManager version "seen" before (to test the changelog)
 */
export function setup({ settings, lastVersion } = {}) {
    const dom = new JSDOM(PAGE);
    const win = dom.window;
    globalThis.window = win;
    globalThis.document = win.document;
    globalThis.CSS = win.CSS ?? { escape: s => s };
    globalThis.MutationObserver = win.MutationObserver;
    globalThis.Element = win.Element;
    globalThis.requestAnimationFrame = cb => setTimeout(cb, 0);
    globalThis.cancelAnimationFrame = id => clearTimeout(id);
    win.open = () => null;

    const log = [], toasts = [], notices = [], modals = [], styles = new Map(), patches = new Map();
    const data = {};
    if (settings) (data.BulkVoiceManager ??= {}).settings = { ...settings };
    if (lastVersion) (data.BulkVoiceManager ??= {}).version = lastVersion;
    const addons = new Map();

    // Count listeners on document and window, so tests can check that stopping removes every one.
    // (jsdom adds a few of its own: mouseover/mouseout for :hover matching, load. Those aren't counted.)
    const JSDOM_OWN = new Set(["mouseover", "mouseout", "load"]);
    const listeners = { document: 0, window: 0 };
    for (const [key, target] of [["document", win.document], ["window", win]]) {
        const add = target.addEventListener.bind(target);
        const remove = target.removeEventListener.bind(target);
        const live = new Set();
        const id = (type, fn, opts) => `${type}|${typeof opts === "object" ? !!opts?.capture : !!opts}|${fnId(fn)}`;
        target.addEventListener = (type, fn, opts) => {
            const k = id(type, fn, opts);
            if (!JSDOM_OWN.has(type) && !live.has(k)) { live.add(k); listeners[key]++; }
            add(type, fn, opts);
        };
        target.removeEventListener = (type, fn, opts) => {
            const k = id(type, fn, opts);
            if (live.delete(k)) listeners[key]--;
            remove(type, fn, opts);
        };
    }

    // ---- fake Discord ----
    const channels = {
        c1: { id: "c1", name: "Lobby", type: 2, guild_id: "g1", position: 0 },
        c2: { id: "c2", name: "AFK", type: 2, guild_id: "g1", position: 1 },
        t1: { id: "t1", name: "general", type: 0, guild_id: "g1", position: 2 }
    };
    const voice = {
        u1: { userId: "u1", channelId: "c1", mute: false, deaf: false },
        u2: { userId: "u2", channelId: "c1", mute: false, deaf: false },
        me: { userId: "me", channelId: "c1", mute: false, deaf: false }
    };
    const voiceListeners = new Set();
    const emitVoice = () => [...voiceListeners].forEach(fn => fn());
    const perms = { allowed: true };

    const stores = {
        VoiceStateStore: {
            getVoiceStateForUser: id => voice[id] ?? null,
            getVoiceStatesForChannel: cid => Object.fromEntries(Object.values(voice).filter(s => s.channelId === cid).map(s => [s.userId, s])),
            addChangeListener: fn => voiceListeners.add(fn),
            removeChangeListener: fn => voiceListeners.delete(fn)
        },
        ChannelStore: {
            getChannel: id => channels[id] ?? null,
            getMutableGuildChannelsForGuild: () => ({ ...channels })
        },
        GuildChannelStore: {
            getChannels: () => ({ VOCAL: [{ channel: channels.c1 }, { channel: channels.c2 }] })
        },
        PermissionStore: { can: () => perms.allowed },
        SelectedGuildStore: { getGuildId: () => "g1" },
        UserStore: {
            getCurrentUser: () => ({ id: "me" }),
            getUser: id => ({ id, username: id, getAvatarURL: () => null })
        }
    };

    // Discord's voice moderation actions. Every call is recorded with its start/end time and how many were in flight;
    // `failures` lets a test make the next call(s) for a user throw.
    const calls = [];
    const failures = [];
    let inFlight = 0;
    let maxInFlight = 0;
    const hooks = { onCall: null, callMs: 5 };
    const voiceCall = (method, apply) => async (guildId, userId, value) => {
        const call = { method, guildId, userId, value, start: Date.now(), end: null, ok: false };
        calls.push(call);
        inFlight++;
        maxInFlight = Math.max(maxInFlight, inFlight);
        try {
            hooks.onCall?.(call);
            await tick(hooks.callMs);
            const i = failures.findIndex(f => f.userId === userId && f.method === method);
            if (i !== -1) throw failures.splice(i, 1)[0].error;
            apply(userId, value);
            call.ok = true;
            emitVoice();
        }
        finally {
            inFlight--;
            call.end = Date.now();
        }
    };
    const VoiceActions = {
        setChannel: voiceCall("setChannel", (id, cid) => {
            if (cid === null) delete voice[id];
            else voice[id].channelId = cid;
        }),
        setServerMute: voiceCall("setServerMute", (id, v) => { voice[id].mute = v; }),
        setServerDeaf: voiceCall("setServerDeaf", (id, v) => { voice[id].deaf = v; })
    };
    const RestAPI = { get() {}, post() {}, put() {}, patch() {}, del() {} };
    const modules = [VoiceActions, RestAPI];

    // ---- fake BetterDiscord ----
    const scoped = name => ({
        Data: { load: k => data[name]?.[k], save: (k, v) => { (data[name] ??= {})[k] = structuredClone(v); }, delete: k => { delete data[name]?.[k]; } },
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
            box.append(el);
            document.body.append(box);
            notices.push({ el, opts });
            return () => box.remove();
        },
        showConfirmationModal: (title, content, opts) => {
            const key = `m${modals.length}`;
            modals.push({ key, title, content, opts });
            return key;
        },
        showChangelogModal: o => log.push(["changelog", o]),
        buildSettingsPanel: o => o
    };
    BdApi.ContextMenu = {
        patch: (navId, cb) => { patches.set(cb, navId); return () => patches.delete(cb); },
        buildItem: i => i,
        buildMenu: i => i,
        open: () => {}
    };
    BdApi.ReactUtils = {
        // Each fake voice-list row carries its user id; real Discord has it in the React props.
        getInternalInstance: el => (el?.dataset?.uid ? { memoizedProps: { userId: el.dataset.uid }, return: null } : null)
    };
    BdApi.Webpack = {
        getStore: name => stores[name] ?? null,
        getModule: filter => modules.find(m => { try { return filter(m); } catch { return false; } }) ?? null,
        getBySource: () => null,
        Filters: {
            byKeys: (...keys) => m => keys.every(k => m?.[k] !== undefined),
            byStrings: () => () => false
        }
    };
    BdApi.Plugins = {
        get: id => addons.get(id),
        getAll: () => [...addons.values()],
        isEnabled: id => !!addons.get(id)?.enabled,
        enable: id => { const a = addons.get(id); if (!a || a.enabled) return; a.enabled = true; startAddon(a); }
    };
    globalThis.BdApi = BdApi;

    // How BetterDiscord runs a plugin: evaluate its file, construct with the meta header, call start().
    function startAddon(addon) {
        if (!addon.instance) {
            const module = { exports: {} };
            new Function("module", "exports", "require", addon.code)(module, module.exports, () => ({}));
            addon.instance = new module.exports(addon);
        }
        addon.enabled = true;
        addon.instance.start();
    }
    function stopAddon(addon) {
        addon.instance?.stop();
    }
    const addAddon = (code, enabled = true) => {
        const meta = parseMeta(code);
        const addon = { ...meta, id: meta.name, code, enabled };
        addons.set(addon.id, addon);
        return addon;
    };
    const lib = addAddon(LIB_CODE);
    const plugin = addAddon(PLUGIN_CODE);

    /** Opens the channel's right-click menu through every patch, returning what was added. */
    function openMenu(channelId) {
        const tree = { props: { children: [] } };
        for (const [cb, navId] of patches) if (navId === "channel-context") cb(tree, { channel: channels[channelId] });
        return tree.props.children;
    }

    /** Ctrl+click on an element (mousedown, mouseup, click), like a person selecting in the voice list. */
    function ctrlClick(el) {
        const opts = { bubbles: true, cancelable: true, ctrlKey: true, button: 0, clientX: 10, clientY: 10 };
        el.dispatchEvent(new win.MouseEvent("mousedown", opts));
        el.dispatchEvent(new win.MouseEvent("mouseup", opts));
        el.dispatchEvent(new win.MouseEvent("click", opts));
    }

    const row = uid => document.querySelector(`[data-uid="${uid}"]`);

    /** Things that must all be gone when the plugin is not running. */
    function leftovers() {
        return {
            documentListeners: listeners.document,
            windowListeners: listeners.window,
            voiceListeners: voiceListeners.size,
            patches: patches.size,
            styles: [...styles.keys()].filter(k => k.startsWith("BulkVoiceManager")),
            elements: document.querySelectorAll(".bvm-bar, .bvm-box").length,
            classes: [...document.querySelectorAll("*")].filter(el => [...el.classList].some(c => c.startsWith("bvm-"))).length
        };
    }

    /** Stops everything and clears the gate's timer, so a test file never hangs. */
    function cleanup() {
        for (const a of [plugin, lib]) {
            try { a.instance?.stop(); } catch { /* already stopped */ }
        }
        clearTimeout(plugin.instance?.gate?.timer);
    }

    return {
        win, log, toasts, notices, modals, styles, data, patches, addons, listeners, channels, voice, perms, stores,
        calls, failures, hooks, VoiceActions, emitVoice,
        get maxInFlight() { return maxInFlight; },
        lib, plugin, startAddon, stopAddon, openMenu, ctrlClick, row, leftovers, cleanup
    };
}

/** Labels of a menu's items, submenus as { label: [children] }, separators as "---". */
export function labels(items) {
    return items.map(i => (i.type === "separator" ? "---" : i.items ? { [i.label]: labels(i.items) } : i.label));
}

/** Finds a menu item by id anywhere in the tree. */
export function findItem(items, id) {
    for (const i of items) {
        if (i.id === id) return i;
        const inner = i.items && findItem(i.items, id);
        if (inner) return inner;
    }
    return null;
}

const fnIds = new WeakMap();
let nextFnId = 0;
function fnId(fn) {
    if (!fnIds.has(fn)) fnIds.set(fn, ++nextFnId);
    return fnIds.get(fn);
}
