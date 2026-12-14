/**
 * Turns Discord's data into the rows the window shows. Pure: all Discord lookups are passed in,
 * so this can be tested (and timed on big servers) without Discord.
 */
import { PENDING_KEEPS, compareIds, explain, isQuarantined, isTimedOut } from "./permissions.js";

/** A role's display colour as CSS, or null for "no colour". Handles the old and new (gradient) colour fields. */
export function roleColor(role) {
    if (!role) return null;
    const primary = role.colorStrings?.primaryColor ?? role.colorString;
    if (primary) return primary;
    const value = role.colors?.primary_color ?? role.colors?.primaryColor ?? role.color;
    return typeof value === "number" && value > 0 ? `#${value.toString(16).padStart(6, "0")}` : null;
}

const byPosition = (a, b) => (b.position ?? 0) - (a.position ?? 0) || compareIds(a.id, b.id);

/**
 * @param {object} input
 * @param {string} input.guildId
 * @param {string} [input.ownerId]
 * @param {object} input.channel
 * @param {bigint} input.flag
 * @param {Map} input.roles
 * @param {object[]} input.members     loaded guild members ({ userId, roles, nick, communicationDisabledUntil })
 * @param {(id: string) => object} input.getUser
 * @param {(member, user) => string} input.nameOf
 * @param {bigint} [input.pendingKeeps]   what members still in rules screening keep in this channel
 * @param {boolean} [input.includeBots]
 * @param {number} [input.now]
 */
export function buildModel({ guildId, ownerId, channel, flag, roles, members, getUser, nameOf, pendingKeeps = PENDING_KEEPS, includeBots = true, now = Date.now() }) {
    const allowed = [], denied = [];
    const roleMemberCounts = new Map();
    const overwrites = channel?.permissionOverwrites ?? {};
    // Members with the same roles and state get the same answer, so each combination is worked out once.
    // On a big server that turns tens of thousands of evaluations into a few hundred.
    const cache = new Map();
    let hiddenBots = 0;

    for (const member of members) {
        const roleIds = (member.roles ?? []).filter(id => roles.has(id));
        for (const id of roleIds) roleMemberCounts.set(id, (roleMemberCounts.get(id) ?? 0) + 1);

        const user = getUser(member.userId);
        if (!includeBots && user?.bot) {
            hiddenBots++;
            continue;
        }

        const memberRoles = roleIds.map(id => roles.get(id)).sort(byPosition);
        const topRole = memberRoles[0] ?? null;
        // Discord colours a name by the member's own colour, else their highest role that has a colour.
        const color = member.colorStrings?.primaryColor ?? member.colorString ?? roleColor(memberRoles.find(r => roleColor(r)));
        const name = nameOf(member, user);
        const timedOut = isTimedOut(member, now), quarantined = isQuarantined(member), pending = !!member.isPending;
        const personal = member.userId === ownerId || overwrites[member.userId] ? member.userId : "";
        const key = `${personal}|${timedOut ? 1 : 0}${quarantined ? 1 : 0}${pending ? 1 : 0}|${[...roleIds].sort().join(",")}`;
        let result = cache.get(key);
        if (!result) {
            result = explain({ guildId, ownerId, roles, channel, flag, userId: member.userId, roleIds, timedOut, quarantined, pending, pendingKeeps });
            cache.set(key, result);
        }
        const row = {
            userId: member.userId,
            member,
            user,
            name,
            handle: user?.username ?? "",
            bot: !!user?.bot,
            topPosition: topRole?.position ?? 0,
            topRole,
            color,
            result,
            search: `${name}\n${user?.username ?? ""}\n${user?.globalName ?? ""}\n${member.userId}`.toLowerCase()
        };
        (result.allowed ? allowed : denied).push(row);
    }

    const byRank = (a, b) => b.topPosition - a.topPosition || a.name.localeCompare(b.name);
    allowed.sort(byRank);
    denied.sort(byRank);

    const roleRows = [...roles.values()]
        .sort(byPosition)
        .map(role => {
            const isEveryone = role.id === guildId;
            const result = explain({ guildId, ownerId, roles, channel, userId: null, roleIds: isEveryone ? [] : [role.id], flag });
            return {
                role,
                name: isEveryone ? "@everyone" : role.name,
                isEveryone,
                color: roleColor(role),
                loadedMembers: isEveryone ? null : (roleMemberCounts.get(role.id) ?? 0),
                result,
                search: `${role.name}\n${role.id}`.toLowerCase()
            };
        });

    return { allowed, denied, roles: roleRows, hiddenBots };
}

/** Case-insensitive match on name, username, display name or id. */
export function matches(row, query) {
    if (!query) return true;
    return row.search.includes(query.trim().toLowerCase());
}
