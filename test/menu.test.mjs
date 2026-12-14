// The channel right-click menu.
import test from "node:test";
import assert from "node:assert/strict";
import { setup, labels, findItem } from "./harness.mjs";

function started() {
    const bd = setup();
    bd.startAddon(bd.lib);
    bd.startAddon(bd.plugin);
    return bd;
}

test("a voice channel with people shows Move to / Mute / Deafen / Disconnect for everyone (not you)", () => {
    const bd = started();
    const items = bd.openMenu("c1");
    assert.deepEqual(labels(items), [
        "---",
        { "Everyone here (2)": [{ "Move to": ["AFK"] }, "Mute 2", "Deafen 2", "Disconnect 2"] }
    ]);
    assert.ok(findItem(items, "bvm-channel-moveto-c2"));
    assert.equal(findItem(items, "bvm-channel-disconnect").color, "danger");
    assert.equal(findItem(items, "bvm-channel-mute").disabled, false);
    bd.cleanup();
});

test("once everyone is muted the item turns into Unmute", () => {
    const bd = started();
    bd.voice.u1.mute = true;
    bd.voice.u2.mute = true;
    const items = bd.openMenu("c1");
    assert.equal(findItem(items, "bvm-channel-mute"), null);
    assert.equal(findItem(items, "bvm-channel-unmute").label, "Unmute 2");
    bd.cleanup();
});

test("without permission nothing is added", () => {
    const bd = started();
    bd.perms.allowed = false;
    assert.deepEqual(bd.openMenu("c1"), []);
    bd.cleanup();
});

test("text channels and empty voice channels get nothing", () => {
    const bd = started();
    assert.deepEqual(bd.openMenu("t1"), []);
    assert.deepEqual(bd.openMenu("c2"), []);
    bd.cleanup();
});

test("with a selection: Move N selected here, Selected (N) and Clear selection", () => {
    const bd = started();
    bd.ctrlClick(bd.row("u1"));
    const items = bd.openMenu("c2");
    assert.deepEqual(labels(items), [
        "---",
        "Move 1 selected here",
        { "Selected (1)": ["Mute 1", "Deafen 1", "Disconnect 1"] },
        "Clear selection (1)"
    ]);
    findItem(items, "bvm-clear").action();
    assert.equal(bd.plugin.instance.selectedUsers.size, 0);
    assert.ok(!bd.row("u1").classList.contains("bvm-selected"));
    bd.cleanup();
});

test("Ctrl+click on a voice channel's name selects everyone in it, again deselects", () => {
    const bd = started();
    bd.ctrlClick(document.querySelector('[data-list-item-id="channels___c1"]'));
    assert.deepEqual([...bd.plugin.instance.selectedUsers].sort(), ["me", "u1", "u2"]);
    assert.match(document.querySelector(".bvm-title").textContent, /3 selected/);
    assert.ok(!document.querySelector(".bvm-bar").classList.contains("bvm-hidden"), "bar visible");
    bd.ctrlClick(document.querySelector('[data-list-item-id="channels___c1"]'));
    assert.equal(bd.plugin.instance.selectedUsers.size, 0);
    assert.ok(document.querySelector(".bvm-bar").classList.contains("bvm-hidden"), "bar hidden");
    bd.cleanup();
});

test("items are disabled while an action is running", async () => {
    const bd = setup({ settings: { actionDelay: 300 } });
    bd.startAddon(bd.lib);
    bd.startAddon(bd.plugin);
    findItem(bd.openMenu("c1"), "bvm-channel-deafen").action();
    const items = bd.openMenu("c1");
    assert.equal(findItem(items, "bvm-channel-mute").disabled, true);
    bd.cleanup();
});
