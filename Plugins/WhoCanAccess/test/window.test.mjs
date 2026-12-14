// End to end without a browser: the built WacnsLib and WhoCanAccess plugin files inside a fake BetterDiscord,
// with the real window rendered by React into jsdom. `npm test` at the repository root builds everything first.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LIB_FILE = path.join(root, "..", "..", "Library", "0WacnsLib.plugin.js");
const PLUGIN_FILE = path.join(root, "WhoCanAccess.plugin.js");
const skip = !fs.existsSync(LIB_FILE) && "the library isn't built (run npm run build)";

const bit = n => 1n << BigInt(n);
const VIEW = bit(10), SEND = bit(11), READ = bit(16), ADMIN = bit(3);
const G = "900";

async function setup({ libVersion = "1.0.0", timeoutMs = 0 } = {}) {
    const dom = new JSDOM("<!DOCTYPE html><body></body>", { pretendToBeVisual: true });
    Object.assign(globalThis, { window: dom.window, document: dom.window.document, CSS: dom.window.CSS ?? { escape: s => s }, HTMLElement: dom.window.HTMLElement, Node: dom.window.Node, MouseEvent: dom.window.MouseEvent, KeyboardEvent: dom.window.KeyboardEvent, Event: dom.window.Event });
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const React = (await import("react")).default;
    const ReactDOM = await import("react-dom/client");
    const { act } = await import("react");

    const roles = {
        [G]: { id: G, name: "@everyone", permissions: VIEW | SEND | READ, position: 0 },
        r1: { id: "r1", name: "Admin", permissions: ADMIN, position: 3, color: 0xe67e22 },
        r2: { id: "r2", name: "Staff", permissions: 0n, position: 2, color: 0x1abc9c },
        r3: { id: "r3", name: "Member", permissions: 0n, position: 1 }
    };
    const members = [
        { userId: "u0", roles: [] },
        { userId: "u1", roles: ["r1"] },
        { userId: "u2", roles: ["r2"], communicationDisabledUntil: timeoutMs ? new Date(Date.now() + timeoutMs).toISOString() : null },
        { userId: "u3", roles: ["r3"] },
        { userId: "u4", roles: ["r2"] }
    ];
    const users = Object.fromEntries(members.map((m, i) => [m.userId, { id: m.userId, username: `user${i}`, globalName: `Person ${i}`, getAvatarURL: () => null }]));
    const channel = {
        id: "c1", guild_id: G, name: "staff", type: 0, parent_id: null,
        permissionOverwrites: {
            [G]: { id: G, type: 0, allow: 0n, deny: VIEW },
            r2: { id: "r2", type: 0, allow: VIEW, deny: 0n },
            u4: { id: "u4", type: 1, allow: 0n, deny: VIEW }
        }
    };
    const listeners = new Set();
    const mk = o => Object.assign({ addChangeListener: f => listeners.add(f), removeChangeListener: f => listeners.delete(f) }, o);
    const discord = {
        GuildMemberStore: mk({ getMembers: () => members, getMember: (g, u) => members.find(m => m.userId === u) }),
        GuildRoleStore: mk({ getRolesSnapshot: () => roles }),
        GuildStore: mk({ getGuild: () => ({ id: G, ownerId: "u0" }) }),
        ChannelStore: mk({ getChannel: id => (id === "c1" ? channel : null) }),
        UserStore: mk({ getUser: id => users[id], getCurrentUser: () => users.u2 }),
        PermissionStore: mk({ can: () => true }),
        GuildMemberCountStore: mk({ getMemberCount: () => 5 })
    };

    const log = [], toasts = [], modals = [], styles = new Map(), data = {}, patches = new Map(), addons = new Map();
    const scoped = name => ({
        Data: { load: k => data[name]?.[k], save: (k, v) => { (data[name] ??= {})[k] = v; } },
        Logger: Object.fromEntries(["error", "warn", "info", "log"].map(l => [l, (...a) => log.push([l, name, ...a])])),
        DOM: { addStyle: (id, css) => (css === undefined ? styles.set(name, id) : styles.set(id, css)), removeStyle: (id = name) => styles.delete(id) },
        Patcher: { unpatchAll: () => {} }
    });
    class BdApi { constructor(name) { Object.assign(this, scoped(name)); } }
    Object.assign(BdApi, {
        React,
        Components: {},
        Logger: Object.fromEntries(["error", "warn", "info", "log"].map(l => [l, (n, ...a) => log.push([l, n, ...a])])),
        DOM: { addStyle: (id, css) => styles.set(id, css), removeStyle: id => styles.delete(id) },
        UI: {
            showToast: (t, o) => toasts.push([t, o?.type]),
            showNotice: () => () => {},
            showChangelogModal: () => {},
            buildSettingsPanel: o => o,
            showConfirmationModal: (title, content, opts) => {
                const host = document.createElement("div");
                document.body.append(host);
                const rootEl = ReactDOM.createRoot(host);
                act(() => rootEl.render(content));
                const m = { key: `m${modals.length}`, title, host, root: rootEl, opts };
                modals.push(m);
                return m.key;
            }
        },
        ContextMenu: {
            patch: (navId, cb) => { patches.set(cb, navId); return () => patches.delete(cb); },
            buildItem: i => i, buildMenu: i => i,
            open: (e, items) => log.push(["menu", items])
        },
        Webpack: { getStore: n => discord[n] ?? null, getModule: () => null, getBySource: () => null, Filters: { byKeys: () => () => false, byStrings: () => () => false } },
        Plugins: {
            get: id => addons.get(id),
            getAll: () => [...addons.values()],
            isEnabled: id => !!addons.get(id)?.enabled,
            enable: () => {}
        }
    });
    globalThis.BdApi = BdApi;

    const load = (id, file, extra = {}) => {
        const module = { exports: {} };
        new Function("module", "exports", "require", fs.readFileSync(file, "utf8"))(module, module.exports, () => ({}));
        const addon = { id, name: id, enabled: true, ...extra };
        addon.instance = new module.exports(addon);
        addons.set(id, addon);
        return addon;
    };
    const lib = load("WacnsLib", LIB_FILE, { version: libVersion });
    const plugin = load("WhoCanAccess", PLUGIN_FILE, { version: "1.0.0", wacnsLib: "^1.0.0" });
    const text = () => modals.at(-1)?.host.textContent ?? "";
    const click = el => act(() => { el.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })); });
    return { lib, plugin, patches, modals, styles, toasts, log, data, act, text, click, channel, listeners };
}

