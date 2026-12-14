// Run with: npm test   (plain node:test, no extra dependencies)
import test from "node:test";
import assert from "node:assert/strict";
import { FLAGS, explain, isTimedOut, permissionsForChannelType, toBig, CHANNEL_TYPES } from "../src/permissions.js";

const G = "100";
const F = FLAGS;
const roles = new Map([
    [G, { id: G, name: "@everyone", permissions: F.VIEW_CHANNEL | F.SEND_MESSAGES | F.READ_MESSAGE_HISTORY, position: 0 }],
    ["1", { id: "1", name: "Member", permissions: F.ATTACH_FILES, position: 1 }],
    ["2", { id: "2", name: "Mod", permissions: F.MANAGE_MESSAGES, position: 2 }],
    ["3", { id: "3", name: "Admin", permissions: F.ADMINISTRATOR, position: 3 }],
    ["4", { id: "4", name: "Muted", permissions: 0n, position: 4 }]
]);
const ch = overwrites => ({ id: "c", type: 0, permissionOverwrites: overwrites });
const run = (over, extra = {}) => explain({ guildId: G, ownerId: "owner", roles, channel: ch(over.ow ?? {}), userId: over.userId ?? "u", roleIds: over.roleIds ?? [], flag: over.flag ?? F.VIEW_CHANNEL, ...extra });

test("base @everyone permission applies", () => {
    const r = run({});
    assert.equal(r.allowed, true);
    assert.equal(r.summary, "Server role @everyone");
});

test("owner always allowed, even with deny overrides", () => {
    const r = run({ userId: "owner", ow: { [G]: { id: G, type: 0, allow: 0n, deny: F.VIEW_CHANNEL } } });
    assert.equal(r.allowed, true);
    assert.equal(r.tone, "special");
});

test("administrator ignores overrides", () => {
    const r = run({ roleIds: ["3"], ow: { "3": { id: "3", type: 0, allow: 0n, deny: F.VIEW_CHANNEL } } });
    assert.equal(r.allowed, true);
    assert.match(r.summary, /Administrator via @Admin/);
});

test("@everyone deny, role allow wins", () => {
    const r = run({ roleIds: ["2"], ow: { [G]: { id: G, type: 0, allow: 0n, deny: F.VIEW_CHANNEL }, "2": { id: "2", type: 0, allow: F.VIEW_CHANNEL, deny: 0n } } });
    assert.equal(r.allowed, true);
    assert.equal(r.summary, "Allowed here for @Mod");
});

test("role allow beats another role's deny", () => {
    const r = run({ roleIds: ["2", "4"], ow: { "4": { id: "4", type: 0, allow: 0n, deny: F.VIEW_CHANNEL }, "2": { id: "2", type: 0, allow: F.VIEW_CHANNEL, deny: 0n } } });
    assert.equal(r.allowed, true);
    assert.match(r.steps.find(s => s.label === "Role overrides").detail, /@Muted's deny doesn't count/);
});

test("role deny alone denies", () => {
    const r = run({ roleIds: ["4"], ow: { "4": { id: "4", type: 0, allow: 0n, deny: F.VIEW_CHANNEL } } });
    assert.equal(r.allowed, false);
    assert.equal(r.summary, "Denied here for @Muted");
});

test("member override beats role overrides", () => {
    const r = run({ roleIds: ["2"], ow: { "2": { id: "2", type: 0, allow: F.VIEW_CHANNEL, deny: 0n }, u: { id: "u", type: 1, allow: 0n, deny: F.VIEW_CHANNEL } } });
    assert.equal(r.allowed, false);
    assert.equal(r.summary, "Denied for them personally");
});

test("string overwrite types and string permission values are understood", () => {
    const r = run({ ow: { u: { id: "u", type: "member", allow: "0", deny: String(F.VIEW_CHANNEL) } } });
    assert.equal(r.allowed, false);
});

test("a role overwrite keyed like a user is not treated as a member override", () => {
    const r = run({ ow: { u: { id: "u", type: 0, allow: 0n, deny: F.VIEW_CHANNEL } } });
    assert.equal(r.allowed, true);
});

test("no view channel removes everything else", () => {
    const r = run({ roleIds: ["2"], flag: F.MANAGE_MESSAGES, ow: { [G]: { id: G, type: 0, allow: 0n, deny: F.VIEW_CHANNEL } } });
    assert.equal(r.allowed, false);
    assert.equal(r.summary, "Can't view the channel");
});

test("no send messages removes attach files", () => {
    const r = run({ roleIds: ["1"], flag: F.ATTACH_FILES, ow: { [G]: { id: G, type: 0, allow: 0n, deny: F.SEND_MESSAGES } } });
    assert.equal(r.allowed, false);
    assert.equal(r.summary, "Can't send messages");
});

