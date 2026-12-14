/**
 * Permission constants and small helpers. Pure (no Discord lookups) except selfCan, which asks Discord.
 * Bit numbers follow Discord's developer docs ("Permissions" topic), Dec 2026.
 */

const bit = n => 1n << BigInt(n);

export const FLAGS = Object.freeze({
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
});

export const ChannelTypes = Object.freeze({
    TEXT: 0, DM: 1, VOICE: 2, GROUP_DM: 3, CATEGORY: 4, ANNOUNCEMENT: 5,
    ANNOUNCEMENT_THREAD: 10, PUBLIC_THREAD: 11, PRIVATE_THREAD: 12,
    STAGE: 13, DIRECTORY: 14, FORUM: 15, MEDIA: 16
});

/** Discord has stored permission fields as BigInt, numeric strings and plain numbers over the years. */
export function toBig(value) {
    if (typeof value === "bigint") return value;
    if (value === null || value === undefined || value === "") return 0n;
    try { return BigInt(value); } catch { return 0n; }
}

export function has(perms, flag) {
    return (toBig(perms) & toBig(flag)) !== 0n;
}

/** Overwrite types: 0 / "role" for roles, 1 / "member" for members. */
export function isMemberOverwrite(overwrite) {
    return overwrite?.type === 1 || overwrite?.type === "member" || overwrite?.type === "1";
}

/** A timeout counts while its end time is in the future. */
export function isTimedOut(member, now = Date.now()) {
    const until = member?.communicationDisabledUntil;
    if (!until) return false;
    const end = typeof until === "number" ? until : Date.parse(until);
    return Number.isFinite(end) && end > now;
}

/** Held by AutoMod quarantine (member flags: username 1<<7, guild tag 1<<10). */
export function isQuarantined(member) {
    return ((Number(member?.flags) || 0) & ((1 << 7) | (1 << 10))) !== 0;
}

/** Discord hides this channel's real name and permissions from you (channel flag 1<<17). */
export function isObfuscated(channel) {
    return ((Number(channel?.flags) || 0) & (1 << 17)) !== 0;
}

/** Orders snowflake ids numerically without converting them: a shorter id is a smaller number. */
export function compareIds(a, b) {
    a = String(a); b = String(b);
    return a.length - b.length || (a < b ? -1 : a > b ? 1 : 0);
}

export function createPermissions(discord) {
    return {
        FLAGS, ChannelTypes, toBig, has, isMemberOverwrite, isTimedOut, isQuarantined, isObfuscated, compareIds,

        /**
         * Whether Discord says *you* have `flag` in `channel` (or a guild): true, false, or null when it can't tell.
         * Outside a server (DMs) there are no permissions to check, so that is true.
         */
        selfCan(flag, channel) {
            // A channel (it has a numeric type) without a guild is a DM or group DM.
            if (channel && typeof channel.type === "number" && !channel.guild_id) return true;
            const store = discord.store("PermissionStore");
            if (typeof store?.can !== "function") return null;
            try { return !!store.can(flag, channel); }
            catch { return null; }
        }
    };
}