test("the menu item opens a window that lists who can see the channel, with reasons", { skip }, async () => {
    const t = await setup();
    t.lib.instance.start();
    t.plugin.instance.start();
    assert.ok(t.styles.has("WhoCanAccess"));

    const tree = { props: { children: ["group", "copyId"] } };
    [...t.patches.keys()][0](tree, { channel: t.channel });
    const group = tree.props.children[1];
    assert.equal(group.type, "group", "own group, before the last one");
    const item = group.items[0];
    assert.equal(item.label, "Who can access");

    t.act(() => item.action());
    assert.equal(t.modals[0].title, "Who can access #staff");
    assert.equal(t.modals[0].opts.size, "bd-modal-large");
    const can = t.text();
    assert.match(can, /Person 0/); assert.match(can, /Server owner/);
    assert.match(can, /Person 1/); assert.match(can, /Administrator via @Admin/);
    assert.match(can, /Person 2/); assert.match(can, /Allowed here for @Staff/);
    assert.doesNotMatch(can, /Person 3/);
    assert.match(can, /All 5 members are loaded/);

    // Can't tab: Person 3 (no role allows it) and Person 4 (personally denied).
    const tabs = [...t.modals[0].host.querySelectorAll('[role="tab"]')];
    t.click(tabs[1]);
    const cant = t.text();
    assert.match(cant, /Person 3[\s\S]*Denied for @everyone here/);
    assert.match(cant, /Person 4[\s\S]*Denied for them personally/);

    // Expanding a row shows the steps.
    const row = [...t.modals[0].host.querySelectorAll(".wca-row")].find(r => r.textContent.includes("Person 4"));
    t.click(row);
    assert.match(t.text(), /Member override/);

    // Roles tab is always complete.
    t.click(tabs[2]);
    assert.match(t.text(), /Staff[\s\S]*Allowed here for @Staff/);
    assert.match(t.text(), /@everyone[\s\S]*Denied for @everyone here/);

    // Right-click a member: the library's standard items, no "Message" on your own row (you are Person 2).
    t.click(tabs[0]);
    const mine = [...t.modals[0].host.querySelectorAll(".wca-row")].find(r => r.textContent.includes("Person 2"));
    t.act(() => mine.dispatchEvent(new window.MouseEvent("contextmenu", { bubbles: true, cancelable: true })));
    const menu = t.log.findLast(e => e[0] === "menu")[1];
    assert.deepEqual(menu.map(i => i.label ?? i.type), ["Open profile", "separator", "Copy username", "Copy user ID"]);

    t.act(() => t.plugin.instance.stop());
    assert.equal(t.patches.size, 0);
    assert.ok(!t.styles.has("WhoCanAccess"));
    assert.match(t.text(), /WhoCanAccess or WacnsLib was turned off/, "open window told it stopped (no close function in the fake)");
    t.lib.instance.stop();
});

