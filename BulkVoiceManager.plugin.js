/**
 * @name BulkVoiceManager
 * @description Select several people in a voice channel and move, mute, deafen or disconnect them all at once. Ctrl/Shift + click to select, then drag one of them to another channel or use the right-click menu.
 * @version 1.1.1
 * @author wacns
 * @authorId 734136730357071894
 * @website https://github.com/wacns/BulkVoiceManager
 * @source https://raw.githubusercontent.com/wacns/BulkVoiceManager/main/BulkVoiceManager.plugin.js
 */

const VOICE_CHANNEL_TYPES = new Set([2, 13]); // GUILD_VOICE, GUILD_STAGE_VOICE
const MUTE_MEMBERS = 1n << 22n;
const DEAFEN_MEMBERS = 1n << 23n;
const MOVE_MEMBERS = 1n << 24n;

/** Voice actions that can be applied to a group. `field` is the voice-state flag they toggle. */
const ACTIONS = {
    mute: { perm: MUTE_MEMBERS, field: "mute", on: ["Mute", "Muting", "Muted"], off: ["Unmute", "Unmuting", "Unmuted"] },
    deafen: { perm: DEAFEN_MEMBERS, field: "deaf", on: ["Deafen", "Deafening", "Deafened"], off: ["Undeafen", "Undeafening", "Undeafened"] },
    disconnect: { perm: MOVE_MEMBERS, field: null, on: ["Disconnect", "Disconnecting", "Disconnected"], off: null }
};
// Newest first. Each version lists what changed in it.
const CHANGELOG = {
    "1.1.1": [
        {
            title: "Added",
            type: "added",
            items: [
                "\"What's new\" button in the plugin settings to open this changelog at any time."
            ]
        },
        {
            title: "Fixed",
            type: "fixed",
            items: [
                "The changelog now appears after updating, including everything since the version you had."
            ]
        }
    ],
    "1.1.0": [
        {
            title: "Changes",
            type: "improved",
            items: [
                "Actions now run one person at a time with a short gap, to stay well within Discord's limits.",
                "New \"Delay between people\" setting replaces \"Move speed\".",
                "Lighter on resources: only the channel list is watched for changes."
            ]
        }
    ]
};

const DRAG_THRESHOLD = 4;
const MAX_RETRIES = 4;
const PILL_AVATARS = 5;

const DEFAULT_SETTINGS = {
    selectKey: "ctrlShift",
    channelClickSelectsAll: true,
    escClears: true,
    dragMovesGroup: true,
    keepSelection: true,
    confirmAbove: 0,
    confirmDisconnect: true,
    actionDelay: 250,
    accentColor: "#5865f2",
    showBar: true,
    showToasts: true
};

const MODIFIER_LABELS = {
    ctrlShift: "Ctrl/Shift",
    ctrl: "Ctrl",
    shift: "Shift",
    alt: "Alt"
};

const VOICE_USER_SELECTOR = '[class^="voiceUser"], [class*=" voiceUser"]';
const CHANNEL_ROW_SELECTOR = '[data-list-item-id^="channels___"]';
const CHANNEL_LIST_SELECTOR = '#channels, [data-list-id="channels"]';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const userIdCache = new WeakMap();

const CSS = `
.bvm-selected > div {
    border-radius: 6px;
    background: color-mix(in srgb, var(--bvm-accent) 18%, transparent) !important;
    box-shadow: inset 3px 0 0 var(--bvm-accent);
    transition: background-color .12s ease;
}
.bvm-selected > div:hover {
    background: color-mix(in srgb, var(--bvm-accent) 26%, transparent) !important;
}
.bvm-candidate > div {
    border-radius: 6px;
    background: color-mix(in srgb, var(--bvm-accent) 12%, transparent) !important;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--bvm-accent) 70%, transparent);
}
.bvm-candidate.bvm-removing > div {
    background: color-mix(in srgb, var(--status-danger, #f23f43) 12%, transparent) !important;
    box-shadow: inset 0 0 0 1px var(--status-danger, #f23f43);
}
.bvm-moving > div {
    animation: bvm-pulse .9s ease-in-out infinite;
}
@keyframes bvm-pulse { 50% { opacity: .4; } }

.bvm-box {
    position: fixed;
    z-index: 10000;
    pointer-events: none;
    border: 1px solid var(--bvm-accent);
    background: color-mix(in srgb, var(--bvm-accent) 12%, transparent);
    border-radius: 4px;
}
.bvm-box.bvm-removing {
    border-color: var(--status-danger, #f23f43);
    background: color-mix(in srgb, var(--status-danger, #f23f43) 10%, transparent);
}

.bvm-bar {
    position: fixed;
    z-index: 10000;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 8px 8px 10px;
    border-radius: 8px;
    background: var(--background-floating, #111214);
    border: 1px solid var(--border-subtle, #ffffff14);
    box-shadow: 0 8px 24px rgba(0, 0, 0, .35);
    color: var(--text-normal, #dbdee1);
    font-family: var(--font-primary, inherit);
    user-select: none;
    transition: opacity .15s ease, transform .15s ease;
}
.bvm-bar.bvm-hidden {
    opacity: 0;
    transform: translateY(8px);
    pointer-events: none;
}
.bvm-avatars {
    display: flex;
    flex: none;
}
.bvm-avatars img, .bvm-avatars span {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    border: 2px solid var(--background-floating, #111214);
    margin-left: -8px;
    object-fit: cover;
    background: var(--background-modifier-accent, #4e5058);
}
.bvm-avatars > :first-child { margin-left: 0; }
.bvm-avatars span {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    font-size: 10px;
    font-weight: 700;
    color: var(--text-normal, #dbdee1);
}
.bvm-info {
    flex: 1;
    min-width: 0;
}
.bvm-title {
    font-size: 14px;
    font-weight: 600;
    line-height: 18px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.bvm-hint {
    font-size: 12px;
    line-height: 16px;
    color: var(--text-muted, #949ba4);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.bvm-progress {
    height: 4px;
    margin-top: 5px;
    border-radius: 2px;
    background: var(--background-modifier-accent, #4e505899);
    overflow: hidden;
}
.bvm-progress > div {
    height: 100%;
    width: 0;
    border-radius: 2px;
    background: var(--bvm-accent);
    transition: width .2s ease;
}
.bvm-icon {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: var(--interactive-normal, #b5bac1);
    cursor: pointer;
}
.bvm-icon:hover {
    background: var(--background-modifier-hover, #4e50583d);
    color: var(--interactive-hover, #dbdee1);
}
.bvm-icon.bvm-active {
    color: var(--status-danger, #f23f43);
}
.bvm-disconnect:hover {
    background: color-mix(in srgb, var(--status-danger, #f23f43) 18%, transparent);
    color: var(--status-danger, #f23f43);
}
`;

