// The settings panel: same layout as before, typed saving, side effects, and the library's "What's new" button.
import test from "node:test";
import assert from "node:assert/strict";
import { setup } from "./harness.mjs";

function started(settings) {
    const bd = setup({ settings });
    bd.startAddon(bd.lib);
    bd.startAddon(bd.plugin);
    return bd;
}

const flatten = items => items.flatMap(i => (i.type === "category" ? flatten(i.settings) : [i]));

test("the panel keeps the same categories, settings and labels, plus What's new", () => {
    const bd = started();
    const panel = bd.plugin.instance.getSettingsPanel();
    assert.deepEqual(panel.settings.map(i => i.name), ["Selecting", "Moving", "Appearance", "What's new"]);
    assert.deepEqual(flatten(panel.settings).map(i => i.id), [
        "selectKey", "channelClickSelectsAll", "escClears",
        "dragMovesGroup", "keepSelection", "actionDelay", "confirmAbove", "confirmDisconnect",
        "accentColor", "showBar", "showToasts",
        "wacnslib-whats-new"
    ]);
    const byId = Object.fromEntries(flatten(panel.settings).map(i => [i.id, i]));
    assert.equal(byId.channelClickSelectsAll.note, "Ctrl/Shift + click a voice channel's name selects all of its members.");
    assert.equal(byId.actionDelay.value, 250);
    assert.equal(byId.accentColor.defaultColor, "#5865f2");
    assert.equal(byId["wacnslib-whats-new"].note, "See what changed in version 1.3.0.");

    byId["wacnslib-whats-new"].onClick();
    const shown = bd.log.find(e => e[0] === "changelog")?.[1];
    assert.match(JSON.stringify(shown.changes), /Now uses WacnsLib/);
    bd.cleanup();
});

test("changes are saved with the right types", () => {
    const bd = started();
    const panel = bd.plugin.instance.getSettingsPanel();
    panel.onChange("moving", "actionDelay", "500");
    panel.onChange("moving", "confirmAbove", "10");
    panel.onChange("selecting", "selectKey", "alt");
    panel.onChange("moving", "keepSelection", false);
    const saved = bd.data.BulkVoiceManager.settings;
    assert.equal(saved.actionDelay, 500);
    assert.equal(saved.confirmAbove, 10);
    assert.equal(saved.selectKey, "alt");
    assert.equal(saved.keepSelection, false);
    assert.equal(bd.plugin.instance.settings.actionDelay, 500, "live settings updated too");

    // The note follows the select key.
    const note = flatten(bd.plugin.instance.getSettingsPanel().settings).find(i => i.id === "channelClickSelectsAll").note;
    assert.match(note, /^Alt \+ click/);
    bd.cleanup();
});

test("the highlight colour updates the CSS variable", () => {
    const bd = started();
    bd.plugin.instance.getSettingsPanel().onChange("appearance", "accentColor", "#ff0000");
    assert.match(bd.styles.get("BulkVoiceManager-vars"), /--bvm-accent: #ff0000;/);
    assert.equal(bd.data.BulkVoiceManager.settings.accentColor, "#ff0000");
    bd.cleanup();
});

test("saved settings are loaded, with wrong types falling back to the defaults", () => {
    const bd = started({ accentColor: "#00ff00", actionDelay: "fast", escClears: false, unknown: 1 });
    const s = bd.plugin.instance.settings;
    assert.equal(s.accentColor, "#00ff00");
    assert.equal(s.actionDelay, 250);
    assert.equal(s.escClears, false);
    assert.ok(!("unknown" in s));
    assert.match(bd.styles.get("BulkVoiceManager-vars"), /--bvm-accent: #00ff00;/);
    bd.cleanup();
});

test("turning the selection bar off hides it", () => {
    const bd = started();
    bd.ctrlClick(bd.row("u1"));
    const bar = document.querySelector(".bvm-bar");
    assert.ok(!bar.classList.contains("bvm-hidden"));
    bd.plugin.instance.getSettingsPanel().onChange("appearance", "showBar", false);
    assert.ok(bar.classList.contains("bvm-hidden"));
    bd.cleanup();
});

test("Esc clears the selection unless a dialog is open", () => {
    const bd = started();
    bd.ctrlClick(bd.row("u1"));
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    document.body.append(dialog);
    document.dispatchEvent(new bd.win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    assert.equal(bd.plugin.instance.selectedUsers.size, 1, "left alone while a dialog is open");
    dialog.remove();
    document.dispatchEvent(new bd.win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    assert.equal(bd.plugin.instance.selectedUsers.size, 0);
    bd.cleanup();
});
