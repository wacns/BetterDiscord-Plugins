/**
 * Discord's permission rules, re-implemented so every result can be explained step by step.
 *
 * Follows the algorithm in Discord's developer docs ("Permissions" topic):
 *   owner > Administrator > base role permissions > @everyone override > role overrides > member override,
 *   then the implicit rules (no View Channel means nothing, no Send Messages removes what depends on it,
 *   and a timed-out member keeps only View Channel and Read Message History).
 *
 * Everything here is plain data in, plain data out: no Discord modules, so it can be tested on its own.
 */

const bit = n => 1n << BigInt(n);

export const FLAGS = {
    CREATE_INSTANT_INVITE: bit(0),
    KICK_MEMBERS: bit(1),
    BAN_MEMBERS: bit(2),
    ADMINISTRATOR: bit(3),
    MANAGE_CHANNELS: bit(4),
    MANAGE_GUILD: bit(5),
    ADD_REACTIONS: bit(6),
    VIEW_AUDIT_LOG: bit(7),
    PRIORITY_SPEAKER: bit(8),
    STREAM: bit(9),
    VIEW_CHANNEL: bit(10),
    SEND_MESSAGES: bit(11),
    SEND_TTS_MESSAGES: bit(12),
    MANAGE_MESSAGES: bit(13),
    EMBED_LINKS: bit(14),
    ATTACH_FILES: bit(15),
    READ_MESSAGE_HISTORY: bit(16),
    MENTION_EVERYONE: bit(17),
    USE_EXTERNAL_EMOJIS: bit(18),
    VIEW_GUILD_INSIGHTS: bit(19),
    CONNECT: bit(20),
    SPEAK: bit(21),
    MUTE_MEMBERS: bit(22),
    DEAFEN_MEMBERS: bit(23),
    MOVE_MEMBERS: bit(24),
    USE_VAD: bit(25),
    CHANGE_NICKNAME: bit(26),
    MANAGE_NICKNAMES: bit(27),
    MANAGE_ROLES: bit(28),
    MANAGE_WEBHOOKS: bit(29),
    MANAGE_GUILD_EXPRESSIONS: bit(30),
    USE_APPLICATION_COMMANDS: bit(31),
    REQUEST_TO_SPEAK: bit(32),
    MANAGE_EVENTS: bit(33),
    MANAGE_THREADS: bit(34),
    CREATE_PUBLIC_THREADS: bit(35),
    CREATE_PRIVATE_THREADS: bit(36),
    USE_EXTERNAL_STICKERS: bit(37),
    SEND_MESSAGES_IN_THREADS: bit(38),
    USE_EMBEDDED_ACTIVITIES: bit(39),
    MODERATE_MEMBERS: bit(40),
    VIEW_CREATOR_MONETIZATION_ANALYTICS: bit(41),
    USE_SOUNDBOARD: bit(42),
    CREATE_GUILD_EXPRESSIONS: bit(43),
    CREATE_EVENTS: bit(44),
    USE_EXTERNAL_SOUNDS: bit(45),
    SEND_VOICE_MESSAGES: bit(46),
    SET_VOICE_CHANNEL_STATUS: bit(48),
    SEND_POLLS: bit(49),
    USE_EXTERNAL_APPS: bit(50),
    PIN_MESSAGES: bit(51),
    BYPASS_SLOWMODE: bit(52)
};

/** Every bit we know of: what an owner or Administrator effectively has. */
export const ALL = Object.values(FLAGS).reduce((a, b) => a | b, 0n);

/** Without Send Messages these are implicitly denied too. */
export const SEND_DEPENDENT = FLAGS.MENTION_EVERYONE | FLAGS.SEND_TTS_MESSAGES | FLAGS.ATTACH_FILES | FLAGS.EMBED_LINKS;

/** What a timed-out member keeps. */
export const TIMEOUT_KEEPS = FLAGS.VIEW_CHANNEL | FLAGS.READ_MESSAGE_HISTORY;

/** What a member held by AutoMod quarantine keeps. */
export const QUARANTINE_KEEPS = FLAGS.VIEW_CHANNEL | FLAGS.READ_MESSAGE_HISTORY | FLAGS.CHANGE_NICKNAME;

/** What a member who hasn't finished the server's rules screening keeps (unless the channel says otherwise). */
export const PENDING_KEEPS = FLAGS.VIEW_CHANNEL | FLAGS.READ_MESSAGE_HISTORY;

