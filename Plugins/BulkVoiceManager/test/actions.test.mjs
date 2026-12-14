// Running actions: one person at a time, rate limits, confirmations, stopping, and the end-of-run messages.
import test from "node:test";
import assert from "node:assert/strict";
import { setup, findItem, tick } from "./harness.mjs";

function started(settings) {
    const bd = setup({ settings });
    bd.startAddon(bd.lib);
    bd.startAddon(bd.plugin);
    return bd;
}

/** Waits until the plugin has no action running. */
async function settle(bd, limit = 5000) {
    const until = Date.now() + limit;
    while (bd.plugin.instance.move && Date.now() < until) await tick(10);
    assert.equal(bd.plugin.instance.move, null, "action finished");
}

const rateLimit = () => Object.assign(new Error("You are being rate limited."), { status: 429, body: { retry_after: 0.01 } });

test("Mute everyone here: once per person, one at a time with the gap, a 429 retried once, then a toast", async () => {
    const bd = started({ actionDelay: 150 });
    bd.failures.push({ userId: "u1", method: "setServerMute", error: rateLimit() });

    // While each person is handled: they're highlighted and the bar shows progress.
    const seen = [];
    bd.hooks.onCall = call => seen.push({
        user: call.userId,
        highlighted: bd.row(call.userId).classList.contains("bvm-moving"),
        title: document.querySelector(".bvm-title").textContent
    });

    findItem(bd.openMenu("c1"), "bvm-channel-mute").action();
    await settle(bd);

    const mutes = bd.calls.filter(c => c.method === "setServerMute");
    assert.deepEqual(mutes.map(c => [c.guildId, c.userId, c.value, c.ok]), [
        ["g1", "u1", true, false], // rate limited
        ["g1", "u1", true, true],  // retried once
        ["g1", "u2", true, true]
    ]);
    assert.equal(mutes.filter(c => c.ok && c.userId === "u1").length, 1, "u1 muted once");
    assert.equal(mutes.filter(c => c.ok && c.userId === "u2").length, 1, "u2 muted once");
    assert.ok(!mutes.some(c => c.userId === "me"), "never you");
    assert.equal(bd.maxInFlight, 1, "sequential");
    assert.ok(mutes[1].start - mutes[0].end >= 250, `waited out the rate limit (${mutes[1].start - mutes[0].end} ms)`);
    assert.ok(mutes[2].start - mutes[1].end >= 140, `gap between people (${mutes[2].start - mutes[1].end} ms)`);

    assert.ok(seen.every(s => s.highlighted), "person being handled is highlighted");
    assert.equal(seen[0].title, "Muting 0 of 2");
    assert.equal(seen.at(-1).title, "Muting 1 of 2");
    assert.deepEqual(bd.toasts.at(-1), ["Muted 2", "success"]);
    assert.equal(document.querySelectorAll(".bvm-moving").length, 0, "highlights cleared");
    assert.ok(bd.voice.u1.mute && bd.voice.u2.mute);
    bd.cleanup();
});

test("a failure is counted and reported", async () => {
    const bd = started({ actionDelay: 100 });
    bd.failures.push({ userId: "u2", method: "setServerDeaf", error: Object.assign(new Error("Missing Permissions"), { status: 403 }) });
    findItem(bd.openMenu("c1"), "bvm-channel-deafen").action();
    await settle(bd);
    assert.deepEqual(bd.toasts.at(-1), ["Deafened 1 of 2; 1 failed (see console)", "error"]);
    assert.ok(bd.log.some(([level, name, msg]) => level === "error" && name === "BulkVoiceManager" && /u2/.test(msg)), "logged under the plugin's name");
    bd.cleanup();
});

test("disconnect asks first when 'Ask before disconnecting' is on", async () => {
    const bd = started({ actionDelay: 100 });
    findItem(bd.openMenu("c1"), "bvm-channel-disconnect").action();
    assert.equal(bd.modals.length, 1);
    const modal = bd.modals[0];
    assert.equal(modal.title, "Disconnect from voice?");
    assert.equal(modal.content, "This will disconnect everyone in Lobby (2) from voice.");
    assert.equal(modal.opts.confirmText, "Disconnect");
    assert.equal(modal.opts.cancelText, "Cancel");
    assert.equal(modal.opts.danger, true);
    await tick(20);
    assert.equal(bd.calls.length, 0, "nothing happens before confirming");

    modal.opts.onConfirm();
    await tick(0);
    await settle(bd);
    assert.deepEqual(bd.calls.map(c => [c.method, c.userId, c.value]), [["setChannel", "u1", null], ["setChannel", "u2", null]]);
    assert.deepEqual(bd.toasts.at(-1), ["Disconnected 2", "success"]);
    bd.cleanup();
});

