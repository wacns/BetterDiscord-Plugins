import { BAR_AVATARS, CHANNEL_LIST_SELECTOR, MODIFIER_LABELS } from "./constants.js";

const ICONS = {
    close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.4 4L12 10.4L5.6 4L4 5.6L10.4 12L4 18.4L5.6 20L12 13.6L18.4 20L20 18.4L13.6 12L20 5.6L18.4 4Z"/></svg>'
};

/**
 * Floating bar above the user panel: who is selected, quick actions, and progress while an action runs.
 *
 *   [avatars] 3 selected                  [x]
 *   Drag one into a channel to move all
 *   [ Mute ] [ Deafen ] [ Disconnect ]        <- or a progress bar while running
 */
export default class SelectionBar {
    constructor(plugin) {
        this.plugin = plugin;
        this.element = null;
    }

    mount() {
        const el = document.createElement("div");
        el.className = "bvm-bar bvm-hidden";
        el.innerHTML = `
            <div class="bvm-row">
                <div class="bvm-avatars"></div>
                <div class="bvm-title"></div>
                <button class="bvm-close" aria-label="Clear selection">${ICONS.close}</button>
            </div>
            <div class="bvm-hint"></div>
            <div class="bvm-progress" style="display:none"><div></div></div>
            <div class="bvm-actions">
                <button class="bvm-action" data-action="mute"><span></span></button>
                <button class="bvm-action" data-action="deafen"><span></span></button>
                <button class="bvm-action bvm-danger" data-action="disconnect"><span></span></button>
            </div>`;

        for (const button of el.querySelectorAll(".bvm-action")) {
            button.addEventListener("click", e => {
                e.stopPropagation();
                this.plugin.requestAction(button.dataset.action, [...this.plugin.selectedUsers], "selected");
            });
        }
        el.querySelector(".bvm-close").addEventListener("click", e => {
            e.stopPropagation();
            if (this.plugin.move) this.plugin.cancelMove();
            else this.plugin.clearSelection();
        });

        document.body.append(el);
        this.element = el;
    }

    destroy() {
        this.element?.remove();
        this.element = null;
    }

    /** Sits just above the bottom of the channel list, matching its width. */
    position() {
        if (!this.element) return;
        const rect = document.querySelector(CHANNEL_LIST_SELECTOR)?.getBoundingClientRect();
        const style = this.element.style;
        if (rect && rect.width > 0) {
            style.left = `${rect.left + 8}px`;
            style.width = `${rect.width - 16}px`;
            style.bottom = `${window.innerHeight - Math.min(rect.bottom, window.innerHeight) + 8}px`;
        } else {
            style.left = "80px";
            style.width = "224px";
            style.bottom = "64px";
        }
    }

    renderAvatars(ids) {
        const { UserStore, guildId } = this.plugin;
        const wrap = this.element.querySelector(".bvm-avatars");
        wrap.textContent = "";
        for (const id of ids.slice(0, BAR_AVATARS)) {
            const user = UserStore?.getUser?.(id);
            const url = user?.getAvatarURL?.(guildId, 32);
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
        if (ids.length > BAR_AVATARS) {
            const more = document.createElement("span");
            more.textContent = `+${ids.length - BAR_AVATARS}`;
            wrap.append(more);
        }
    }

    update() {
        const el = this.element;
        if (!el) return;
        const plugin = this.plugin;
        const { settings, move, selectedUsers, movingUsers } = plugin;

        const title = el.querySelector(".bvm-title");
        const hint = el.querySelector(".bvm-hint");
        const progress = el.querySelector(".bvm-progress");
        const actions = el.querySelector(".bvm-actions");
        const close = el.querySelector(".bvm-close");

        if (move) {
            const { total, done, failed, channelName, verb } = move;
            this.renderAvatars([...new Set([...movingUsers, ...selectedUsers])]);
            title.textContent = `${verb} ${done + failed} of ${total}`;
            hint.textContent = channelName ? `to ${channelName}` : "";
            hint.style.display = channelName ? "" : "none";
            progress.style.display = "";
            progress.firstElementChild.style.width = `${total ? ((done + failed) / total) * 100 : 0}%`;
            actions.style.display = "none";
            close.title = "Stop";
            close.setAttribute("aria-label", "Stop");
        }
        else {
            const n = selectedUsers.size;
            this.renderAvatars([...selectedUsers]);
            title.textContent = `${n} selected`;
            hint.textContent = n > 1
                ? (settings.dragMovesGroup ? "Drag one into a channel to move all, or right-click a channel." : "Right-click a channel to move them.")
                : `${MODIFIER_LABELS[settings.selectKey]} + click to add more people.`;
            hint.style.display = "";
            progress.style.display = "none";

            // Each button shows what it will do right now, e.g. "Unmute" once everyone is muted.
            let anyAction = false;
            for (const button of el.querySelectorAll(".bvm-action")) {
                const plan = plugin.planAction(button.dataset.action, [...selectedUsers]);
                button.style.display = plan ? "" : "none";
                if (!plan) continue;
                anyAction = true;
                const label = plan.words[0];
                button.querySelector("span").textContent = label;
                button.title = `${label} ${plan.users.length} selected`;
                button.setAttribute("aria-label", button.title);
            }
            actions.style.display = anyAction ? "" : "none";
            close.title = settings.escClears ? "Clear selection (Esc)" : "Clear selection";
            close.setAttribute("aria-label", "Clear selection");
        }

        const visible = settings.showBar && (!!move || selectedUsers.size > 0);
        if (visible) this.position();
        el.classList.toggle("bvm-hidden", !visible);
    }
}
