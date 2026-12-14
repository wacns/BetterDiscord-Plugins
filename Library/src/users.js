/** User display helpers and actions: profile, DM, copy. */
export function createUsers(ctx) {
    const { discord } = ctx;

    const profileFn = () => discord.module("openUserProfileModal", [
        // Exported by name on most builds; otherwise the function that dispatches the profile action (as Vencord does).
        m => typeof m?.openUserProfileModal === "function"
    ], { probe: true })?.openUserProfileModal
        ?? discord.module("openUserProfileModal:byCode", [{ strings: ['"USER_PROFILE_MODAL_OPEN"'] }], { searchExports: true });

    const dmModule = () => discord.module("PrivateChannelActions", [{ keys: ["openPrivateChannel"] }]);

    const api = {
        /** Server nickname, then display name, then username. */
        displayName(member, user) {
            return member?.nick || user?.globalName || user?.global_name || user?.username || member?.userId || user?.id || "Unknown";
        },

        avatarUrl(user, guildId = null, size = 64) {
            try { return user?.getAvatarURL?.(guildId, size) ?? null; }
            catch { return null; }
        },

        /** Opens Discord's profile popup. Returns false if this Discord build doesn't expose it. */
        openProfile(userId, { guildId, channelId } = {}) {
            const open = profileFn();
            if (typeof open !== "function") return false;
            try {
                Promise.resolve(open({ userId, guildId, channelId })).catch(e => ctx.bd.Logger.error("Couldn't open the profile", e));
                return true;
            }
            catch (e) {
                ctx.bd.Logger.error("Couldn't open the profile", e);
                return false;
            }
        },

        /** Opens (or creates) the DM with a user. Resolves to false if it couldn't. */
        async openDM(userId) {
            const dm = dmModule();
            if (!dm) return false;
            try {
                // Current Discord takes { recipientIds }.
                await dm.openPrivateChannel({ recipientIds: [userId] });
                return true;
            }
            catch (first) {
                try {
                    const id = await dm.getOrEnsurePrivateChannel?.(userId);
                    const select = discord.module("ChannelActions:selectPrivateChannel", [{ keys: ["selectPrivateChannel"] }]);
                    if (!id || typeof select?.selectPrivateChannel !== "function") throw first;
                    select.selectPrivateChannel(id);
                    return true;
                }
                catch (e) {
                    ctx.bd.Logger.error("Couldn't open the DM", e);
                    return false;
                }
            }
        },

        /** Copies text with Discord's native clipboard, else the browser's, and shows a toast. */
        copy(text, toastText = "Copied") {
            let ok = true;
            try { globalThis.DiscordNative.clipboard.copy(String(text)); }
            catch {
                try { navigator.clipboard.writeText(String(text)); }
                catch { ok = false; }
            }
            BdApi.UI.showToast(ok ? toastText : "Couldn't copy", { type: ok ? "success" : "error" });
            return ok;
        },

        /**
         * The usual items for a person: Open profile, Message, Copy username, Copy user ID.
         * `beforeDM` runs before the DM opens (e.g. to close a window that would cover it). Message is left out for you.
         */
        menuItems(user, { guildId, channelId, beforeDM } = {}) {
            const userId = user?.id;
            if (!userId) return [];
            const isSelf = discord.currentUser()?.id === userId;
            return [
                {
                    label: "Open profile",
                    action: () => { if (!api.openProfile(userId, { guildId, channelId })) BdApi.UI.showToast("Couldn't open their profile.", { type: "error" }); }
                },
                isSelf ? null : {
                    label: "Message",
                    action: async () => {
                        ctx.guard("beforeDM", () => beforeDM?.());
                        if (!(await api.openDM(userId))) BdApi.UI.showToast("Couldn't open a DM.", { type: "error" });
                    }
                },
                { type: "separator" },
                { label: "Copy username", action: () => api.copy(user.username ?? api.displayName(null, user), "Copied username") },
                { label: "Copy user ID", action: () => api.copy(userId, "Copied user ID") }
            ].filter(Boolean);
        }
    };
    return api;
}