test("cancelling the disconnect dialog does nothing", async () => {
    const bd = started();
    findItem(bd.openMenu("c1"), "bvm-channel-disconnect").action();
    bd.modals[0].opts.onCancel();
    await tick(20);
    assert.equal(bd.calls.length, 0);
    assert.equal(bd.plugin.instance.move, null);
    bd.cleanup();
});

test("with 'Ask before disconnecting' off it runs straight away", async () => {
    const bd = started({ actionDelay: 100, confirmDisconnect: false });
    findItem(bd.openMenu("c1"), "bvm-channel-disconnect").action();
    assert.equal(bd.modals.length, 0);
    await settle(bd);
    assert.equal(bd.calls.length, 2);
    bd.cleanup();
});

test("the selection bar's stop button cancels the rest", async () => {
    const bd = started({ actionDelay: 400 });
    findItem(bd.openMenu("c1"), "bvm-channel-mute").action();
    await tick(30); // u1 done, waiting in the gap
    document.querySelector(".bvm-close").click();
    await settle(bd);
    assert.equal(bd.calls.length, 1);
    assert.deepEqual(bd.toasts.at(-1), ["Stopped: muted 1, 1 left", "warning"]);
    bd.cleanup();
});

test("stopping while someone is being handled counts them as done", async () => {
    const bd = started({ actionDelay: 100 });
    bd.hooks.callMs = 50;
    findItem(bd.openMenu("c1"), "bvm-channel-mute").action();
    await tick(10); // u1's request is in flight
    document.querySelector(".bvm-close").click();
    await settle(bd);
    assert.equal(bd.calls.length, 1);
    assert.ok(bd.calls[0].ok);
    assert.deepEqual(bd.toasts.at(-1), ["Stopped: muted 1, 1 left", "warning"]);
    bd.cleanup();
});

test("moving a selection: Move N selected here, then 'Moved N to <channel>'", async () => {
    const bd = started({ actionDelay: 100 });
    bd.ctrlClick(bd.row("u1"));
    bd.ctrlClick(bd.row("u2"));
    findItem(bd.openMenu("c2"), "bvm-move").action();
    await settle(bd);
    assert.deepEqual(bd.calls.map(c => [c.method, c.userId, c.value]), [["setChannel", "u1", "c2"], ["setChannel", "u2", "c2"]]);
    assert.deepEqual(bd.toasts.at(-1), ["Moved 2 to AFK", "success"]);
    assert.equal(bd.plugin.instance.selectedUsers.size, 2, "selection kept (default)");
    bd.cleanup();
});

test("moving a large group asks first when set to", async () => {
    const bd = started({ actionDelay: 100, confirmAbove: 1 });
    findItem(bd.openMenu("c1"), "bvm-channel-moveto-c2").action();
    assert.equal(bd.modals.length, 1);
    assert.equal(bd.modals[0].title, "Move a large group?");
    assert.equal(bd.modals[0].content, "Move 2 people to AFK?");
    assert.equal(bd.modals[0].opts.confirmText, "Move 2");
    assert.ok(!bd.modals[0].opts.danger);
    bd.modals[0].opts.onConfirm();
    await tick(0);
    await settle(bd);
    assert.equal(bd.calls.length, 2);
    bd.cleanup();
});

test("with toasts off, success messages are hidden but problems still show", async () => {
    const bd = started({ actionDelay: 100, showToasts: false });
    findItem(bd.openMenu("c1"), "bvm-channel-mute").action();
    await settle(bd);
    assert.equal(bd.toasts.length, 0);
    bd.plugin.instance.requestAction("mute", ["nobody"], "selected");
    assert.deepEqual(bd.toasts.at(-1), ["Nobody there to mute", "warning"]);
    bd.cleanup();
});

test("bar buttons act on the selection", async () => {
    const bd = started({ actionDelay: 100 });
    bd.ctrlClick(bd.row("u2"));
    const mute = document.querySelector('.bvm-action[data-action="mute"]');
    assert.equal(mute.title, "Mute 1 selected");
    mute.click();
    await settle(bd);
    assert.deepEqual(bd.calls.map(c => [c.method, c.userId, c.value]), [["setServerMute", "u2", true]]);
    assert.equal(document.querySelector('.bvm-action[data-action="mute"]').title, "Unmute 1 selected");
    bd.cleanup();
});
