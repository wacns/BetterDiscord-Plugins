// Pure logic: no BetterDiscord or Discord needed.
import test from "node:test";
import assert from "node:assert/strict";
import { checkRange, parseVersion, compareVersions } from "../src/version.js";
import { createDisposer } from "../src/disposer.js";
import { mergeSettings, fillValues } from "../src/settings.js";
import { pickChanges } from "../src/changelog.js";
import { insertItems } from "../src/contextMenu.js";
import { retryAfterMs, sleep } from "../src/queue.js";
import { FLAGS, toBig, has, isTimedOut, isQuarantined, isObfuscated, compareIds, isMemberOverwrite } from "../src/permissions.js";

test("version parsing is strict", () => {
    assert.deepEqual(parseVersion("1.2.3"), [1, 2, 3]);
    for (const bad of ["1.2", "1.2.3.4", "v1.2.3", "1.2.x", "", null, "1.2.3-beta"]) assert.equal(parseVersion(bad), null, String(bad));
    assert.ok(compareVersions("1.10.0", "1.9.9") > 0);
    assert.equal(compareVersions("1.2", "1.2.0"), 0);
});

test("caret ranges: same major, at least the version asked for", () => {
    assert.deepEqual(checkRange("1.3.0", "^1.3.0"), { ok: true });
    assert.deepEqual(checkRange("1.9.2", "^1.3.0"), { ok: true });
    assert.equal(checkRange("1.2.9", "^1.3.0").reason, "too-old");
    assert.equal(checkRange("0.9.0", "^1.0.0").reason, "too-old");
    assert.equal(checkRange("2.0.0", "^1.3.0").reason, "plugin-too-old");
    for (const bad of [">=1.0.0", "1.0.0", "^1.0", "~1.0.0", "", undefined]) assert.equal(checkRange("1.0.0", bad).reason, "bad-range", String(bad));
    assert.equal(checkRange("garbage", "^1.0.0").reason, "bad-version");
    const r = checkRange("1.2.0", "^1.5.0");
    assert.equal(r.have, "1.2.0");
    assert.equal(r.need, "^1.5.0");
});

test("disposer runs cleanups newest first, survives failures, and cleans late additions at once", () => {
    const order = [], errors = [];
    const d = createDisposer((what, e) => errors.push(e.message));
    d.add(() => order.push(1));
    d.add(() => { throw new Error("boom"); });
    const remove3 = d.add(() => order.push(3));
    d.add(() => order.push(4));
    remove3(); // runs now and is forgotten
    assert.deepEqual(order, [3]);
    d.dispose();
    assert.deepEqual(order, [3, 4, 1]);
    assert.deepEqual(errors, ["boom"]);
    d.dispose(); // twice is fine
    let late = false;
    d.add(() => { late = true; });
    assert.equal(late, true);
    assert.equal(typeof d.timeout(() => {}, 10), "function"); // no timer scheduled after dispose
});

test("disposer: listeners, throttled store listeners, timers", async () => {
    const d = createDisposer(() => {});
    const target = new EventTarget();
    let hits = 0;
    d.listen(target, "x", () => hits++);
    target.dispatchEvent(new Event("x"));
    const listeners = new Set();
    const store = { addChangeListener: f => listeners.add(f), removeChangeListener: f => listeners.delete(f) };
    let storeHits = 0;
    d.storeListener(store, () => storeHits++, { throttle: 20 });
    listeners.forEach(f => { f(); f(); f(); });
    await sleep(40);
    assert.equal(storeHits, 1, "a burst calls once");
    let fired = false;
    d.timeout(() => { fired = true; }, 5);
    await sleep(20);
    assert.equal(fired, true);
    let never = false;
    d.timeout(() => { never = true; }, 30);
    d.dispose();
    await sleep(50);
    assert.equal(never, false, "dispose clears pending timers");
    target.dispatchEvent(new Event("x"));
    assert.equal(hits, 1, "dispose removes event listeners");
    assert.equal(listeners.size, 0, "dispose unsubscribes stores");
});

