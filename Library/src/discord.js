/**
 * Discord lookups: lazy, cached, and never fatal. Nothing is looked up when the library starts, only on first use;
 * a lookup that finds nothing returns null and is logged once, so only the feature that needs it stops working.
 * The cache is shared by every plugin and cleared when the library stops.
 */

const VOICE_TYPES = new Set([2, 13]);

export function createDiscordCache({ retryMs = 30000, now = () => Date.now() } = {}) {
    const cache = new Map();   // key -> { value, at }
    const lookups = new Map(); // key -> "ok" | "missing"

    // A miss is retried after `retryMs`: some Discord modules only load later. It's logged only the first time.
    const cached = key => {
        const hit = cache.get(key);
        if (!hit) return undefined;
        if (hit.value === null && now() - hit.at > retryMs) return undefined;
        return hit.value;
    };
    // `probe`: a first attempt with a fallback after it, so a miss is neither logged nor reported.
    const remember = (key, value, probe = false) => {
        const found = value ?? null;
        if (probe && !found) {
            cache.set(key, { value: null, at: now() });
            return null;
        }
        if (!found && !lookups.has(key)) {
            BdApi.Logger.warn("WacnsLib", `Couldn't find Discord's "${key}". Features that need it stay off until it shows up.`);
        }
        cache.set(key, { value: found, at: now() });
        lookups.set(key, found ? "ok" : "missing");
        return found;
    };

    return {
        store(name) {
            const key = `store:${name}`;
            const hit = cached(key);
            if (hit !== undefined) return hit;
            let value = null;
            try { value = BdApi.Webpack.getStore(name); } catch { /* not found */ }
            return remember(key, value);
        },

        /**
         * Finds a webpack module by trying each strategy in turn: a filter function, { keys: [...] } or
         * { strings: [...] }. The first hit wins and is cached under `key`. With `probe`, a miss isn't logged or
         * reported (use it when the caller has another lookup to fall back on).
         */
        module(key, strategies, { searchExports = false, probe = false } = {}) {
            const id = `module:${key}`;
            const hit = cached(id);
            if (hit !== undefined) return hit;
            const { Webpack } = BdApi;
            let value = null;
            for (const s of strategies) {
                try {
                    if (typeof s === "function") value = Webpack.getModule(s, { searchExports });
                    else if (s?.keys) value = Webpack.getModule(Webpack.Filters.byKeys(...s.keys), { searchExports });
                    else if (s?.strings) value = Webpack.getModule(Webpack.Filters.byStrings(...s.strings), { searchExports });
                }
                catch { value = null; }
                if (value) break;
            }
            return remember(id, value, probe);
        },

        /** { key: "ok" | "missing" } for everything looked up so far. */
        status() {
            return Object.fromEntries(lookups);
        },

        clear() {
            cache.clear();
            lookups.clear();
        }
    };
}

export function createDiscord(shared) {
    const store = name => shared.store(name);

    const api = {
        store,
        module: (key, strategies, opts) => shared.module(key, strategies, opts),

        /** Discord's REST client ({ get, post, put, patch, del }), or null. */
        RestAPI() {
            return shared.module("RestAPI", [m => ["get", "post", "put", "patch", "del"].every(k => typeof m?.[k] === "function")], { searchExports: true });
        },

        /** Discord's voice moderation actions ({ setChannel, setServerMute, setServerDeaf }), or null. */
        VoiceActions() {
            return shared.module("VoiceActions", [
                m => typeof m?.setChannel === "function" && typeof m?.setServerMute === "function",
                { keys: ["setChannel", "setServerDeaf"] }
            ]);
        },

        currentGuildId() {
            return store("SelectedGuildStore")?.getGuildId?.() ?? null;
        },

        getGuild: id => store("GuildStore")?.getGuild?.(id) ?? null,
        getChannel: id => store("ChannelStore")?.getChannel?.(id) ?? null,
        getUser: id => store("UserStore")?.getUser?.(id) ?? null,
        currentUser: () => store("UserStore")?.getCurrentUser?.() ?? null,
        getMember: (guildId, userId) => store("GuildMemberStore")?.getMember?.(guildId, userId) ?? null,

        /** Members Discord has loaded for a guild. Never asks Discord for more. */
        getMembers(guildId) {
            const members = store("GuildMemberStore")?.getMembers?.(guildId);
            return Array.isArray(members) ? members.filter(m => m?.userId) : [];
        },

        /** All roles of a guild as a Map by id, whichever API this Discord build has. */
        getRoles(guildId) {
            const roles = store("GuildRoleStore");
            const guilds = store("GuildStore");
            const raw = roles?.getRolesSnapshot?.(guildId)
                ?? roles?.getUnsafeMutableRoles?.(guildId)
                ?? roles?.getSortedRoles?.(guildId)
                ?? guilds?.getRoles?.(guildId)
                ?? guilds?.getGuild?.(guildId)?.roles
                ?? {};
            const list = Array.isArray(raw) ? raw : Object.values(raw);
            return new Map(list.filter(r => r?.id).map(r => [r.id, r]));
        },

        /** The server's member count, or null if Discord doesn't know it. */
        memberCount(guildId) {
            const count = store("GuildMemberCountStore")?.getMemberCount?.(guildId) ?? store("GuildStore")?.getGuild?.(guildId)?.memberCount;
            return typeof count === "number" && count > 0 ? count : null;
        },

        /** A guild's channels, optionally only some types, in Discord's order. */
        guildChannels(guildId, { types = null } = {}) {
            const wanted = types ? new Set(types) : null;
            const keep = c => c && (!wanted || wanted.has(c.type));
            const vocalOnly = wanted && [...wanted].every(t => VOICE_TYPES.has(t));
            if (vocalOnly) {
                const vocal = store("GuildChannelStore")?.getChannels?.(guildId)?.VOCAL;
                if (Array.isArray(vocal)) return vocal.map(entry => entry.channel ?? entry).filter(keep);
            }
            const all = store("ChannelStore")?.getMutableGuildChannelsForGuild?.(guildId) ?? {};
            return Object.values(all).filter(keep).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
        },

        /** A role's display colour as CSS, or null for "no colour". Old and new (gradient) colour fields. */
        roleColor(role) {
            if (!role) return null;
            const primary = role.colorStrings?.primaryColor ?? role.colorString;
            if (primary) return primary;
            const value = role.colors?.primary_color ?? role.colors?.primaryColor ?? role.color;
            return typeof value === "number" && value > 0 ? `#${value.toString(16).padStart(6, "0")}` : null;
        }
    };
    return api;
}
