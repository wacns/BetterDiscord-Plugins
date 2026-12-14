import test from "node:test";
import assert from "node:assert/strict";
import { FLAGS } from "../src/permissions.js";
import { buildModel, matches } from "../src/model.js";

const G = "1";
function fixture(memberCount) {
    const roles = new Map([[G, { id: G, name: "@everyone", permissions: FLAGS.VIEW_CHANNEL | FLAGS.SEND_MESSAGES, position: 0 }]]);
    for (let i = 1; i <= 60; i++) roles.set(`r${i}`, { id: `r${i}`, name: `Role ${i}`, permissions: i === 60 ? FLAGS.ADMINISTRATOR : 0n, position: i });
    const permissionOverwrites = { [G]: { id: G, type: 0, allow: 0n, deny: FLAGS.VIEW_CHANNEL } };
    for (let i = 1; i <= 20; i++) permissionOverwrites[`r${i}`] = { id: `r${i}`, type: 0, allow: i % 3 ? FLAGS.VIEW_CHANNEL : 0n, deny: i % 3 ? 0n : FLAGS.VIEW_CHANNEL };
    const members = Array.from({ length: memberCount }, (_, i) => ({ userId: `u${i}`, roles: [`r${(i % 59) + 1}`, `r${((i * 7) % 59) + 1}`, `r${((i * 13) % 60) + 1}`], nick: null }));
    const users = new Map(members.map((m, i) => [m.userId, { id: m.userId, username: `user${i}`, bot: i % 50 === 0 }]));
    return { guildId: G, ownerId: "u0", channel: { id: "c", type: 0, permissionOverwrites }, flag: FLAGS.VIEW_CHANNEL, roles, members, getUser: id => users.get(id), nameOf: (m, u) => u?.username ?? m.userId };
}

test("splits members, counts roles, puts the owner first", () => {
    const f = fixture(200);
    const m = buildModel(f);
    assert.equal(m.allowed.length + m.denied.length, 200);
    assert.equal(m.roles.length, 61);
    assert.equal(m.roles.at(-1).name, "@everyone");
    assert.ok(m.allowed.some(r => r.userId === "u0" && r.result.summary === "Server owner"));
    const withoutBots = buildModel({ ...f, includeBots: false });
    assert.equal(withoutBots.allowed.length + withoutBots.denied.length, 196);
});

test("search matches name and id", () => {
    const m = buildModel(fixture(30));
    const row = m.allowed[0];
    assert.ok(matches(row, row.userId));
    assert.ok(matches(row, row.name.toUpperCase()));
    assert.ok(!matches(row, "zzz-no-match"));
});

test("50,000 loaded members stay fast enough", () => {
    const f = fixture(50000);
    const t = performance.now();
    buildModel(f);
    const ms = performance.now() - t;
    console.log(`50k members: ${ms.toFixed(0)} ms`);
    assert.ok(ms < 1500, `took ${ms} ms`);
});

test("name colour follows Discord: own colour, else highest coloured role", async () => {
    const { roleColor } = await import("../src/model.js");
    const roles = new Map([[G, { id: G, name: "@everyone", permissions: FLAGS.VIEW_CHANNEL, position: 0 }],
        ["a", { id: "a", name: "Top, no colour", permissions: 0n, position: 5, color: 0 }],
        ["b", { id: "b", name: "Blue", permissions: 0n, position: 3, color: 0x3498db }],
        ["c", { id: "c", name: "Gradient", permissions: 0n, position: 1, colorStrings: { primaryColor: "#ff0000" } }]]);
    const base = { guildId: G, channel: { id: "c", type: 0, permissionOverwrites: {} }, flag: FLAGS.VIEW_CHANNEL, roles, getUser: () => null, nameOf: m => m.userId };
    const m = buildModel({ ...base, members: [{ userId: "x", roles: ["a", "b", "c"] }, { userId: "y", roles: ["a"], colorString: "#00ff00" }] });
    assert.equal(m.allowed.find(r => r.userId === "x").color, "#3498db");
    assert.equal(m.allowed.find(r => r.userId === "y").color, "#00ff00");
    assert.equal(roleColor(roles.get("c")), "#ff0000");
    assert.equal(roleColor(roles.get("a")), null);
});

test("cached results never leak a personal override or owner status to someone else", () => {
    const f = fixture(10);
    f.channel.permissionOverwrites.u3 = { id: "u3", type: 1, allow: 0n, deny: FLAGS.VIEW_CHANNEL };
    f.members[3].roles = [...f.members[4].roles];
    f.members[0].roles = [...f.members[4].roles];
    const m = buildModel(f);
    const all = [...m.allowed, ...m.denied];
    const get = id => all.find(r => r.userId === id).result;
    assert.equal(get("u3").summary, "Denied for them personally");
    assert.equal(get("u0").summary, "Server owner");
    assert.notEqual(get("u4").summary, "Denied for them personally");
    assert.notEqual(get("u4").summary, "Server owner");
});

test("role counts include hidden bots, and hidden bots are counted", () => {
    const f = fixture(100);
    const m = buildModel({ ...f, includeBots: false });
    assert.equal(m.hiddenBots, 2);
    const total = m.roles.filter(r => !r.isEveryone).reduce((a, r) => a + r.loadedMembers, 0);
    const withBots = buildModel(f).roles.filter(r => !r.isEveryone).reduce((a, r) => a + r.loadedMembers, 0);
    assert.equal(total, withBots);
});
