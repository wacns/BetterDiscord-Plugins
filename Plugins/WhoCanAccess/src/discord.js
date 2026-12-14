/**
 * WhoCanAccess's view of Discord. Generic lookups come from WacnsLib (lazy, cached, with fallbacks for older and
 * newer Discord builds); only what is specific to this plugin lives here.
 */
import { PENDING_KEEPS, toBig } from "./permissions.js";

/** The WacnsLib API, set while the plugin runs. */
let lib = null;

export function useLibrary(api) {
    lib = api;
}

export const stores = () => ({
    GuildMemberStore: lib?.Discord.store("GuildMemberStore") ?? null,
    GuildRoleStore: lib?.Discord.store("GuildRoleStore") ?? null,
    GuildStore: lib?.Discord.store("GuildStore") ?? null,
    ChannelStore: lib?.Discord.store("ChannelStore") ?? null,
    PermissionStore: lib?.Discord.store("PermissionStore") ?? null
});

export const getRoles = guildId => lib?.Discord.getRoles(guildId) ?? new Map();
export const getMembers = guildId => lib?.Discord.getMembers(guildId) ?? [];
export const getMemberCount = guildId => lib?.Discord.memberCount(guildId) ?? null;
export const getGuild = guildId => lib?.Discord.getGuild(guildId) ?? null;
export const getChannel = channelId => lib?.Discord.getChannel(channelId) ?? null;
export const getUser = userId => lib?.Discord.getUser(userId) ?? null;
export const currentUser = () => lib?.Discord.currentUser() ?? null;
export const displayName = (member, user) => lib?.Users.displayName(member, user) ?? member?.nick ?? user?.username ?? member?.userId ?? "Unknown";
export const avatarUrl = (user, guildId) => lib?.Users.avatarUrl(user, guildId) ?? null;

/** Whether Discord says the current user has `flag` in `channel`; null if it can't tell. */
export const selfCan = (flag, channel) => lib?.Permissions.selfCan(flag, channel) ?? null;

/** What members still in rules screening keep in this channel: the channel's own allow-list, else View + History. */
export function pendingKeeps(channel) {
    try {
        const list = channel?.computeLurkerPermissionsAllowList?.();
        return list === null || list === undefined ? PENDING_KEEPS : toBig(list);
    }
    catch {
        return PENDING_KEEPS;
    }
}

/** True while you use "View Server as Role", which changes Discord's answers for you only. */
export function isViewingAsRole(guildId) {
    try { return !!lib?.Discord.store("ImpersonateStore")?.isViewingRoles?.(guildId); }
    catch { return false; }
}

/** True when you're only a guest in this server: Discord then limits your own permissions in ways members don't get. */
export function isGuest(guildId) {
    try { return !!lib?.Discord.store("GuildMemberStore")?.isCurrentUserGuest?.(guildId); }
    catch { return false; }
}

const ids = new WeakMap();
let nextId = 1;
const idOf = obj => {
    if (!obj || typeof obj !== "object") return String(obj);
    if (!ids.has(obj)) ids.set(obj, nextId++);
    return ids.get(obj);
};

/**
 * A cheap fingerprint of everything the window depends on for one guild and channel. Discord replaces a record
 * when it changes, so identities are enough. Used to skip rebuilding when a change was in another server.
 */
export function fingerprint(guildId, channelId) {
    if (!lib) return "stopped";
    const { GuildMemberStore, GuildRoleStore } = stores();
    let members = 0, count = 0;
    for (const m of GuildMemberStore?.getMembers?.(guildId) ?? []) {
        members = (members * 31 + idOf(m)) % 2147483647;
        count++;
    }
    const roles = GuildRoleStore?.getRolesSnapshot?.(guildId) ?? GuildRoleStore?.getUnsafeMutableRoles?.(guildId);
    const channel = getChannel(channelId);
    return [count, members, idOf(roles), idOf(channel), idOf(getGuild(guildId)), channel ? selfCan(1n << 10n, channel) : null].join(":");
}
