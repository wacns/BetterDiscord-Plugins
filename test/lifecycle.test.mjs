// Starting and stopping: with and without WacnsLib, and that nothing is left behind.
import test from "node:test";
import assert from "node:assert/strict";
import { setup, parseMeta, PLUGIN_CODE, tick } from "./harness.mjs";
import * as constants from "../src/constants.js";
import CHANGELOG from "../src/changelog.js";

const NOTHING_LEFT = { documentListeners: 0, windowListeners: 0, voiceListeners: 0, patches: 0, styles: [], elements: 0, classes: 0 };

test("the built file declares the WacnsLib range in its header", () => {
    const meta = parseMeta(PLUGIN_CODE);
    assert.equal(meta.name, "BulkVoiceManager");
    assert.equal(meta.version, "1.3.0");
    assert.equal(meta.wacnsLib, "^1.0.0");
    assert.match(PLUGIN_CODE, /new LibGate\(this, "\^1\.0\.0"\)/, "range compiled in from package.json");
});

test("plugin started before the library waits, then starts when the library starts", () => {
    const bd = setup();
    bd.startAddon(bd.plugin);
    assert.equal(bd.plugin.instance.gate.state, "waiting");
    assert.deepEqual(bd.leftovers(), NOTHING_LEFT, "nothing set up while waiting");

    bd.startAddon(bd.lib);
    assert.equal(bd.plugin.instance.gate.state, "ready");
    assert.ok(bd.plugin.instance.lib, "got its API");
    assert.ok(bd.styles.has("BulkVoiceManager"), "plugin CSS added");
    assert.match(bd.styles.get("BulkVoiceManager-vars"), /--bvm-accent: #5865f2/, "accent colour variable");
    assert.equal(document.querySelectorAll(".bvm-bar").length, 1, "selection bar mounted");
    assert.equal(document.querySelectorAll(".bvm-box").length, 1, "selection box mounted");
    assert.equal(bd.patches.size, 1, "channel menu patched");
    assert.equal(bd.leftovers().voiceListeners, 1, "listens to voice state changes");
    assert.equal(bd.listeners.document, 7, "seven document listeners");
    assert.equal(bd.listeners.window, 1, "window resize listener");
    assert.deepEqual(bd.lib.instance.status().consumers, ["BulkVoiceManager"]);
    assert.ok(!bd.toasts.some(([t]) => /couldn't find Discord's move function/.test(t)), "voice actions found");
    bd.cleanup();
});

test("library started first: the plugin is ready at once", () => {
    const bd = setup();
    bd.startAddon(bd.lib);
    bd.startAddon(bd.plugin);
    assert.equal(bd.plugin.instance.gate.state, "ready");
    assert.equal(document.querySelectorAll(".bvm-bar").length, 1);
    bd.cleanup();
});

test("without the library the settings panel explains what's missing", () => {
    const bd = setup();
    bd.addons.delete("WacnsLib");
    bd.startAddon(bd.plugin);
    const panel = JSON.stringify(bd.plugin.instance.getSettingsPanel());
    assert.match(panel, /BulkVoiceManager needs the WacnsLib library plugin/);
    assert.match(panel, /Get WacnsLib/);
    bd.cleanup();
});

test("stop() leaves no patches, listeners, styles, bar, box or bvm-* classes behind", () => {
    const bd = setup();
    bd.startAddon(bd.lib);
    bd.startAddon(bd.plugin);
    bd.ctrlClick(bd.row("u1"));
    assert.ok(bd.row("u1").classList.contains("bvm-selected"), "selected and highlighted");
    assert.equal(bd.plugin.instance.selectedUsers.size, 1);

    bd.stopAddon(bd.plugin);
    assert.deepEqual(bd.leftovers(), NOTHING_LEFT);
    assert.equal(bd.plugin.instance.selectedUsers.size, 0, "selection dropped");
    assert.equal(bd.plugin.instance.lib, null);
    assert.deepEqual(bd.lib.instance.status().consumers, []);

    // And it starts cleanly again.
    bd.startAddon(bd.plugin);
    assert.equal(document.querySelectorAll(".bvm-bar").length, 1);
    assert.equal(bd.listeners.document, 7);
    bd.cleanup();
});

test("library stopping tears the plugin down completely; it comes back when the library does", () => {
    const bd = setup();
    bd.startAddon(bd.lib);
    bd.startAddon(bd.plugin);
    bd.ctrlClick(bd.row("u2"));

    bd.stopAddon(bd.lib);
    assert.deepEqual(bd.leftovers(), NOTHING_LEFT);
    assert.equal(bd.plugin.instance.gate.state, "waiting");
    assert.equal(bd.plugin.instance.selectedUsers.size, 0);
    bd.plugin.instance.onSwitch(); // BetterDiscord still calls this while waiting: must not throw

    bd.startAddon(bd.lib);
    assert.equal(bd.plugin.instance.gate.state, "ready");
    assert.equal(document.querySelectorAll(".bvm-bar").length, 1);
    assert.equal(bd.patches.size, 1);
    bd.cleanup();
    assert.deepEqual(bd.leftovers(), NOTHING_LEFT);
});

test("library stopping mid-action stops it, with no late toast or leftovers", async () => {
    const bd = setup({ settings: { actionDelay: 300 } });
    bd.startAddon(bd.lib);
    bd.startAddon(bd.plugin);
    bd.openMenu("c1").find(i => i.id === "bvm-channel").items.find(i => i.id === "bvm-channel-mute").action();
    await tick(20); // first person done, now in the gap
    assert.equal(bd.calls.length, 1);

    bd.stopAddon(bd.lib);
    const toastsAtStop = bd.toasts.length;
    await tick(400);
    assert.equal(bd.calls.length, 1, "nobody else muted");
    assert.equal(bd.toasts.length, toastsAtStop, "no toast after stopping");
    assert.deepEqual(bd.leftovers(), NOTHING_LEFT);
    assert.equal(bd.plugin.instance.move, null);
    bd.cleanup();
});

test("plugin stopping mid-action also stops it quietly", async () => {
    const bd = setup({ settings: { actionDelay: 300 } });
    bd.startAddon(bd.lib);
    bd.startAddon(bd.plugin);
    bd.openMenu("c1").find(i => i.id === "bvm-channel").items.find(i => i.id === "bvm-channel-deafen").action();
    await tick(20);
    bd.stopAddon(bd.plugin);
    const toastsAtStop = bd.toasts.length;
    await tick(400);
    assert.equal(bd.calls.length, 1);
    assert.equal(bd.toasts.length, toastsAtStop);
    assert.deepEqual(bd.leftovers(), NOTHING_LEFT);
    bd.cleanup();
});

test("after an update the changelog shows what's new, including 1.3.0", () => {
    const bd = setup({ lastVersion: "1.2.0" });
    bd.startAddon(bd.lib);
    bd.startAddon(bd.plugin);
    const shown = bd.log.find(e => e[0] === "changelog")?.[1];
    assert.ok(shown, "changelog shown");
    assert.equal(shown.title, "BulkVoiceManager");
    assert.match(JSON.stringify(shown.changes), /Now uses WacnsLib/);
    assert.equal(bd.data.BulkVoiceManager.version, "1.3.0");
    assert.ok(Object.keys(CHANGELOG)[0] === "1.3.0", "1.3.0 is the top entry");
    bd.cleanup();
});

test("permission constants match WacnsLib's FLAGS", () => {
    const bd = setup();
    bd.startAddon(bd.lib);
    bd.startAddon(bd.plugin);
    const { FLAGS } = bd.plugin.instance.lib.Permissions;
    assert.equal(constants.MUTE_MEMBERS, FLAGS.MUTE_MEMBERS);
    assert.equal(constants.DEAFEN_MEMBERS, FLAGS.DEAFEN_MEMBERS);
    assert.equal(constants.MOVE_MEMBERS, FLAGS.MOVE_MEMBERS);
    bd.cleanup();
});