test("switching the permission and searching", { skip }, async () => {
    const t = await setup();
    t.lib.instance.start();
    t.plugin.instance.start();
    const tree = { props: { children: [] } };
    [...t.patches.keys()][0](tree, { channel: t.channel });
    t.act(() => tree.props.children[0].items[0].action());
    const host = t.modals[0].host;

    const select = host.querySelector("select");
    t.act(() => {
        Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set.call(select, "SEND_MESSAGES");
        select.dispatchEvent(new window.Event("change", { bubbles: true }));
    });
    assert.match(t.text(), /Person 2[\s\S]*Server role @everyone/, "Send Messages comes from @everyone for Staff");

    const search = host.querySelector('input[type="search"]');
    t.act(() => {
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(search, "person 1");
        search.dispatchEvent(new window.Event("input", { bubbles: true }));
    });
    assert.match(t.text(), /Person 1/);
    assert.doesNotMatch(t.text(), /Person 2/);
    t.plugin.instance.stop();
    t.lib.instance.stop();
});

test("settings save through the library and the panel offers What's new", { skip }, async () => {
    const t = await setup();
    t.lib.instance.start();
    t.plugin.instance.start();
    const panel = t.plugin.instance.getSettingsPanel();
    assert.equal(panel.settings[0].id, "includeBots");
    assert.equal(panel.settings[0].value, true);
    assert.equal(panel.settings.at(-1).id, "wacnslib-whats-new");
    panel.onChange(null, "includeBots", false);
    assert.equal(t.data.WhoCanAccess.settings.includeBots, false);
    t.plugin.instance.stop();
    t.lib.instance.stop();
});

test("without the library it explains instead of crashing", { skip }, async () => {
    const t = await setup({ libVersion: "0.9.0" });
    t.lib.instance.start();
    t.plugin.instance.start();
    assert.equal(t.patches.size, 0, "nothing set up");
    const panel = JSON.stringify(t.plugin.instance.getSettingsPanel());
    assert.match(panel, /needs WacnsLib 1\.0\.0 or newer, but you have 0\.9\.0/);
    t.plugin.instance.stop();
    t.lib.instance.stop();
});

test("a timeout that ends while the window is open updates the list", { skip }, async () => {
    const t = await setup({ timeoutMs: 300 });
    t.lib.instance.start();
    t.plugin.instance.start();
    const tree = { props: { children: [] } };
    [...t.patches.keys()][0](tree, { channel: t.channel });
    t.act(() => tree.props.children[0].items[0].action());
    const host = t.modals[0].host;
    const select = host.querySelector("select");
    t.act(() => {
        Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set.call(select, "SEND_MESSAGES");
        select.dispatchEvent(new window.Event("change", { bubbles: true }));
    });
    assert.doesNotMatch(t.text().split("Person")[0] + t.text(), /Person 2user2Server role/, "timed out: not in Can yet");
    await t.act(() => new Promise(r => setTimeout(r, 500)));
    assert.match(t.text(), /Person 2user2Server role @everyone/, "timeout over: now listed");
    t.act(() => t.plugin.instance.stop());
    t.lib.instance.stop();
});