test("timeout keeps view and history only", () => {
    assert.equal(run({}, { timedOut: true }).allowed, true);
    assert.equal(run({ flag: F.READ_MESSAGE_HISTORY }, { timedOut: true }).allowed, true);
    const r = run({ flag: F.SEND_MESSAGES }, { timedOut: true });
    assert.equal(r.allowed, false);
    assert.equal(r.summary, "Timed out");
});

test("timeout does not apply to administrators", () => {
    assert.equal(run({ roleIds: ["3"], flag: F.SEND_MESSAGES }, { timedOut: true }).allowed, true);
});

test("role on its own (no user)", () => {
    const r = explain({ guildId: G, ownerId: "owner", roles, channel: ch({ "2": { id: "2", type: 0, allow: F.VIEW_CHANNEL, deny: 0n }, [G]: { id: G, type: 0, allow: 0n, deny: F.VIEW_CHANNEL } }), userId: null, roleIds: ["2"], flag: F.VIEW_CHANNEL });
    assert.equal(r.allowed, true);
    const e = explain({ guildId: G, ownerId: "owner", roles, channel: ch({ [G]: { id: G, type: 0, allow: 0n, deny: F.VIEW_CHANNEL } }), userId: null, roleIds: [], flag: F.VIEW_CHANNEL });
    assert.equal(e.allowed, false);
});

test("missing roles in the store are ignored, not crashing", () => {
    assert.equal(run({ roleIds: ["999"] }).allowed, true);
});

test("summary always agrees with the result", () => {
    // Fuzz random overwrite combinations and check the summary tone matches the result.
    const flags = [F.VIEW_CHANNEL, F.SEND_MESSAGES, F.ATTACH_FILES, F.MANAGE_MESSAGES];
    const choices = [0n, F.VIEW_CHANNEL, F.SEND_MESSAGES, F.ATTACH_FILES, F.VIEW_CHANNEL | F.SEND_MESSAGES];
    let seed = 7;
    const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
    for (let i = 0; i < 3000; i++) {
        const ow = {};
        for (const id of [G, "1", "2", "4", "u"]) {
            if (rnd(2)) ow[id] = { id, type: id === "u" ? 1 : 0, allow: choices[rnd(5)], deny: choices[rnd(5)] };
        }
        const roleIds = ["1", "2", "4"].filter(() => rnd(2));
        const r = run({ ow, roleIds, flag: flags[rnd(4)] }, { timedOut: rnd(5) === 0 });
        if (r.tone === "special") continue;
        const positive = r.tone === "allow" || r.tone === "role";
        assert.equal(positive, r.allowed, JSON.stringify({ summary: r.summary, allowed: r.allowed, i }));
    }
});

test("helpers", () => {
    assert.equal(toBig("1024"), 1024n);
    assert.equal(toBig(undefined), 0n);
    assert.equal(toBig("garbage"), 0n);
    assert.equal(isTimedOut({ communicationDisabledUntil: new Date(Date.now() + 60000).toISOString() }), true);
    assert.equal(isTimedOut({ communicationDisabledUntil: new Date(Date.now() - 60000).toISOString() }), false);
    assert.equal(isTimedOut({}), false);
    assert.ok(permissionsForChannelType(CHANNEL_TYPES.VOICE).some(p => p.key === "CONNECT"));
    assert.ok(!permissionsForChannelType(CHANNEL_TYPES.TEXT).some(p => p.key === "CONNECT"));
    assert.ok(permissionsForChannelType(CHANNEL_TYPES.CATEGORY).some(p => p.key === "CONNECT"));
});

test("voice: no Connect removes Speak, Move Members and friends, but not text permissions", async () => {
    const { FLAGS: F2, explain: ex } = await import("../src/permissions.js");
    const voiceRoles = new Map([[G, { id: G, name: "@everyone", permissions: F2.VIEW_CHANNEL | F2.SPEAK | F2.SEND_MESSAGES | F2.MOVE_MEMBERS, position: 0 }]]);
    const channel = { id: "v", type: 2, permissionOverwrites: { [G]: { id: G, type: 0, allow: 0n, deny: F2.CONNECT } } };
    const speak = ex({ guildId: G, roles: voiceRoles, channel, userId: "u", roleIds: [], flag: F2.SPEAK });
    assert.equal(speak.allowed, false);
    assert.equal(speak.summary, "Can't connect");
    assert.equal(ex({ guildId: G, roles: voiceRoles, channel, userId: "u", roleIds: [], flag: F2.MOVE_MEMBERS }).allowed, false);
    assert.equal(ex({ guildId: G, roles: voiceRoles, channel, userId: "u", roleIds: [], flag: F2.SEND_MESSAGES }).allowed, true);
    // The same overwrite on a text channel doesn't trigger the Connect rule.
    assert.equal(ex({ guildId: G, roles: voiceRoles, channel: { ...channel, type: 0 }, userId: "u", roleIds: [], flag: F2.SPEAK }).allowed, true);
});