/**
 * In voice and stage channels these are ignored without Connect (discord.py's choice of set, as Discord's docs only
 * say "such as Manage Channels"). Set Voice Channel Status is left out: someone already connected keeps it.
 */
export const CONNECT_DEPENDENT = FLAGS.MANAGE_CHANNELS | FLAGS.MANAGE_ROLES | FLAGS.PRIORITY_SPEAKER | FLAGS.STREAM
    | FLAGS.SPEAK | FLAGS.MUTE_MEMBERS | FLAGS.DEAFEN_MEMBERS | FLAGS.MOVE_MEMBERS | FLAGS.USE_VAD
    | FLAGS.REQUEST_TO_SPEAK | FLAGS.USE_EMBEDDED_ACTIVITIES | FLAGS.USE_SOUNDBOARD | FLAGS.USE_EXTERNAL_SOUNDS;

/** Guild member flags: AutoMod quarantined for their username or their guild tag. */
export const QUARANTINE_MEMBER_FLAGS = (1 << 7) | (1 << 10);

/** Channel flag Discord sets when it hides a channel's real name and permissions from you. */
export const OBFUSCATED_CHANNEL_FLAG = 1 << 17;

export const CHANNEL_TYPES = {
    TEXT: 0, VOICE: 2, CATEGORY: 4, ANNOUNCEMENT: 5, STAGE: 13, FORUM: 15, MEDIA: 16
};
export const SUPPORTED_TYPES = new Set(Object.values(CHANNEL_TYPES));

const T = "text", V = "voice", S = "stage";

/**
 * Permissions that can be set per channel, in the order Discord's channel settings list them.
 * `on` is where each one applies (Discord's T/V/S columns); categories show all of them.
 */
export const PERMISSIONS = [
    { key: "VIEW_CHANNEL", name: "View Channel", group: "General", on: [T, V, S] },
    { key: "MANAGE_CHANNELS", name: "Manage Channel", group: "General", on: [T, V, S] },
    { key: "MANAGE_ROLES", name: "Manage Permissions", group: "General", on: [T, V, S] },
    { key: "MANAGE_WEBHOOKS", name: "Manage Webhooks", group: "General", on: [T, V, S] },
    { key: "CREATE_INSTANT_INVITE", name: "Create Invite", group: "Membership", on: [T, V, S] },
    { key: "SEND_MESSAGES", name: "Send Messages", group: "Text", on: [T, V, S] },
    { key: "SEND_MESSAGES_IN_THREADS", name: "Send Messages in Threads", group: "Text", on: [T] },
    { key: "CREATE_PUBLIC_THREADS", name: "Create Public Threads", group: "Text", on: [T] },
    { key: "CREATE_PRIVATE_THREADS", name: "Create Private Threads", group: "Text", on: [T] },
    { key: "EMBED_LINKS", name: "Embed Links", group: "Text", on: [T, V, S] },
    { key: "ATTACH_FILES", name: "Attach Files", group: "Text", on: [T, V, S] },
    { key: "ADD_REACTIONS", name: "Add Reactions", group: "Text", on: [T, V, S] },
    { key: "USE_EXTERNAL_EMOJIS", name: "Use External Emoji", group: "Text", on: [T, V, S] },
    { key: "USE_EXTERNAL_STICKERS", name: "Use External Stickers", group: "Text", on: [T, V, S] },
    { key: "MENTION_EVERYONE", name: "Mention @everyone, @here and All Roles", group: "Text", on: [T, V, S] },
    { key: "MANAGE_MESSAGES", name: "Manage Messages", group: "Text", on: [T, V, S] },
    { key: "PIN_MESSAGES", name: "Pin Messages", group: "Text", on: [T] },
    { key: "BYPASS_SLOWMODE", name: "Bypass Slowmode", group: "Text", on: [T, V, S] },
    { key: "MANAGE_THREADS", name: "Manage Threads", group: "Text", on: [T] },
    { key: "READ_MESSAGE_HISTORY", name: "Read Message History", group: "Text", on: [T, V, S] },
    { key: "SEND_TTS_MESSAGES", name: "Send Text-to-Speech Messages", group: "Text", on: [T, V, S] },
    { key: "SEND_VOICE_MESSAGES", name: "Send Voice Messages", group: "Text", on: [T, V, S] },
    { key: "SEND_POLLS", name: "Create Polls", group: "Text", on: [T, V, S] },
    { key: "USE_APPLICATION_COMMANDS", name: "Use Application Commands", group: "Apps", on: [T, V, S] },
    { key: "USE_EMBEDDED_ACTIVITIES", name: "Use Activities", group: "Apps", on: [T, V] },
    { key: "USE_EXTERNAL_APPS", name: "Use External Apps", group: "Apps", on: [T, V, S] },
    { key: "CONNECT", name: "Connect", group: "Voice", on: [V, S] },
    { key: "SPEAK", name: "Speak", group: "Voice", on: [V] },
    { key: "STREAM", name: "Video", group: "Voice", on: [V, S] },
    { key: "USE_SOUNDBOARD", name: "Use Soundboard", group: "Voice", on: [V] },
    { key: "USE_EXTERNAL_SOUNDS", name: "Use External Sounds", group: "Voice", on: [V] },
    { key: "USE_VAD", name: "Use Voice Activity", group: "Voice", on: [V] },
    { key: "PRIORITY_SPEAKER", name: "Priority Speaker", group: "Voice", on: [V] },
    { key: "SET_VOICE_CHANNEL_STATUS", name: "Set Voice Channel Status", group: "Voice", on: [V] },
    { key: "MUTE_MEMBERS", name: "Mute Members", group: "Voice", on: [V, S] },
    { key: "DEAFEN_MEMBERS", name: "Deafen Members", group: "Voice", on: [V] },
    { key: "MOVE_MEMBERS", name: "Move Members", group: "Voice", on: [V, S] },
    { key: "REQUEST_TO_SPEAK", name: "Request to Speak", group: "Stage", on: [S] },
    { key: "MANAGE_EVENTS", name: "Manage Events", group: "Events", on: [V, S] },
    { key: "CREATE_EVENTS", name: "Create Events", group: "Events", on: [V, S] }
].map(p => ({ ...p, flag: FLAGS[p.key] }));