module.exports = class BulkVoiceManager {
    constructor(meta) {
        this.meta = meta;
        this.selectedUsers = new Set();
        this.movingUsers = new Set();
        this.guildId = null;
        this.drag = null;
        this.groupDrag = null;
        this.move = null;
        this.moveToken = 0;
        this.suppressNextClick = false;
        this.suppressNextContextMenu = false;
        this.cleanups = [];
    }

    /* ---------- lifecycle ---------- */

    start() {
        const { Webpack } = BdApi;
        this.VoiceStateStore = Webpack.getStore("VoiceStateStore");
        this.ChannelStore = Webpack.getStore("ChannelStore");
        this.PermissionStore = Webpack.getStore("PermissionStore");
        this.SelectedGuildStore = Webpack.getStore("SelectedGuildStore");
        this.UserStore = Webpack.getStore("UserStore");
        this.GuildChannelStore = Webpack.getStore("GuildChannelStore");
        this.setChannelModule = Webpack.getModule(m => typeof m?.setChannel === "function" && typeof m?.setServerMute === "function")
            ?? Webpack.getByKeys("setChannel", "setServerDeaf");
        this.HTTP = Webpack.getModule(m => ["get", "post", "put", "patch", "del"].every(k => typeof m?.[k] === "function"), { searchExports: true });

        this.loadSettings();
        this.showChangelogIfUpdated();

        BdApi.DOM.addStyle(this.meta.name, CSS);
        this.applyAccent();
        this.buildOverlay();

        this.listen("mousedown", this.onMouseDown);
        this.listen("mousemove", this.onMouseMove);
        this.listen("mouseup", this.onMouseUp);
        this.listen("click", this.onClick);
        this.listen("contextmenu", this.onContextMenu);
        this.listen("dragend", this.onDragEnd);
        this.listen("keydown", this.onKeyDown);

        this.onVoiceStateChange = this.onVoiceStateChange.bind(this);
        this.VoiceStateStore?.addChangeListener?.(this.onVoiceStateChange);
        this.cleanups.push(() => this.VoiceStateStore?.removeChangeListener?.(this.onVoiceStateChange));

        this.cleanups.push(BdApi.ContextMenu.patch("channel-context", this.channelMenuPatch.bind(this)));

        // Re-apply highlight classes after React re-renders the channel list.
        // Only the channel list is watched, and only while someone is selected.
        let pending = false;
        this.observer = new MutationObserver(() => {
            if (pending) return;
            pending = true;
            requestAnimationFrame(() => { pending = false; this.refreshHighlights(); });
        });
        this.updateObserver();

        const onResize = () => this.positionBar();
        window.addEventListener("resize", onResize);
        this.cleanups.push(() => window.removeEventListener("resize", onResize));

        if (!this.setChannelModule?.setChannel && !this.HTTP?.patch) {
            this.toast("BulkVoiceManager couldn't find Discord's move function; moving won't work.", "error", true);
        }
    }

    stop() {
        this.moveToken++; // cancel any running move
        for (const fn of this.cleanups.splice(0)) {
            try { fn(); } catch (e) { /* ignore */ }
        }
        this.observer?.disconnect();
        this.observedList = null;
        this.box?.remove();
        this.bar?.remove();
        BdApi.DOM.removeStyle(this.meta.name);
        BdApi.DOM.removeStyle(`${this.meta.name}-accent`);
        this.selectedUsers.clear();
        this.movingUsers.clear();
        document.querySelectorAll(".bvm-selected, .bvm-candidate, .bvm-moving, .bvm-removing")
            .forEach(el => el.classList.remove("bvm-selected", "bvm-candidate", "bvm-moving", "bvm-removing"));
        this.drag = null;
        this.groupDrag = null;
        this.move = null;
    }

    /** Called by BetterDiscord whenever you navigate; the channel list may have been replaced. */
    onSwitch() {
        this.updateObserver();
        if (this.selectedUsers.size) this.updateBar();
    }

    /** Watches the current channel list while there is something to highlight, and nothing otherwise. */
    updateObserver() {
        if (!this.observer) return;
        const active = this.selectedUsers.size > 0 || this.movingUsers.size > 0;
        const list = active ? document.querySelector(CHANNEL_LIST_SELECTOR) : null;
        if (list === this.observedList && list?.isConnected) return;
        this.observer.disconnect();
        this.observedList = list;
        if (list) this.observer.observe(list, { childList: true, subtree: true });
    }

    /* ---------- settings ---------- */

    loadSettings() {
        const saved = BdApi.Data.load(this.meta.name, "settings") ?? {};
        this.settings = {};
        for (const key of Object.keys(DEFAULT_SETTINGS)) {
            this.settings[key] = typeof saved[key] === typeof DEFAULT_SETTINGS[key] ? saved[key] : DEFAULT_SETTINGS[key];
        }
    }

    static compareVersions(a, b) {
        const pa = String(a).split(".").map(Number), pb = String(b).split(".").map(Number);
        for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
            const d = (pa[i] || 0) - (pb[i] || 0);
            if (d) return d;
        }
        return 0;
    }

    /** Shows what changed since `sinceVersion` (exclusive); without it, just the current version. */
    showChangelog(sinceVersion = null) {
        const versions = Object.keys(CHANGELOG)
            .filter(v => BulkVoiceManager.compareVersions(v, this.meta.version) <= 0)
            .filter(v => sinceVersion ? BulkVoiceManager.compareVersions(v, sinceVersion) > 0 : v === this.meta.version)
            .sort((a, b) => BulkVoiceManager.compareVersions(b, a));
        if (versions.length === 0) return false;

        // Prefix section titles with the version when several releases are shown together.
        const changes = versions.flatMap(v => CHANGELOG[v].map(section => ({
            ...section,
            title: versions.length > 1 ? `${section.title} (v${v})` : section.title
        })));
        BdApi.UI.showChangelogModal({ title: this.meta.name, subtitle: `Version ${this.meta.version}`, changes });
        return true;
    }

    showChangelogIfUpdated() {
        const lastVersion = BdApi.Data.load(this.meta.name, "version");
        BdApi.Data.save(this.meta.name, "version", this.meta.version);
        if (!lastVersion || BulkVoiceManager.compareVersions(lastVersion, this.meta.version) >= 0) return; // first install or no update
        this.showChangelog(lastVersion);
    }

    saveSettings() {
        BdApi.Data.save(this.meta.name, "settings", this.settings);
    }

    applyAccent() {
        BdApi.DOM.removeStyle(`${this.meta.name}-accent`);
        BdApi.DOM.addStyle(`${this.meta.name}-accent`, `:root { --bvm-accent: ${this.settings.accentColor}; }`);
    }

    getSettingsPanel() {
        const s = this.settings;
        const mod = MODIFIER_LABELS[s.selectKey];
        return BdApi.UI.buildSettingsPanel({
            settings: [
                {
                    type: "category",
                    id: "selecting",
                    name: "Selecting",
                    collapsible: true,
                    shown: true,
                    settings: [
                        {
                            type: "dropdown",
                            id: "selectKey",
                            name: "Select key",
                            note: "Hold this key and click people to select them, or drag to draw a selection box.",
                            value: s.selectKey,
                            options: [
                                { label: "Ctrl or Shift", value: "ctrlShift" },
                                { label: "Ctrl only", value: "ctrl" },
                                { label: "Shift only", value: "shift" },
                                { label: "Alt only", value: "alt" }
                            ]
                        },
                        {
                            type: "switch",
                            id: "channelClickSelectsAll",
                            name: "Click a channel to select everyone in it",
                            note: `${mod} + click a voice channel's name selects all of its members.`,
                            value: s.channelClickSelectsAll
                        },
                        {
                            type: "switch",
                            id: "escClears",
                            name: "Esc clears the selection",
                            value: s.escClears
                        }
                    ]
                },
                {
                    type: "category",
                    id: "moving",
                    name: "Moving",
                    collapsible: true,
                    shown: true,
                    settings: [
                        {
                            type: "switch",
                            id: "dragMovesGroup",
                            name: "Drag one to move everyone",
                            note: "Dragging a selected person to another voice channel brings the rest of the selection with them.",
                            value: s.dragMovesGroup
                        },
                        {
                            type: "switch",
                            id: "keepSelection",
                            name: "Keep the selection after moving",
                            note: "Lets you move the same group again. Turn off to clear it once everyone has moved.",
                            value: s.keepSelection
                        },
                        {
                            type: "slider",
                            id: "actionDelay",
                            name: "Delay between people",
                            note: "People are handled one at a time. A longer gap is gentler on Discord's rate limits; rate-limit replies are waited out automatically.",
                            value: s.actionDelay,
                            min: 100,
                            max: 1000,
                            step: 50,
                            units: "ms",
                            markers: [100, 250, 500, 750, 1000]
                        },
                        {
                            type: "dropdown",
                            id: "confirmAbove",
                            name: "Ask before moving a large group",
                            note: "Shows a confirmation first when the move is bigger than this.",
                            value: s.confirmAbove,
                            options: [
                                { label: "Never ask", value: 0 },
                                { label: "More than 5 people", value: 5 },
                                { label: "More than 10 people", value: 10 },
                                { label: "More than 25 people", value: 25 }
                            ]
                        },
                        {
                            type: "switch",
                            id: "confirmDisconnect",
                            name: "Ask before disconnecting",
                            note: "Confirm before kicking people out of voice. Recommended.",
                            value: s.confirmDisconnect
                        }
                    ]
                },
                {
                    type: "category",
                    id: "appearance",
                    name: "Appearance",
                    collapsible: true,
                    shown: true,
                    settings: [
                        {
                            type: "color",
                            id: "accentColor",
                            name: "Highlight color",
                            note: "Used for selected people, the selection box and the progress bar.",
                            value: s.accentColor,
                            defaultColor: DEFAULT_SETTINGS.accentColor
                        },
                        {
                            type: "switch",
                            id: "showBar",
                            name: "Show the selection bar",
                            note: "Floating bar above your user panel with who's selected and move progress.",
                            value: s.showBar
                        },
                        {
                            type: "switch",
                            id: "showToasts",
                            name: "Show a message when an action finishes",
                            value: s.showToasts
                        }
                    ]
                },
                {
                    type: "button",
                    id: "whatsNew",
                    name: "What's new",
                    note: `See what changed in version ${this.meta.version}.`,
                    children: "Show changelog",
                    onClick: () => this.showChangelog()
                }
            ],
            onChange: (category, id, value) => {
                if (!(id in DEFAULT_SETTINGS)) return;
                if (typeof DEFAULT_SETTINGS[id] === "number") value = Number(value);
                this.settings[id] = value;
                this.saveSettings();
                if (id === "accentColor") this.applyAccent();
                if (id === "showBar") this.updateBar();
            }
        });
    }

    /* ---------- helpers ---------- */

    listen(event, handler) {
        const bound = handler.bind(this);
        document.addEventListener(event, bound, true);
        this.cleanups.push(() => document.removeEventListener(event, bound, true));
    }

    toast(text, type = "info", force = false) {
        if (force || this.settings.showToasts) BdApi.UI.showToast(text, { type });
    }

    isSelectKey(e) {
        switch (this.settings.selectKey) {
            case "ctrl": return e.ctrlKey && !e.altKey;
            case "shift": return e.shiftKey && !e.altKey;
            case "alt": return e.altKey;
            default: return (e.ctrlKey || e.shiftKey) && !e.altKey;
        }
    }

    /** Finds the user a voice-list row belongs to, via BdApi.ReactUtils. Results are cached per element. */
    static getUserIdFromElement(element) {
        if (userIdCache.has(element)) return userIdCache.get(element);
        let fiber = BdApi.ReactUtils.getInternalInstance(element);
        let id = null;
        for (let i = 0; fiber && i < 40; i++, fiber = fiber.return) {
            const props = fiber.memoizedProps;
            if (props?.user?.id) { id = props.user.id; break; }
            if (typeof props?.userId === "string") { id = props.userId; break; }
        }
        if (id) userIdCache.set(element, id);
        return id;
    }

    static getChannelIdFromRow(row) {
        return row?.getAttribute("data-list-item-id")?.replace("channels___", "") || null;
    }

    isVoiceChannel(channelId) {
        const channel = channelId && this.ChannelStore?.getChannel(channelId);
        return channel && VOICE_CHANNEL_TYPES.has(channel.type) ? channel : null;
    }

    voiceChannelOf(userId) {
        return this.VoiceStateStore?.getVoiceStateForUser?.(userId)?.channelId ?? null;
    }

    currentGuildId() {
        return this.SelectedGuildStore?.getGuildId?.() ?? null;
    }

    ensureGuild(guildId) {
        if (guildId && guildId !== this.guildId) {
            this.clearSelection();
            this.guildId = guildId;
        }
    }

    clearSelection() {
        this.selectedUsers.clear();
        this.refreshHighlights();
        this.updateBar();
    }

    refreshHighlights() {
        this.updateObserver();
        for (const el of document.querySelectorAll(VOICE_USER_SELECTOR)) {
            const id = BulkVoiceManager.getUserIdFromElement(el);
            el.classList.toggle("bvm-selected", !!id && this.selectedUsers.has(id));
            el.classList.toggle("bvm-moving", !!id && this.movingUsers.has(id));
        }
    }

    inChannelList(target) {
        if (!(target instanceof Element) || !this.currentGuildId()) return false;
        return !!(target.closest(CHANNEL_LIST_SELECTOR) || target.closest(VOICE_USER_SELECTOR) || target.closest(CHANNEL_ROW_SELECTOR));
    }

    can(perm, channel) {
        if (!channel?.guild_id) return true;
        try {
            return this.PermissionStore.can(perm, channel);
        } catch (e) {
            return false;
        }
    }

    canMoveInChannel(channel) {
        return this.can(MOVE_MEMBERS, channel);
    }

    /* ---------- overlay: selection box + selection bar ---------- */

    buildOverlay() {
        this.box = document.createElement("div");
        this.box.className = "bvm-box";
        this.box.style.display = "none";

        this.bar = document.createElement("div");
        this.bar.className = "bvm-bar bvm-hidden";
        this.bar.innerHTML = `
            <div class="bvm-avatars"></div>
            <div class="bvm-info">
                <div class="bvm-title"></div>
                <div class="bvm-hint"></div>
                <div class="bvm-progress" style="display:none"><div></div></div>
            </div>
            <button class="bvm-icon bvm-act" data-action="mute">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a4 4 0 0 0-4 4v5a4 4 0 0 0 8 0V6a4 4 0 0 0-4-4Z"/><path d="M6 11a1 1 0 1 0-2 0 8 8 0 0 0 7 7.94V21H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-2.06A8 8 0 0 0 20 11a1 1 0 1 0-2 0 6 6 0 0 1-12 0Z"/></svg>
            </button>
            <button class="bvm-icon bvm-act" data-action="deafen">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3a9 9 0 0 0-9 9v5a3 3 0 0 0 3 3h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H5a7 7 0 0 1 14 0h-2a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h1a3 3 0 0 0 3-3v-5a9 9 0 0 0-9-9Z"/></svg>
            </button>
            <button class="bvm-icon bvm-act bvm-disconnect" data-action="disconnect">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.1 13.4c-.2.5-.8.8-1.4.6l-3.1-1a1 1 0 0 1-.7-1v-1.8a13 13 0 0 0-7.8 0V12a1 1 0 0 1-.7 1l-3.1 1c-.6.2-1.2-.1-1.4-.6L2.1 11a1 1 0 0 1 .3-1.2 15.6 15.6 0 0 1 19.2 0 1 1 0 0 1 .3 1.2l-.8 2.4Z"/></svg>
            </button>
            <button class="bvm-icon bvm-close" aria-label="Clear selection">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.4 4L12 10.4L5.6 4L4 5.6L10.4 12L4 18.4L5.6 20L12 13.6L18.4 20L20 18.4L13.6 12L20 5.6L18.4 4Z"/></svg>
            </button>`;
        for (const button of this.bar.querySelectorAll(".bvm-act")) {
            button.addEventListener("click", e => {
                e.stopPropagation();
                this.requestAction(button.dataset.action, [...this.selectedUsers], "selected");
            });
        }
        this.bar.querySelector(".bvm-close").addEventListener("click", e => {
            e.stopPropagation();
            if (this.move) this.cancelMove();
            else this.clearSelection();
        });

        document.body.append(this.box, this.bar);
    }

    positionBar() {
        const list = document.querySelector(CHANNEL_LIST_SELECTOR);
        const rect = list?.getBoundingClientRect();
        if (rect && rect.width > 0) {
            this.bar.style.left = `${rect.left + 8}px`;
            this.bar.style.width = `${rect.width - 16}px`;
            this.bar.style.top = "";
            this.bar.style.bottom = `${window.innerHeight - Math.min(rect.bottom, window.innerHeight) + 8}px`;
        } else {
            this.bar.style.left = "80px";
            this.bar.style.width = "224px";
            this.bar.style.bottom = "64px";
        }
    }

    renderAvatars(ids) {
        const wrap = this.bar.querySelector(".bvm-avatars");
        wrap.textContent = "";
        for (const id of ids.slice(0, PILL_AVATARS)) {
            const user = this.UserStore?.getUser?.(id);
            const url = user?.getAvatarURL?.(this.guildId, 32);
            if (url) {
                const img = document.createElement("img");
                img.src = url;
                img.alt = "";
                img.title = user.globalName ?? user.username ?? "";
                wrap.append(img);
            } else {
                const span = document.createElement("span");
                span.textContent = (user?.username ?? "?")[0].toUpperCase();
                wrap.append(span);
            }
        }
        if (ids.length > PILL_AVATARS) {
            const more = document.createElement("span");
            more.textContent = `+${ids.length - PILL_AVATARS}`;
            wrap.append(more);
        }
    }

    updateBar() {
        if (!this.bar) return;
        const title = this.bar.querySelector(".bvm-title");
        const hint = this.bar.querySelector(".bvm-hint");
        const progress = this.bar.querySelector(".bvm-progress");
        const close = this.bar.querySelector(".bvm-close");
        for (const button of this.bar.querySelectorAll(".bvm-act")) {
            const plan = this.move ? null : this.planAction(button.dataset.action, [...this.selectedUsers]);
            button.style.display = plan ? "" : "none";
            if (!plan) continue;
            const label = `${plan.words[0]} selected`;
            button.title = label;
            button.setAttribute("aria-label", label);
            button.classList.toggle("bvm-active", plan.value === false); // everyone already muted/deafened
        }
        const mod = MODIFIER_LABELS[this.settings.selectKey];

        if (this.move) {
            const { total, done, failed, channelName, verb } = this.move;
            this.renderAvatars([...this.movingUsers, ...this.selectedUsers].filter((v, i, a) => a.indexOf(v) === i));
            title.textContent = `${verb} ${done + failed} of ${total}`;
            hint.textContent = channelName ? `to ${channelName}` : "";
            progress.style.display = "";
            progress.firstElementChild.style.width = `${total ? ((done + failed) / total) * 100 : 0}%`;
            close.title = "Stop";
            close.setAttribute("aria-label", "Stop");
        } else {
            const n = this.selectedUsers.size;
            this.renderAvatars([...this.selectedUsers]);
            title.textContent = `${n} ${n === 1 ? "person" : "people"} selected`;
            hint.textContent = n > 1
                ? (this.settings.dragMovesGroup ? "Drag one into a channel to move all" : "Right-click a channel to move them")
                : `${mod} + click to add more`;
            progress.style.display = "none";
            close.title = this.settings.escClears ? "Clear selection (Esc)" : "Clear selection";
            close.setAttribute("aria-label", "Clear selection");
        }

        const visible = this.settings.showBar && (!!this.move || this.selectedUsers.size > 0);
        if (visible) this.positionBar();
        this.bar.classList.toggle("bvm-hidden", !visible);
    }

    /* ---------- selection input ---------- */

    onKeyDown(e) {
        if (e.key !== "Escape" || !this.settings.escClears || this.selectedUsers.size === 0) return;
        // Leave Esc alone while a modal or menu is open so it closes that instead.
        if (document.querySelector('[role="dialog"], [role="menu"]')) return;
        this.clearSelection();
    }

    onMouseDown(e) {
        if (!this.isSelectKey(e)) {
            this.armGroupDrag(e);
            return;
        }
        if (e.button !== 0 && e.button !== 2) return;
        if (!this.inChannelList(e.target)) return;

        this.drag = { x: e.clientX, y: e.clientY, add: e.button === 0, button: e.button, dragging: false, target: e.target };
        e.preventDefault(); // stop shift-click text selection while selecting
        if (e.target.closest(VOICE_USER_SELECTOR) || e.target.closest(CHANNEL_ROW_SELECTOR)) e.stopPropagation();
    }

    onMouseMove(e) {
        if (!this.drag) return;
        if (!this.isSelectKey(e)) {
            this.cancelDrag();
            return;
        }
        if (!this.drag.dragging && Math.hypot(e.clientX - this.drag.x, e.clientY - this.drag.y) < DRAG_THRESHOLD) return;
        this.drag.dragging = true;

        const left = Math.min(e.clientX, this.drag.x), right = Math.max(e.clientX, this.drag.x);
        const top = Math.min(e.clientY, this.drag.y), bottom = Math.max(e.clientY, this.drag.y);

        Object.assign(this.box.style, { display: "block", left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px` });
        this.box.classList.toggle("bvm-removing", !this.drag.add);

        for (const el of document.querySelectorAll(VOICE_USER_SELECTOR)) {
            const r = el.getBoundingClientRect();
            const hit = !(r.left > right || r.right < left || r.top > bottom || r.bottom < top);
            el.classList.toggle("bvm-candidate", hit);
            el.classList.toggle("bvm-removing", hit && !this.drag.add);
        }
        e.preventDefault();
        e.stopPropagation();
    }

    onMouseUp(e) {
        // A plain click (no movement) on a selected user is not a drag: disarm.
        if (this.groupDrag && Math.hypot(e.clientX - this.groupDrag.x, e.clientY - this.groupDrag.y) < DRAG_THRESHOLD) {
            this.groupDrag = null;
        }

        const drag = this.drag;
        if (!drag || e.button !== drag.button) return;
        this.drag = null;
        this.box.style.display = "none";
        this.ensureGuild(this.currentGuildId());

        let handled = drag.dragging;
        if (drag.dragging) {
            for (const el of document.querySelectorAll(".bvm-candidate")) {
                el.classList.remove("bvm-candidate", "bvm-removing");
                const id = BulkVoiceManager.getUserIdFromElement(el);
                if (!id) continue;
                if (drag.add) this.selectedUsers.add(id);
                else this.selectedUsers.delete(id);
            }
        } else if (drag.button === 0) {
            handled = this.handleSelectClick(drag.target);
        }

        // Only swallow the follow-up click/context menu when we actually did something.
        this.suppressNextClick = handled && drag.button === 0;
        this.suppressNextContextMenu = handled && drag.button === 2;
        if (handled) {
            e.preventDefault();
            e.stopPropagation();
        }
        this.refreshHighlights();
        this.updateBar();
    }

    cancelDrag() {
        this.drag = null;
        if (this.box) this.box.style.display = "none";
        document.querySelectorAll(".bvm-candidate").forEach(el => el.classList.remove("bvm-candidate", "bvm-removing"));
    }

    handleSelectClick(target) {
        const userEl = target.closest(VOICE_USER_SELECTOR);
        if (userEl) {
            const id = BulkVoiceManager.getUserIdFromElement(userEl);
            if (!id) return false;
            if (this.selectedUsers.has(id)) this.selectedUsers.delete(id);
            else this.selectedUsers.add(id);
            return true;
        }

        if (!this.settings.channelClickSelectsAll) return false;
        const channelId = BulkVoiceManager.getChannelIdFromRow(target.closest(CHANNEL_ROW_SELECTOR));
        if (!this.isVoiceChannel(channelId)) return false;

        const ids = Object.keys(this.VoiceStateStore?.getVoiceStatesForChannel(channelId) ?? {});
        if (ids.length === 0) return true;
        // Whole channel already selected -> deselect it; otherwise select everyone in it.
        const allSelected = ids.every(id => this.selectedUsers.has(id));
        for (const id of ids) {
            if (allSelected) this.selectedUsers.delete(id);
            else this.selectedUsers.add(id);
        }
        return true;
    }

    onClick(e) {
        if (!this.suppressNextClick) return;
        this.suppressNextClick = false;
        e.preventDefault();
        e.stopPropagation();
    }

    onContextMenu(e) {
        if (!this.suppressNextContextMenu) return;
        this.suppressNextContextMenu = false;
        e.preventDefault();
        e.stopPropagation();
    }

    /* ---------- drag a selected user onto a channel ---------- */

    armGroupDrag(e) {
        this.groupDrag = null;
        if (!this.settings.dragMovesGroup || e.button !== 0 || this.selectedUsers.size < 2 || !(e.target instanceof Element)) return;
        const userEl = e.target.closest(VOICE_USER_SELECTOR);
        const userId = userEl && BulkVoiceManager.getUserIdFromElement(userEl);
        if (!userId || !this.selectedUsers.has(userId)) return;
        this.groupDrag = {
            userId,
            fromChannel: this.voiceChannelOf(userId),
            x: e.clientX,
            y: e.clientY,
            expires: Date.now() + 15000
        };
    }

    onDragEnd() {
        // Give Discord's own move request time to come back before giving up.
        if (this.groupDrag) this.groupDrag.expires = Math.min(this.groupDrag.expires, Date.now() + 5000);
    }

    onVoiceStateChange() {
        // Drop people who left voice entirely from the selection.
        if (this.selectedUsers.size && !this.move) {
            let changed = false;
            for (const id of this.selectedUsers) {
                if (!this.voiceChannelOf(id)) {
                    this.selectedUsers.delete(id);
                    changed = true;
                }
            }
            if (changed) this.refreshHighlights();
            this.updateBar(); // keeps the mute/deafen buttons in sync
        }

        const group = this.groupDrag;
        if (!group) return;
        if (Date.now() > group.expires) {
            this.groupDrag = null;
            return;
        }
        const channelId = this.voiceChannelOf(group.userId);
        if (!channelId || channelId === group.fromChannel) return;

        this.groupDrag = null;
        const channel = this.isVoiceChannel(channelId);
        if (!channel) return;
        if (!this.canMoveInChannel(channel)) {
            this.toast("You don't have permission to move people into that channel", "error", true);
            return;
        }
        this.requestMove(channel, group.userId);
    }

    /* ---------- moving ---------- */

    channelMenuPatch(tree, props) {
        const channel = props?.channel;
        if (!channel || !VOICE_CHANNEL_TYPES.has(channel.type)) return;

        const items = [];
        const busy = !!this.move;
        const selected = channel.guild_id === this.guildId ? [...this.selectedUsers] : [];

        if (selected.length && this.canMoveInChannel(channel)) {
            const toMove = this.usersToMove(channel.id).length;
            if (toMove > 0) {
                items.push({
                    id: "bvm-move",
                    label: `Move ${toMove} selected here`,
                    disabled: busy,
                    action: () => this.requestMove(channel)
                });
            }
        }

        const moveToItem = (ids, prefix, excludeId) => {
            const targets = this.voiceChannelsFor(channel.guild_id)
                .filter(c => c.id !== excludeId && this.canMoveInChannel(c))
                .map(target => ({ target, count: this.usersToMove(target.id, null, ids).length }))
                .filter(t => t.count > 0);
            if (targets.length === 0) return null;
            return {
                type: "submenu",
                id: `bvm-${prefix}-moveto`,
                label: "Move to",
                disabled: busy,
                items: targets.map(({ target, count }) => {
                    const occupants = Object.keys(this.VoiceStateStore?.getVoiceStatesForChannel(target.id) ?? {}).length;
                    return {
                        id: `bvm-${prefix}-moveto-${target.id}`,
                        label: occupants ? `${target.name}  (${occupants})` : target.name,
                        disabled: busy,
                        action: () => this.requestMove(target, null, ids)
                    };
                })
            };
        };

        // Mute, Unmute, Deafen, Undeafen, Disconnect: each shown only when it would change someone.
        const variants = [["mute", true], ["mute", false], ["deafen", true], ["deafen", false], ["disconnect", undefined]];
        const actionItems = (ids, source, prefix) => variants.map(([kind, value]) => {
            const plan = this.planAction(kind, ids, value);
            if (!plan) return null;
            return {
                id: `bvm-${prefix}-${plan.words[0].toLowerCase()}`,
                label: `${plan.words[0]} ${plan.users.length}`,
                color: kind === "disconnect" ? "danger" : undefined,
                disabled: busy,
                action: () => this.requestAction(kind, ids, source, value)
            };
        }).filter(Boolean);

        if (selected.length) {
            const sub = [moveToItem(selected, "selected", channel.id), ...actionItems(selected, "selected", "selected")].filter(Boolean);
            if (sub.length) items.push({ type: "submenu", id: "bvm-selected", label: `Selected (${selected.length})`, items: sub });
        }

        const me = this.UserStore?.getCurrentUser?.()?.id;
        const inChannel = Object.keys(this.VoiceStateStore?.getVoiceStatesForChannel(channel.id) ?? {}).filter(id => id !== me);
        if (inChannel.length) {
            const sub = [moveToItem(inChannel, "channel", channel.id), ...actionItems(inChannel, channel.name, "channel")].filter(Boolean);
            if (sub.length) items.push({ type: "submenu", id: "bvm-channel", label: `Everyone here (${inChannel.length})`, items: sub });
        }

        if (selected.length) {
            items.push({
                id: "bvm-clear",
                label: `Clear selection (${selected.length})`,
                action: () => this.clearSelection()
            });
        }
        if (items.length === 0) return;

        const built = [{ type: "separator" }, ...items].map(item => BdApi.ContextMenu.buildItem(item));
        const children = tree?.props?.children;
        if (Array.isArray(children)) children.push(...built);
        else if (tree?.props) tree.props.children = [children, ...built];
    }

    /** People (the selection by default) who are in voice and not already in the destination. */
    usersToMove(channelId, alreadyMovedId = null, ids = [...this.selectedUsers]) {
        return ids.filter(id => {
            if (id === alreadyMovedId) return false;
            const current = this.voiceChannelOf(id);
            return current && current !== channelId;
        });
    }

    /** The server's voice channels in sidebar order. */
    voiceChannelsFor(guildId) {
        const vocal = this.GuildChannelStore?.getChannels?.(guildId)?.VOCAL;
        if (Array.isArray(vocal)) {
            return vocal.map(entry => entry.channel ?? entry).filter(c => c && VOICE_CHANNEL_TYPES.has(c.type));
        }
        const all = this.ChannelStore?.getMutableGuildChannelsForGuild?.(guildId) ?? {};
        return Object.values(all).filter(c => VOICE_CHANNEL_TYPES.has(c.type)).sort((a, b) => a.position - b.position);
    }

    requestMove(channel, alreadyMovedId = null, ids = [...this.selectedUsers]) {
        if (this.move) return;
        const count = this.usersToMove(channel.id, alreadyMovedId, ids).length;
        if (count === 0) return;
        const limit = Number(this.settings.confirmAbove) || 0;
        if (limit > 0 && count > limit) {
            BdApi.UI.showConfirmationModal("Move a large group?", `Move ${count} people to ${channel.name}?`, {
                confirmText: `Move ${count}`,
                cancelText: "Cancel",
                onConfirm: () => this.moveUsers(ids, channel, alreadyMovedId)
            });
            return;
        }
        this.moveUsers(ids, channel, alreadyMovedId);
    }

    /**
     * Works out what an action would do to `ids`: who it applies to (in voice, and you have the
     * permission in their channel), and for mute/deafen whether it turns the flag on or off.
     * If everyone eligible already has it on, the action turns it off; otherwise it turns it on
     * for those who don't. Returns null when nobody is eligible.
     */
    planAction(kind, ids, forced = undefined) {
        const action = ACTIONS[kind];
        const eligible = ids.filter(id => {
            const channel = this.isVoiceChannel(this.voiceChannelOf(id));
            return channel && this.can(action.perm, channel);
        });
        if (eligible.length === 0) return null;
        if (!action.field) return { kind, users: eligible, value: null, words: action.on };

        const isOn = id => !!this.VoiceStateStore?.getVoiceStateForUser?.(id)?.[action.field];
        if (typeof forced === "boolean") {
            // Explicit Mute/Unmute etc.: only the people it would change.
            const users = eligible.filter(id => isOn(id) !== forced);
            return users.length ? { kind, users, value: forced, words: forced ? action.on : action.off } : null;
        }
        if (eligible.every(isOn)) return { kind, users: eligible, value: false, words: action.off };
        return { kind, users: eligible.filter(id => !isOn(id)), value: true, words: action.on };
    }

    requestAction(kind, ids, source, forced = undefined) {
        if (this.move) return;
        const plan = this.planAction(kind, ids, forced);
        if (!plan) {
            const verb = (forced === false ? ACTIONS[kind].off : ACTIONS[kind].on)[0].toLowerCase();
            this.toast(`Nobody there to ${verb}`, "warning", true);
            return;
        }
        const guildId = this.ChannelStore.getChannel(this.voiceChannelOf(plan.users[0]))?.guild_id;
        const run = () => this.runBatch({ guildId, users: plan.users, kind, value: plan.value, words: plan.words });
        if (kind !== "disconnect" || !this.settings.confirmDisconnect) return run();

        const n = plan.users.length;
        const who = source === "selected" ? `${n} selected ${n === 1 ? "person" : "people"}` : `everyone in ${source} (${n})`;
        BdApi.UI.showConfirmationModal("Disconnect from voice?", `This will disconnect ${who} from voice.`, {
            confirmText: "Disconnect",
            cancelText: "Cancel",
            danger: true,
            onConfirm: run
        });
    }

    /** Applies one action to one person through Discord's own action creators (REST as fallback). */
    async applyAction(guildId, userId, kind, value) {
        const m = this.setChannelModule;
        const viaHttp = body => {
            if (!this.HTTP?.patch) throw new Error(`No method available to ${kind}`);
            return this.HTTP.patch({ url: `/guilds/${guildId}/members/${userId}`, body });
        };
        switch (kind) {
            case "move": return m?.setChannel ? await m.setChannel(guildId, userId, value) : await viaHttp({ channel_id: value });
            case "disconnect": return m?.setChannel ? await m.setChannel(guildId, userId, null) : await viaHttp({ channel_id: null });
            case "mute": return m?.setServerMute ? await m.setServerMute(guildId, userId, value) : await viaHttp({ mute: value });
            case "deafen": return m?.setServerDeaf ? await m.setServerDeaf(guildId, userId, value) : await viaHttp({ deaf: value });
        }
        throw new Error(`Unknown action ${kind}`);
    }

    async applyWithRetry(guildId, userId, kind, value, token) {
        for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
            if (token !== this.moveToken) return false;
            try {
                await this.applyAction(guildId, userId, kind, value);
                return true;
            } catch (err) {
                const status = err?.status ?? err?.statusCode;
                if (status === 429 && attempt < MAX_RETRIES) {
                    const retryAfter = Number(err?.body?.retry_after ?? err?.retryAfter ?? 1);
                    await sleep(Math.max(250, retryAfter * 1000) + 50);
                    continue;
                }
                BdApi.Logger.error(this.meta.name, `${kind} failed for ${userId}`, err);
                return false;
            }
        }
        return false;
    }

    cancelMove() {
        this.moveToken++;
    }

    async moveSelectedUsers(channel, alreadyMovedId = null) {
        return this.moveUsers([...this.selectedUsers], channel, alreadyMovedId);
    }

    async moveUsers(ids, channel, alreadyMovedId = null) {
        const users = this.usersToMove(channel.id, alreadyMovedId, ids);
        await this.runBatch({
            guildId: channel.guild_id, users, kind: "move", value: channel.id,
            words: ["Move", "Moving", "Moved"], channelName: channel.name, alreadyMovedId
        });
    }

    /** Runs one action over `users`, one person at a time, showing progress in the bar. */
    async runBatch({ guildId, users, kind, value, words, channelName = null, alreadyMovedId = null }) {
        if (this.move || users.length === 0) return;
        this.guildId = guildId;

        const token = ++this.moveToken;
        const queue = [...users];
        this.move = { total: users.length, done: 0, failed: 0, channelName, verb: words[1] };
        this.updateBar();

        const gap = Math.max(100, Math.min(1000, Number(this.settings.actionDelay) || DEFAULT_SETTINGS.actionDelay));
        for (let i = 0; i < queue.length && token === this.moveToken; i++) {
            const id = queue[i];
            this.movingUsers.add(id);
            this.refreshHighlights();
            const ok = await this.applyWithRetry(guildId, id, kind, value, token);
            this.movingUsers.delete(id);
            if (ok) this.move.done++;
            else this.move.failed++;
            this.refreshHighlights();
            this.updateBar();
            if (i < queue.length - 1) await sleep(gap);
        }

        const { done, failed, total } = this.move;
        const skipped = total - done - failed;
        this.move = null;
        this.movingUsers.clear();
        if (kind === "disconnect") {
            for (const id of users) {
                if (!this.voiceChannelOf(id)) this.selectedUsers.delete(id);
            }
        } else if (kind === "move" && !this.settings.keepSelection && skipped === 0 && failed === 0) {
            for (const id of users) this.selectedUsers.delete(id);
            if (alreadyMovedId) this.selectedUsers.delete(alreadyMovedId);
        }
        this.refreshHighlights();
        this.updateBar();

        const past = words[2];
        if (skipped > 0) this.toast(`Stopped: ${past.toLowerCase()} ${done}, ${skipped} left`, "warning", true);
        else if (failed > 0) this.toast(`${past} ${done} of ${total}; ${failed} failed (see console)`, "error", true);
        else if (kind === "move") this.toast(`Moved ${done + (alreadyMovedId ? 1 : 0)} to ${channelName}`, "success");
        else this.toast(`${past} ${done}`, "success");
    }
};