test("settings merge keeps defaults' keys and types", () => {
    const defaults = { a: true, n: 250, s: "ctrl" };
    assert.deepEqual(mergeSettings(defaults, { a: false, n: "300", s: "alt", extra: 1 }), { a: false, n: 250, s: "alt" });
    assert.deepEqual(mergeSettings(defaults, null), defaults);
    const filled = fillValues([{ id: "a" }, { type: "category", settings: [{ id: "n" }, { id: "s", value: "x" }] }], { a: false, n: 5, s: "y" });
    assert.equal(filled[0].value, false);
    assert.equal(filled[1].settings[0].value, 5);
    assert.equal(filled[1].settings[1].value, "x", "explicit values win");
});

test("changelog picks versions after the last one seen, newest first", () => {
    const log = { "1.0.0": [{ title: "A", items: [] }], "1.1.0": [{ title: "B", items: [] }], "1.2.0": [{ title: "C", items: [] }], "2.0.0": [{ title: "Future", items: [] }] };
    assert.deepEqual(pickChanges(log, "1.2.0", "1.0.0").map(s => s.title), ["C (v1.2.0)", "B (v1.1.0)"]);
    assert.deepEqual(pickChanges(log, "1.2.0").map(s => s.title), ["C"]);
    assert.deepEqual(pickChanges(log, "1.2.0", "1.2.0"), []);
});

test("menu insertion handles array, single and empty children", () => {
    const a = { props: { children: ["g1", "copyId"] } };
    insertItems(a, ["x"], "beforeLast");
    assert.deepEqual(a.props.children, ["g1", "x", "copyId"]);
    const b = { props: { children: "only" } };
    insertItems(b, ["x"]);
    assert.deepEqual(b.props.children, ["only", "x"]);
    const c = { props: {} };
    insertItems(c, ["x"], "beforeLast");
    assert.deepEqual(c.props.children, ["x"]);
    assert.equal(insertItems(null, ["x"]), false);
});

test("rate-limit waits", () => {
    assert.equal(retryAfterMs({ status: 429, body: { retry_after: 2 } }), 2050);
    assert.equal(retryAfterMs({ statusCode: 429, retryAfter: 0.1 }), 300);
    assert.equal(retryAfterMs({ status: 500 }), null);
    assert.equal(retryAfterMs(new Error("x")), null);
});

test("permission helpers", () => {
    assert.equal(FLAGS.MOVE_MEMBERS, 1n << 24n);
    assert.equal(FLAGS.SET_VOICE_CHANNEL_STATUS, 1n << 48n);
    assert.equal(toBig("1024"), 1024n);
    assert.equal(has("1024", FLAGS.VIEW_CHANNEL), true);
    assert.equal(has(0, FLAGS.VIEW_CHANNEL), false);
    assert.equal(isTimedOut({ communicationDisabledUntil: new Date(Date.now() + 1e5).toISOString() }), true);
    assert.equal(isQuarantined({ flags: 1 << 10 }), true);
    assert.equal(isObfuscated({ flags: 1 << 17 }), true);
    assert.ok(compareIds("99", "100") < 0);
    assert.equal(isMemberOverwrite({ type: "member" }), true);
    assert.equal(Object.isFrozen(FLAGS), true);
});

test("discord cache: probes don't report misses; real misses are retried later", async () => {
    globalThis.BdApi = { Logger: { warn: () => {} }, Webpack: { getStore: () => null, getModule: () => null, Filters: { byKeys: () => () => false, byStrings: () => () => false } } };
    const { createDiscordCache } = await import("../src/discord.js");
    let t = 0;
    const c = createDiscordCache({ retryMs: 100, now: () => t });
    assert.equal(c.module("a", [() => false], { probe: true }), null);
    assert.equal(c.store("Missing"), null);
    assert.deepEqual(c.status(), { "store:Missing": "missing" });
    globalThis.BdApi.Webpack.getStore = () => ({ found: true });
    assert.equal(c.store("Missing"), null, "cached until the retry window passes");
    t = 200;
    assert.deepEqual(c.store("Missing"), { found: true });
    assert.deepEqual(c.status(), { "store:Missing": "ok" });
});