export const PERMISSION_BY_KEY = Object.fromEntries(PERMISSIONS.map(p => [p.key, p]));

/** Which of Discord's T/V/S columns a channel type belongs to; null for categories (they hold everything). */
export function columnFor(type) {
    switch (type) {
        case CHANNEL_TYPES.VOICE: return V;
        case CHANNEL_TYPES.STAGE: return S;
        case CHANNEL_TYPES.CATEGORY: return null;
        default: return T;
    }
}

export function permissionsForChannelType(type) {
    const column = columnFor(type);
    return column ? PERMISSIONS.filter(p => p.on.includes(column)) : PERMISSIONS;
}

/** Discord has stored permission fields as BigInt, numeric strings and plain numbers over the years. */
export function toBig(value) {
    if (typeof value === "bigint") return value;
    if (value === null || value === undefined || value === "") return 0n;
    try { return BigInt(value); } catch { return 0n; }
}

/** Orders snowflake ids numerically without converting them: a shorter id is a smaller number. */
export function compareIds(a, b) {
    a = String(a); b = String(b);
    return a.length - b.length || (a < b ? -1 : a > b ? 1 : 0);
}

/** Overwrite types: 0 / "role" for roles, 1 / "member" for members. */
export function isMemberOverwrite(overwrite) {
    return overwrite?.type === 1 || overwrite?.type === "member" || overwrite?.type === "1";
}

export function isQuarantined(member) {
    return ((Number(member?.flags) || 0) & QUARANTINE_MEMBER_FLAGS) !== 0;
}

export function isObfuscated(channel) {
    return ((Number(channel?.flags) || 0) & OBFUSCATED_CHANNEL_FLAG) !== 0;
}

/** A timeout counts while its end time is in the future. */
export function isTimedOut(member, now = Date.now()) {
    const until = member?.communicationDisabledUntil;
    if (!until) return false;
    const end = typeof until === "number" ? until : Date.parse(until);
    return Number.isFinite(end) && end > now;
}

/**
 * Computes whether a member has `flag` in `channel`, with the reasoning.
 *
 * @param {object} input
 * @param {string} input.guildId
 * @param {string} [input.ownerId]
 * @param {Map<string, {id, name, permissions, position}>} input.roles   all roles of the guild, by id
 * @param {object} input.channel        needs `type` and `permissionOverwrites` ({ [id]: {id, type, allow, deny} })
 * @param {string|null} input.userId    null when describing a role on its own
 * @param {string[]} input.roleIds      the member's roles, not counting @everyone
 * @param {boolean} [input.timedOut]
 * @param {boolean} [input.quarantined]   held by AutoMod quarantine
 * @param {boolean} [input.pending]       hasn't finished the server's rules screening
 * @param {bigint} [input.pendingKeeps]   what a pending member keeps in this channel
 * @param {bigint} input.flag
 * @returns {{ allowed: boolean, discordAllowed: boolean, summary: string, tone: string, steps: {label: string, effect: string, detail?: string}[] }}
 *   `discordAllowed` is what Discord's own client computes (PermissionStore.can): the same result minus the implicit
 *   View / Send / Connect rules, which Discord applies when you act rather than in that number.
 */
