import CSS from "./styles.css";
import CHANGELOG from "./changelog.js";
import SelectionBar from "./SelectionBar.js";
import buildSettingsSchema from "./settingsPanel.js";
import { LibGate } from "./vendor/LibGate.js";
import {
    ACTIONS, CHANNEL_LIST_SELECTOR, CHANNEL_ROW_SELECTOR, DEFAULT_SETTINGS, DRAG_THRESHOLD,
    MAX_RETRIES, MOVE_MEMBERS, VOICE_CHANNEL_TYPES, VOICE_USER_SELECTOR
} from "./constants.js";

export default class BulkVoiceManager {
    constructor(meta) {
        this.meta = meta;
        // Connects to the WacnsLib library plugin; onReady/onTeardown run when it is (or stops being) available.
        this.gate = new LibGate(this, __WACNSLIB_RANGE__);
        this.lib = null;
        this.settings = null;
        this.selectedUsers = new Set();
        this.movingUsers = new Set();
        this.guildId = null;
        this.drag = null;
        this.groupDrag = null;
        this.move = null;
        this.job = null;
        this.suppressNextClick = false;
        this.suppressNextContextMenu = false;
    }

    /* ---------- lifecycle ---------- */

    start() {
        this.gate.start();
    }

    stop() {
        this.gate.stop();
    }

    /** WacnsLib calls this when it starts after this plugin did. */
    onLibraryReady(lib) {
        this.gate.onLibraryReady(lib);
    }

    /** Everything set up through `api` (listeners, menu patch, styles, running actions) is undone by api.release(). */
    onReady(api) {
        this.lib = api;
        this.settings = api.Settings.load(DEFAULT_SETTINGS);
        api.Notify.setEnabled(() => !!this.settings?.showToasts);
        api.Changelog.showIfUpdated(CHANGELOG);

        api.bd.DOM.addStyle(CSS);
        this.applyAccent();

        this.box = document.createElement("div");
        this.box.className = "bvm-box";
        this.box.style.display = "none";
        document.body.append(this.box);

        this.bar = new SelectionBar(this);
        this.bar.mount();

        this.listen("mousedown", this.onMouseDown);
        this.listen("mousemove", this.onMouseMove);
        this.listen("mouseup", this.onMouseUp);
        this.listen("click", this.onClick);
        this.listen("contextmenu", this.onContextMenu);
        this.listen("dragend", this.onDragEnd);
        this.listen("keydown", this.onKeyDown);

        api.disposer.storeListener(this.store("VoiceStateStore"), () => this.onVoiceStateChange());
        api.ContextMenu.patchChannel(channel => this.channelMenuItems(channel), { separator: true });

        // Re-apply highlight classes after React re-renders the channel list.
        // Only the channel list is watched, and only while someone is selected.
        this.observer = new MutationObserver(() => {
            if (this.pendingFrame) return;
            this.pendingFrame = requestAnimationFrame(() => { this.pendingFrame = null; this.refreshHighlights(); });
        });
        this.updateObserver();

        api.disposer.listen(window, "resize", () => this.bar?.position());

        if (!api.Discord.VoiceActions()?.setChannel && !api.Discord.RestAPI()?.patch) {
            this.toast(`${this.meta.name} couldn't find Discord's move function; moving won't work.`, "error", true);
        }
    }

    /**
     * Drops everything plugin-local: the bar, the selection box, the observer, highlight classes and state.
     * Runs before api.release() (plugin stopping) or after the library stopped; also safe if onReady only partly ran.
     */
    onTeardown() {
        this.job?.cancel(); // stop a running action (release() would too)
        this.job = null;
        this.move = null;
        this.observer?.disconnect();
        this.observer = null;
        this.observedList = null;
        if (this.pendingFrame) cancelAnimationFrame(this.pendingFrame);
        this.pendingFrame = null;
        this.box?.remove();
        this.box = null;
        this.bar?.destroy();
        this.bar = null;
        this.selectedUsers.clear();
        this.movingUsers.clear();
        document.querySelectorAll(".bvm-selected, .bvm-candidate, .bvm-moving, .bvm-removing")
            .forEach(el => el.classList.remove("bvm-selected", "bvm-candidate", "bvm-moving", "bvm-removing"));
        this.guildId = null;
        this.drag = null;
        this.groupDrag = null;
        this.suppressNextClick = false;
        this.suppressNextContextMenu = false;
        this.settings = null;
        this.lib = null;
    }