test("quarantine and pending keep only what they should", () => {
    assert.equal(run({ flag: F.SEND_MESSAGES }, { quarantined: true }).summary, "AutoMod quarantine");
    assert.equal(run({ flag: F.VIEW_CHANNEL }, { quarantined: true }).allowed, true);
    assert.equal(run({ flag: F.SEND_MESSAGES }, { pending: true }).summary, "Hasn't accepted the rules");
    assert.equal(run({ flag: F.SEND_MESSAGES }, { pending: true, pendingKeeps: F.VIEW_CHANNEL | F.SEND_MESSAGES }).allowed, true);
    assert.equal(run({ roleIds: ["3"], flag: F.SEND_MESSAGES }, { quarantined: true }).allowed, true, "admins are exempt");
});

test("several blockers are all listed, the first one is the summary", () => {
    const r = run({ flag: F.ATTACH_FILES, roleIds: ["1"], ow: { [G]: { id: G, type: 0, allow: 0n, deny: F.VIEW_CHANNEL | F.SEND_MESSAGES } } }, { timedOut: true });
    assert.equal(r.summary, "Can't view the channel");
    const labels = r.steps.map(s => s.label);
    assert.ok(labels.includes("Can't send messages") && labels.includes("Timed out"), labels.join(", "));
});

test("already denied still notes a missing View Channel", () => {
    const r = run({ flag: F.MANAGE_MESSAGES, ow: { [G]: { id: G, type: 0, allow: 0n, deny: F.VIEW_CHANNEL } } });
    assert.equal(r.summary, "No role grants it");
    assert.ok(r.steps.some(s => s.label === "Can't view the channel (also)"));
});

test("allow and deny on the same @everyone override: allow wins, as Discord applies deny first", () => {
    const r = run({ ow: { [G]: { id: G, type: 0, allow: F.VIEW_CHANNEL, deny: F.VIEW_CHANNEL } } });
    assert.equal(r.allowed, true);
    assert.equal(r.summary, "Allowed for @everyone here");
});

test("flags and helpers for obfuscated channels and quarantine", async () => {
    const { isObfuscated, isQuarantined, PERMISSION_BY_KEY } = await import("../src/permissions.js");
    assert.equal(isObfuscated({ flags: 1 << 17 }), true);
    assert.equal(isObfuscated({ flags: 0 }), false);
    assert.equal(isQuarantined({ flags: 1 << 7 }), true);
    assert.equal(isQuarantined({ flags: 1 << 10 }), true);
    assert.equal(isQuarantined({ flags: 1 }), false);
    assert.deepEqual(PERMISSION_BY_KEY.PIN_MESSAGES.on, ["text"]);
    assert.equal(PERMISSION_BY_KEY.SET_VOICE_CHANNEL_STATUS.flag, 1n << 48n);
});

test("an Administrator still in rules screening is limited, as Discord's client does", () => {
    assert.equal(run({ roleIds: ["3"], flag: F.SEND_MESSAGES }, { pending: true }).allowed, false);
    assert.equal(run({ roleIds: ["3"], flag: F.VIEW_CHANNEL }, { pending: true }).allowed, true);
});

test("the summary names @everyone when it grants, else the highest granting role, whatever the order", () => {
    const r1 = run({ roleIds: ["4", "2"], flag: F.VIEW_CHANNEL });
    assert.equal(r1.summary, "Server role @everyone");
    const extra = new Map(roles);
    extra.set("5", { id: "5", name: "Low", permissions: F.MANAGE_MESSAGES, position: 1 });
    const a = explain({ guildId: G, roles: extra, channel: ch({}), userId: "u", roleIds: ["5", "2"], flag: F.MANAGE_MESSAGES });
    const b = explain({ guildId: G, roles: extra, channel: ch({}), userId: "u", roleIds: ["2", "5"], flag: F.MANAGE_MESSAGES });
    assert.equal(a.summary, "Server role @Mod");
    assert.equal(b.summary, a.summary);
});

test("forum: Send Messages in Threads keeps Attach Files", () => {
    const forum = { id: "f", type: 15, permissionOverwrites: { [G]: { id: G, type: 0, allow: F.SEND_MESSAGES_IN_THREADS, deny: F.SEND_MESSAGES } } };
    const r = explain({ guildId: G, roles, channel: forum, userId: "u", roleIds: ["1"], flag: F.ATTACH_FILES });
    assert.equal(r.allowed, true);
    const text = { ...forum, type: 0 };
    assert.equal(explain({ guildId: G, roles, channel: text, userId: "u", roleIds: ["1"], flag: F.ATTACH_FILES }).allowed, false);
});

test("discordAllowed matches Discord's number: implicit rules excluded, masks included", () => {
    const r = run({ roleIds: ["1"], flag: F.ATTACH_FILES, ow: { [G]: { id: G, type: 0, allow: 0n, deny: F.SEND_MESSAGES } } });
    assert.equal(r.allowed, false);
    assert.equal(r.discordAllowed, true);
    const t = run({ flag: F.SEND_MESSAGES }, { timedOut: true });
    assert.equal(t.discordAllowed, false);
    assert.equal(run({ userId: "owner" }).discordAllowed, true);
});