export function explain({ guildId, ownerId, roles, channel, userId, roleIds, timedOut = false, quarantined = false, pending = false, pendingKeeps = PENDING_KEEPS, flag }) {
    const steps = [];
    const everyone = roles.get(guildId);
    // Highest role first, so names and summaries are stable and point at the role that matters most.
    const memberRoles = (roleIds ?? []).map(id => roles.get(id)).filter(Boolean)
        .sort((a, b) => (b.position ?? 0) - (a.position ?? 0) || compareIds(a.id, b.id));
    const roleName = r => (r.id === guildId ? "@everyone" : `@${r.name}`);
    const names = list => list.map(roleName).join(", ");
    // The role to name in a summary: @everyone if it's one of them (it can't be taken away), else the highest.
    const lead = list => list.find(r => r.id === guildId) ?? list[0];

    if (userId && ownerId && userId === ownerId) {
        steps.push({ label: "Server owner", effect: "allow", detail: "The owner has every permission everywhere." });
        return { allowed: true, discordAllowed: true, summary: "Server owner", tone: "special", steps };
    }

    // 1. Server-wide role permissions.
    const baseRoles = [everyone, ...memberRoles].filter(Boolean);
    const adminRoles = baseRoles.filter(r => toBig(r.permissions) & FLAGS.ADMINISTRATOR);
    if (adminRoles.length) {
        steps.push({ label: "Administrator", effect: "allow", detail: `Granted by ${names(adminRoles)}. Administrator ignores every channel override.` });
        // Discord still limits an Administrator who hasn't finished rules screening.
        if (pending && !(flag & toBig(pendingKeeps))) {
            steps.push({ label: "Hasn't accepted the rules", effect: "deny", detail: "They haven't finished the server's rules screening yet, so even Administrator is limited to looking around." });
            steps.push({ label: "Result: denied", effect: "deny" });
            return { allowed: false, discordAllowed: false, summary: "Hasn't accepted the rules", tone: "deny", steps };
        }
        return { allowed: true, discordAllowed: true, summary: `Administrator via ${roleName(lead(adminRoles))}`, tone: "special", steps };
    }

    let perms = 0n;
    for (const r of baseRoles) perms |= toBig(r.permissions);
    const granting = baseRoles.filter(r => toBig(r.permissions) & flag);
    let has = (perms & flag) !== 0n;
    let decided = has
        ? { summary: `Server role ${roleName(lead(granting))}`, tone: "role" }
        : { summary: "No role grants it", tone: "none" };
    steps.push(has
        ? { label: "Server roles", effect: "allow", detail: `Granted by ${names(granting)}.` }
        : { label: "Server roles", effect: "deny", detail: "None of their roles grant it." });

    // 2-4. Channel overrides, in Discord's order.
    const overwrites = channel?.permissionOverwrites ?? {};
    const apply = (allow, deny) => { perms = (perms & ~deny) | allow; };

    const everyoneOw = overwrites[guildId];
    if (everyoneOw) {
        const allow = toBig(everyoneOw.allow), deny = toBig(everyoneOw.deny);
        apply(allow, deny);
        if (allow & flag) {
            steps.push({ label: "@everyone override", effect: "allow", detail: "This channel allows it for @everyone." });
            decided = { summary: "Allowed for @everyone here", tone: "allow" };
        }
        else if (deny & flag) {
            steps.push({ label: "@everyone override", effect: "deny", detail: "This channel denies it for @everyone." });
            decided = { summary: "Denied for @everyone here", tone: "deny" };
        }
    }

    let roleAllow = 0n, roleDeny = 0n;
    const allowedBy = [], deniedBy = [];
    for (const r of memberRoles) {
        const ow = overwrites[r.id];
        if (!ow || isMemberOverwrite(ow)) continue;
        const allow = toBig(ow.allow), deny = toBig(ow.deny);
        roleAllow |= allow;
        roleDeny |= deny;
        if (allow & flag) allowedBy.push(r);
        if (deny & flag) deniedBy.push(r);
    }
    apply(roleAllow, roleDeny);
    if (allowedBy.length) {
        const beats = deniedBy.length ? ` A role allow beats a role deny, so ${names(deniedBy)}'s deny doesn't count.` : "";
        steps.push({ label: "Role overrides", effect: "allow", detail: `Allowed here for ${names(allowedBy)}.${beats}` });
        decided = { summary: `Allowed here for ${roleName(allowedBy[0])}`, tone: "allow" };
    }
    else if (deniedBy.length) {
        steps.push({ label: "Role overrides", effect: "deny", detail: `Denied here for ${names(deniedBy)}.` });
        decided = { summary: `Denied here for ${roleName(deniedBy[0])}`, tone: "deny" };
    }

    if (userId) {
        const ow = overwrites[userId];
        if (ow && isMemberOverwrite(ow)) {
            const allow = toBig(ow.allow), deny = toBig(ow.deny);
            apply(allow, deny);
            if (allow & flag) {
                steps.push({ label: "Member override", effect: "allow", detail: "This channel allows it for them personally." });
                decided = { summary: "Allowed for them personally", tone: "allow" };
            }
            else if (deny & flag) {
                steps.push({ label: "Member override", effect: "deny", detail: "This channel denies it for them personally." });
                decided = { summary: "Denied for them personally", tone: "deny" };
            }
        }
    }

    has = (perms & flag) !== 0n;

    // 5. Rules that only ever take permissions away. Every one that applies is listed; the first is the summary.
    // `mask` marks the ones Discord's client builds into its own permission number (see discordAllowed).
    const voice = channel?.type === CHANNEL_TYPES.VOICE || channel?.type === CHANNEL_TYPES.STAGE;
    const postsChannel = channel?.type === CHANNEL_TYPES.FORUM || channel?.type === CHANNEL_TYPES.MEDIA;
    const blockers = [];
    if (flag !== FLAGS.VIEW_CHANNEL && !(perms & FLAGS.VIEW_CHANNEL)) {
        blockers.push({ summary: "Can't view the channel", detail: "Without View Channel, nothing else applies here." });
    }
    if (voice && (flag & CONNECT_DEPENDENT) && !(perms & FLAGS.CONNECT)) {
        blockers.push({ summary: "Can't connect", detail: "In voice channels this is ignored without Connect." });
    }
    // In forums and media channels, messages are written inside posts, where Send Messages in Threads counts.
    const canWrite = postsChannel ? (perms & (FLAGS.SEND_MESSAGES | FLAGS.SEND_MESSAGES_IN_THREADS)) : (perms & FLAGS.SEND_MESSAGES);
    if ((flag & SEND_DEPENDENT) && !canWrite) {
        blockers.push({
            summary: "Can't send messages",
            detail: postsChannel
                ? "This depends on being able to write here: Send Messages (new posts) or Send Messages in Threads (replies)."
                : "This depends on Send Messages, which they don't have here."
        });
    }
    if (timedOut && !(flag & TIMEOUT_KEEPS)) {
        blockers.push({ mask: true, summary: "Timed out", detail: "A timed-out member can only view channels and read message history." });
    }
    if (quarantined && !(flag & QUARANTINE_KEEPS)) {
        blockers.push({ mask: true, summary: "AutoMod quarantine", detail: "AutoMod has quarantined their profile, so they can only view channels, read history and change their nickname." });
    }
    if (pending && !(flag & toBig(pendingKeeps))) {
        blockers.push({ mask: true, summary: "Hasn't accepted the rules", detail: "They haven't finished the server's rules screening yet, so they can only look around." });
    }
    const discordAllowed = has && !blockers.some(b => b.mask);

    if (has && blockers.length) {
        has = false;
        decided = { summary: blockers[0].summary, tone: "deny" };
        for (const b of blockers) steps.push({ label: b.summary, effect: "deny", detail: b.detail });
    }
    else if (!has && blockers.length) {
        // Already denied, but fixing the first reason alone wouldn't be enough.
        for (const b of blockers) steps.push({ label: `${b.summary} (also)`, effect: "deny", detail: b.detail });
    }

    steps.push({ label: has ? "Result: allowed" : "Result: denied", effect: has ? "allow" : "deny" });
    return { allowed: has, discordAllowed, summary: decided.summary, tone: decided.tone, steps };
}