    /** Called by BetterDiscord whenever you navigate; the channel list may have been replaced. */
    onSwitch() {
        if (!this.lib) return;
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

    getSettingsPanel() {
        if (!this.lib) return this.gate.panel();
        const updateBar = () => this.updateBar();
        // The library saves each change (typed like the defaults) and adds the "What's new" button.
        return this.lib.Settings.panel(this.settings, buildSettingsSchema(this.settings), {
            changelog: CHANGELOG,
            onChange: {
                accentColor: () => this.applyAccent(),
                showBar: updateBar,
                selectKey: updateBar,
                dragMovesGroup: updateBar,
                escClears: updateBar
            }
        });
    }

    applyAccent() {
        this.lib?.Theme.setVar("--bvm-accent", this.settings.accentColor);
    }

    /* ---------- helpers ---------- */

    listen(event, handler) {
        this.lib.disposer.listen(document, event, handler.bind(this), true);
    }

    toast(text, type = "info", force = false) {
        this.lib?.Notify.toast(text, { type, force });
    }

    /** A Discord store, looked up (and cached) by the library. */
    store(name) {
        return this.lib?.Discord.store(name) ?? null;
    }

    updateBar() {
        this.bar?.update();
    }

    isSelectKey(e) {
        switch (this.settings.selectKey) {
            case "ctrl": return e.ctrlKey && !e.altKey;
            case "shift": return e.shiftKey && !e.altKey;
            case "alt": return e.altKey;
            default: return (e.ctrlKey || e.shiftKey) && !e.altKey;
        }
    }

    isVoiceChannel(channelId) {
        const channel = channelId && this.lib?.Discord.getChannel(channelId);
        return channel && VOICE_CHANNEL_TYPES.has(channel.type) ? channel : null;
    }

    voiceChannelOf(userId) {
        return this.store("VoiceStateStore")?.getVoiceStateForUser?.(userId)?.channelId ?? null;
    }

    /** Ids of everyone in a voice channel. */
    peopleIn(channelId) {
        return Object.keys(this.store("VoiceStateStore")?.getVoiceStatesForChannel?.(channelId) ?? {});
    }

    currentGuildId() {
        return this.lib?.Discord.currentGuildId() ?? null;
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
        if (!this.lib) return;
        this.updateObserver();
        for (const el of document.querySelectorAll(VOICE_USER_SELECTOR)) {
            const id = this.lib.DOM.userIdFrom(el);
            el.classList.toggle("bvm-selected", !!id && this.selectedUsers.has(id));
            el.classList.toggle("bvm-moving", !!id && this.movingUsers.has(id));
        }
    }

    inChannelList(target) {
        if (!(target instanceof Element) || !this.currentGuildId()) return false;
        return !!(target.closest(CHANNEL_LIST_SELECTOR) || target.closest(VOICE_USER_SELECTOR) || target.closest(CHANNEL_ROW_SELECTOR));
    }

    /** Outside a server there is nothing to check; if Discord can't tell, assume you can't. */
    can(perm, channel) {
        if (!channel?.guild_id) return true;
        return this.lib?.Permissions.selfCan(perm, channel) === true;
    }

    canMoveInChannel(channel) {
        return this.can(MOVE_MEMBERS, channel);
    }

    /* ---------- selecting ---------- */

    onKeyDown(e) {
        if (e.key !== "Escape" || !this.settings.escClears || this.selectedUsers.size === 0) return;
        // Leave Esc alone while a modal or menu is open so it closes that instead.
        if (this.lib.DOM.isOverlayOpen()) return;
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
                const id = this.lib.DOM.userIdFrom(el);
                if (!id) continue;
                if (drag.add) this.selectedUsers.add(id);
                else this.selectedUsers.delete(id);
            }
        }
        else if (drag.button === 0) {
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
            const id = this.lib.DOM.userIdFrom(userEl);
            if (!id) return false;
            if (this.selectedUsers.has(id)) this.selectedUsers.delete(id);
            else this.selectedUsers.add(id);
            return true;
        }

        if (!this.settings.channelClickSelectsAll) return false;
        const channelId = this.lib.DOM.channelIdFrom(target.closest(CHANNEL_ROW_SELECTOR));
        if (!this.isVoiceChannel(channelId)) return false;

        const ids = this.peopleIn(channelId);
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

    /* ---------- drag a selected person onto a channel ---------- */

    armGroupDrag(e) {
        this.groupDrag = null;
        if (!this.settings.dragMovesGroup || e.button !== 0 || this.selectedUsers.size < 2 || !(e.target instanceof Element)) return;
        const userEl = e.target.closest(VOICE_USER_SELECTOR);
        const userId = userEl && this.lib.DOM.userIdFrom(userEl);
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
            this.updateBar(); // keeps the bar's buttons in sync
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

    /* ---------- right-click menu ---------- */

    /** Items for a channel's right-click menu (the library adds them after a separator), or null for none. */
    channelMenuItems(channel) {
        if (!VOICE_CHANNEL_TYPES.has(channel.type)) return null;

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
                items: targets.map(({ target }) => {
                    const occupants = this.peopleIn(target.id).length;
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

        const me = this.lib.Discord.currentUser()?.id;
        const inChannel = this.peopleIn(channel.id).filter(id => id !== me);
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
        return items.length ? items : null;
    }

    /* ---------- planning actions ---------- */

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
        return this.lib?.Discord.guildChannels(guildId, { types: [...VOICE_CHANNEL_TYPES] }) ?? [];
    }

    requestMove(channel, alreadyMovedId = null, ids = [...this.selectedUsers]) {
        if (this.move) return;
        const count = this.usersToMove(channel.id, alreadyMovedId, ids).length;
        if (count === 0) return;
        const limit = Number(this.settings.confirmAbove) || 0;
        if (limit > 0 && count > limit) {
            const api = this.lib;
            api.Modals.confirm({
                title: "Move a large group?",
                body: `Move ${count} people to ${channel.name}?`,
                confirmText: `Move ${count}`,
                cancelText: "Cancel"
            }).then(ok => {
                // Ignore an answer that comes after the plugin (or the library) stopped.
                if (ok && this.lib === api) this.moveUsers(ids, channel, alreadyMovedId);
            });
            return;
        }
        this.moveUsers(ids, channel, alreadyMovedId);
    }

    /**
     * Works out what an action would do to `ids`: who it applies to (in voice, and you have the
     * permission in their channel), and for mute/deafen whether it turns the flag on or off.
     * With `forced` true/false it only targets people that value would change. Without it, the
     * action turns the flag off if everyone already has it, otherwise on for those who don't.
     * Returns null when nobody would be affected.
     */
    planAction(kind, ids, forced = undefined) {
        const action = ACTIONS[kind];
        const eligible = ids.filter(id => {
            const channel = this.isVoiceChannel(this.voiceChannelOf(id));
            return channel && this.can(action.perm, channel);
        });
        if (eligible.length === 0) return null;
        if (!action.field) return { kind, users: eligible, value: null, words: action.on };

        const isOn = id => !!this.store("VoiceStateStore")?.getVoiceStateForUser?.(id)?.[action.field];
        if (typeof forced === "boolean") {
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
        const guildId = this.lib.Discord.getChannel(this.voiceChannelOf(plan.users[0]))?.guild_id;
        const run = () => this.runBatch({ guildId, users: plan.users, kind, value: plan.value, words: plan.words });
        if (kind !== "disconnect" || !this.settings.confirmDisconnect) return run();

        const n = plan.users.length;
        const who = source === "selected" ? `${n} selected ${n === 1 ? "person" : "people"}` : `everyone in ${source} (${n})`;
        const api = this.lib;
        api.Modals.confirm({
            title: "Disconnect from voice?",
            body: `This will disconnect ${who} from voice.`,
            confirmText: "Disconnect",
            cancelText: "Cancel",
            danger: true
        }).then(ok => {
            if (ok && this.lib === api) run();
        });
    }

    /* ---------- running actions ---------- */

    /** Applies one action to one person through Discord's own action creators (REST as fallback). */
    async applyAction(guildId, userId, kind, value) {
        const m = this.lib.Discord.VoiceActions();
        const viaHttp = body => {
            const http = this.lib.Discord.RestAPI(); // only looked up when the action creators are missing
            if (!http?.patch) throw new Error(`No method available to ${kind}`);
            return http.patch({ url: `/guilds/${guildId}/members/${userId}`, body });
        };
        switch (kind) {
            case "move": return m?.setChannel ? await m.setChannel(guildId, userId, value) : await viaHttp({ channel_id: value });
            case "disconnect": return m?.setChannel ? await m.setChannel(guildId, userId, null) : await viaHttp({ channel_id: null });
            case "mute": return m?.setServerMute ? await m.setServerMute(guildId, userId, value) : await viaHttp({ mute: value });
            case "deafen": return m?.setServerDeaf ? await m.setServerDeaf(guildId, userId, value) : await viaHttp({ deaf: value });
        }
        throw new Error(`Unknown action ${kind}`);
    }

    cancelMove() {
        this.job?.cancel();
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

    /**
     * Runs one action over `users`, one person at a time, showing progress in the bar.
     * The library's queue keeps the gap between people and waits out rate limits (HTTP 429).
     */
    async runBatch({ guildId, users, kind, value, words, channelName = null, alreadyMovedId = null }) {
        if (this.move || users.length === 0) return;
        const api = this.lib;
        this.guildId = guildId;

        const move = { total: users.length, done: 0, failed: 0, channelName, verb: words[1] };
        this.move = move;
        this.updateBar();

        const job = api.Queue.run(users, async userId => {
            await this.applyAction(guildId, userId, kind, value);
            move.done++; // counted here so a person handled just before "Stop" still counts as done
            return true;
        }, {
            gap: this.settings.actionDelay,
            retries: MAX_RETRIES,
            describe: userId => `${userId} (${kind})`,
            onProgress: ({ failed, current }) => {
                if (this.move !== move) return;
                move.failed = failed;
                this.movingUsers.clear();
                if (current !== null) this.movingUsers.add(current);
                this.refreshHighlights();
                this.updateBar();
            }
        });
        this.job = job;
        const result = await job.done;

        // Stopped (or the library went away) while running: everything is already torn down.
        if (this.lib !== api || this.move !== move) return;
        this.job = null;

        const { done, total } = move;
        const failed = result.failed;
        const left = total - done - failed - result.skipped;
        this.move = null;
        this.movingUsers.clear();
        if (kind === "disconnect") {
            for (const id of users) {
                if (!this.voiceChannelOf(id)) this.selectedUsers.delete(id);
            }
        }
        else if (kind === "move" && !this.settings.keepSelection && left === 0 && failed === 0) {
            for (const id of users) this.selectedUsers.delete(id);
            if (alreadyMovedId) this.selectedUsers.delete(alreadyMovedId);
        }
        this.refreshHighlights();
        this.updateBar();

        const past = words[2];
        if (left > 0) this.toast(`Stopped: ${past.toLowerCase()} ${done}, ${left} left`, "warning", true);
        else if (failed > 0) this.toast(`${past} ${done} of ${total}; ${failed} failed (see console)`, "error", true);
        else if (kind === "move") this.toast(`Moved ${done + (alreadyMovedId ? 1 : 0)} to ${channelName}`, "success");
        else this.toast(`${past} ${done}`, "success");
    }
}
