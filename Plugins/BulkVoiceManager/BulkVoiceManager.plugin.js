/**
 * @name BulkVoiceManager
 * @description Select several people in a voice channel and move, mute, deafen or disconnect them all at once. Ctrl/Shift + click to select, then drag one of them to another channel or use the right-click menu.
 * @version 1.3.0
 * @author wacns
 * @authorId 734136730357071894
 * @website https://github.com/wacns/BetterDiscord-Plugins/tree/main/Plugins/BulkVoiceManager
 * @source https://raw.githubusercontent.com/wacns/BetterDiscord-Plugins/main/Plugins/BulkVoiceManager/BulkVoiceManager.plugin.js
 * @wacnsLib ^1.0.0
 */

var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// Plugins/BulkVoiceManager/src/index.js
var index_exports = {};
__export(index_exports, {
  default: () => BulkVoiceManager
});
module.exports = __toCommonJS(index_exports);

// Plugins/BulkVoiceManager/src/styles.css
var styles_default = "/* ---------- people in the voice list ---------- */\r\n\r\n.bvm-selected > div {\r\n    border-radius: 6px;\r\n    background: color-mix(in srgb, var(--bvm-accent) 18%, transparent) !important;\r\n    box-shadow: inset 3px 0 0 var(--bvm-accent);\r\n    transition: background-color .12s ease;\r\n}\r\n.bvm-selected > div:hover {\r\n    background: color-mix(in srgb, var(--bvm-accent) 26%, transparent) !important;\r\n}\r\n.bvm-candidate > div {\r\n    border-radius: 6px;\r\n    background: color-mix(in srgb, var(--bvm-accent) 12%, transparent) !important;\r\n    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--bvm-accent) 70%, transparent);\r\n}\r\n.bvm-candidate.bvm-removing > div {\r\n    background: color-mix(in srgb, var(--status-danger, #f23f43) 12%, transparent) !important;\r\n    box-shadow: inset 0 0 0 1px var(--status-danger, #f23f43);\r\n}\r\n.bvm-moving > div {\r\n    animation: bvm-pulse .9s ease-in-out infinite;\r\n}\r\n@keyframes bvm-pulse { 50% { opacity: .4; } }\r\n\r\n/* ---------- drag-to-select box ---------- */\r\n\r\n.bvm-box {\r\n    position: fixed;\r\n    z-index: 10000;\r\n    pointer-events: none;\r\n    border: 1px solid var(--bvm-accent);\r\n    background: color-mix(in srgb, var(--bvm-accent) 12%, transparent);\r\n    border-radius: 4px;\r\n}\r\n.bvm-box.bvm-removing {\r\n    border-color: var(--status-danger, #f23f43);\r\n    background: color-mix(in srgb, var(--status-danger, #f23f43) 10%, transparent);\r\n}\r\n\r\n/* ---------- selection bar ---------- */\r\n\r\n.bvm-bar {\r\n    position: fixed;\r\n    z-index: 10000;\r\n    box-sizing: border-box;\r\n    display: flex;\r\n    flex-direction: column;\r\n    gap: 8px;\r\n    padding: 10px;\r\n    border-radius: 8px;\r\n    background: var(--background-floating, #111214);\r\n    border: 1px solid var(--border-subtle, #ffffff14);\r\n    box-shadow: 0 8px 24px rgba(0, 0, 0, .35);\r\n    color: var(--text-normal, #dbdee1);\r\n    font-family: var(--font-primary, inherit);\r\n    user-select: none;\r\n    transition: opacity .15s ease, transform .15s ease;\r\n}\r\n.bvm-bar.bvm-hidden {\r\n    opacity: 0;\r\n    transform: translateY(8px);\r\n    pointer-events: none;\r\n}\r\n.bvm-row {\r\n    display: flex;\r\n    align-items: center;\r\n    gap: 8px;\r\n}\r\n.bvm-avatars {\r\n    display: flex;\r\n    flex: none;\r\n}\r\n.bvm-avatars img, .bvm-avatars span {\r\n    width: 24px;\r\n    height: 24px;\r\n    border-radius: 50%;\r\n    border: 2px solid var(--background-floating, #111214);\r\n    margin-left: -8px;\r\n    object-fit: cover;\r\n    background: var(--background-modifier-accent, #4e5058);\r\n}\r\n.bvm-avatars > :first-child { margin-left: 0; }\r\n.bvm-avatars span {\r\n    display: inline-flex;\r\n    align-items: center;\r\n    justify-content: center;\r\n    box-sizing: border-box;\r\n    font-size: 10px;\r\n    font-weight: 700;\r\n    color: var(--text-normal, #dbdee1);\r\n}\r\n.bvm-title {\r\n    flex: 1;\r\n    min-width: 0;\r\n    font-size: 14px;\r\n    font-weight: 600;\r\n    line-height: 18px;\r\n    white-space: nowrap;\r\n    overflow: hidden;\r\n    text-overflow: ellipsis;\r\n}\r\n.bvm-hint {\r\n    margin-top: -4px;\r\n    font-size: 12px;\r\n    line-height: 16px;\r\n    color: var(--text-muted, #949ba4);\r\n}\r\n.bvm-progress {\r\n    height: 4px;\r\n    border-radius: 2px;\r\n    background: var(--background-modifier-accent, #4e505899);\r\n    overflow: hidden;\r\n}\r\n.bvm-progress > div {\r\n    height: 100%;\r\n    width: 0;\r\n    border-radius: 2px;\r\n    background: var(--bvm-accent);\r\n    transition: width .2s ease;\r\n}\r\n.bvm-close {\r\n    flex: none;\r\n    display: flex;\r\n    align-items: center;\r\n    justify-content: center;\r\n    width: 24px;\r\n    height: 24px;\r\n    padding: 0;\r\n    border: 0;\r\n    border-radius: 4px;\r\n    background: transparent;\r\n    color: var(--interactive-normal, #b5bac1);\r\n    cursor: pointer;\r\n}\r\n.bvm-close:hover {\r\n    background: var(--background-modifier-hover, #4e50583d);\r\n    color: var(--interactive-hover, #dbdee1);\r\n}\r\n.bvm-actions {\r\n    display: flex;\r\n    gap: 6px;\r\n}\r\n.bvm-action {\r\n    flex: 1 1 auto;\r\n    display: flex;\r\n    align-items: center;\r\n    justify-content: center;\r\n    height: 28px;\r\n    padding: 0 6px;\r\n    border: 0;\r\n    border-radius: 4px;\r\n    background: var(--background-modifier-hover, #4e50583d);\r\n    color: var(--interactive-normal, #b5bac1);\r\n    font-family: inherit;\r\n    font-size: 12px;\r\n    font-weight: 600;\r\n    white-space: nowrap;\r\n    cursor: pointer;\r\n}\r\n.bvm-action:hover {\r\n    background: var(--background-modifier-active, #4e505866);\r\n    color: var(--interactive-hover, #dbdee1);\r\n}\r\n.bvm-action.bvm-danger {\r\n    color: var(--status-danger, #f23f43);\r\n}\r\n.bvm-action.bvm-danger:hover {\r\n    background: color-mix(in srgb, var(--status-danger, #f23f43) 20%, transparent);\r\n}\r\n";

// Plugins/BulkVoiceManager/src/changelog.js
var changelog_default = {
  "1.3.0": [
    {
      title: "Changes",
      type: "improved",
      items: [
        "Now uses WacnsLib, a small shared library plugin for wacns's plugins: install and enable it alongside BulkVoiceManager.",
        "Behind the scenes: shared, tested code for settings, menus and running actions."
      ]
    }
  ],
  "1.2.0": [
    {
      title: "Improved",
      type: "improved",
      items: [
        "Clearer selection bar: Mute, Deafen and Disconnect are now labelled buttons on their own row, and the hint is no longer cut off."
      ]
    }
  ],
  "1.1.1": [
    {
      title: "Added",
      type: "added",
      items: [
        `"What's new" button in the plugin settings to open this changelog at any time.`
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
        'New "Delay between people" setting replaces "Move speed".',
        "Lighter on resources: only the channel list is watched for changes."
      ]
    }
  ]
};

// Plugins/BulkVoiceManager/src/constants.js
var VOICE_CHANNEL_TYPES = /* @__PURE__ */ new Set([2, 13]);
var MUTE_MEMBERS = 1n << 22n;
var DEAFEN_MEMBERS = 1n << 23n;
var MOVE_MEMBERS = 1n << 24n;
var ACTIONS = {
  mute: { perm: MUTE_MEMBERS, field: "mute", on: ["Mute", "Muting", "Muted"], off: ["Unmute", "Unmuting", "Unmuted"] },
  deafen: { perm: DEAFEN_MEMBERS, field: "deaf", on: ["Deafen", "Deafening", "Deafened"], off: ["Undeafen", "Undeafening", "Undeafened"] },
  disconnect: { perm: MOVE_MEMBERS, field: null, on: ["Disconnect", "Disconnecting", "Disconnected"], off: null }
};
var DRAG_THRESHOLD = 4;
var MAX_RETRIES = 4;
var BAR_AVATARS = 3;
var DEFAULT_SETTINGS = {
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
var MODIFIER_LABELS = {
  ctrlShift: "Ctrl/Shift",
  ctrl: "Ctrl",
  shift: "Shift",
  alt: "Alt"
};
var VOICE_USER_SELECTOR = '[class^="voiceUser"], [class*=" voiceUser"]';
var CHANNEL_ROW_SELECTOR = '[data-list-item-id^="channels___"]';
var CHANNEL_LIST_SELECTOR = '#channels, [data-list-id="channels"]';

// Plugins/BulkVoiceManager/src/SelectionBar.js
var ICONS = {
  close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.4 4L12 10.4L5.6 4L4 5.6L10.4 12L4 18.4L5.6 20L12 13.6L18.4 20L20 18.4L13.6 12L20 5.6L18.4 4Z"/></svg>'
};
var SelectionBar = class {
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
      button.addEventListener("click", (e) => {
        e.stopPropagation();
        this.plugin.requestAction(button.dataset.action, [...this.plugin.selectedUsers], "selected");
      });
    }
    el.querySelector(".bvm-close").addEventListener("click", (e) => {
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
    const { lib, guildId } = this.plugin;
    const wrap = this.element.querySelector(".bvm-avatars");
    wrap.textContent = "";
    for (const id of ids.slice(0, BAR_AVATARS)) {
      const user = lib?.Discord.getUser(id);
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
      const { total, done, failed, channelName, verb: verb2 } = move;
      this.renderAvatars([.../* @__PURE__ */ new Set([...movingUsers, ...selectedUsers])]);
      title.textContent = `${verb2} ${done + failed} of ${total}`;
      hint.textContent = channelName ? `to ${channelName}` : "";
      hint.style.display = channelName ? "" : "none";
      progress.style.display = "";
      progress.firstElementChild.style.width = `${total ? (done + failed) / total * 100 : 0}%`;
      actions.style.display = "none";
      close.title = "Stop";
      close.setAttribute("aria-label", "Stop");
    } else {
      const n = selectedUsers.size;
      this.renderAvatars([...selectedUsers]);
      title.textContent = `${n} selected`;
      hint.textContent = n > 1 ? settings.dragMovesGroup ? "Drag one into a channel to move all, or right-click a channel." : "Right-click a channel to move them." : `${MODIFIER_LABELS[settings.selectKey]} + click to add more people.`;
      hint.style.display = "";
      progress.style.display = "none";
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
};

// Plugins/BulkVoiceManager/src/settingsPanel.js
function buildSettingsSchema(s) {
  const mod = MODIFIER_LABELS[s.selectKey];
  return [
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
          max: 1e3,
          step: 50,
          units: "ms",
          markers: [100, 250, 500, 750, 1e3]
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
          note: "Floating bar above your user panel with who's selected, quick actions and progress.",
          value: s.showBar
        },
        {
          type: "switch",
          id: "showToasts",
          name: "Show a message when an action finishes",
          value: s.showToasts
        }
      ]
    }
  ];
}

// Library/gate/LibGate.js
var LIB = "WacnsLib";
var LIB_URL = "https://github.com/wacns/BetterDiscord-Plugins/tree/main/Library";
var WAIT_MS = 5e3;
var NOTICE_TEXT = {
  "missing": (names) => `${names} ${verb(names)} the WacnsLib library plugin. Download it, put it in your plugins folder and enable it.`,
  "disabled": (names) => `WacnsLib is turned off, so ${names} can't run.`,
  "not-started": (names) => `WacnsLib is on but didn't start, so ${names} can't run. Check WacnsLib in Settings → Plugins for an error.`,
  "too-old": (names, r) => `${names} ${verb(names)} WacnsLib ${r.need.replace("^", "")} or newer, but you have ${r.have}. Update WacnsLib in Settings → Plugins.`,
  "plugin-too-old": (names, r) => `${names} ${names.includes(",") ? "are" : "is"} older than your WacnsLib ${r.have}. Update ${names}.`,
  "start-failed": (names) => `${names} couldn't start. See the console for details, or try updating ${names}.`,
  "other": (names, r) => `${names} couldn't connect to WacnsLib (${r.reason}). See the console for details.`
};
function verb(names) {
  return names.includes(",") ? "need" : "needs";
}
function noticeKey(result) {
  const reason = NOTICE_TEXT[result.reason] ? result.reason : "other";
  if (reason === "too-old") return `${reason}:${result.need}`;
  return reason === "other" ? `other:${result.reason}` : reason;
}
function buttonsFor(result) {
  if (result.reason === "missing") return [{ label: "Get WacnsLib", onClick: () => window.open(LIB_URL, "_blank") }];
  if (result.reason === "disabled") return [{ label: "Enable WacnsLib", onClick: () => BdApi.Plugins.enable(LIB) }];
  return [];
}
var notice = {
  find(key) {
    return document.querySelector(`[data-wacnslib-notice="${CSS.escape(key)}"]`);
  },
  add(result, name) {
    const key = noticeKey(result);
    const existing = this.find(key);
    if (existing) {
      const names = JSON.parse(existing.dataset.names || "[]");
      if (!names.includes(name)) names.push(name);
      this.render(existing, names, result);
      return;
    }
    const el = document.createElement("span");
    el.dataset.wacnslibNotice = key;
    this.render(el, [name], result);
    try {
      const close = BdApi.UI.showNotice(el, { type: result.reason === "missing" || result.reason === "disabled" ? "warning" : "error", buttons: buttonsFor(result) });
      el.wacnslibClose = typeof close === "function" ? close : null;
    } catch (e) {
      BdApi.Logger.error(name, NOTICE_TEXT[result.reason]?.(name, result) ?? result.reason, e);
    }
  },
  render(el, names, result) {
    el.dataset.names = JSON.stringify(names);
    el.dataset.result = JSON.stringify({ reason: result.reason, have: result.have, need: result.need });
    const text = NOTICE_TEXT[result.reason] ?? NOTICE_TEXT.other;
    el.textContent = text(names.join(", "), result);
  },
  remove(name) {
    for (const el of document.querySelectorAll("[data-wacnslib-notice]")) {
      const names = JSON.parse(el.dataset.names || "[]").filter((n) => n !== name);
      if (names.length === 0) {
        try {
          el.wacnslibClose?.();
        } catch {
        }
        el.remove();
        continue;
      }
      this.render(el, names, JSON.parse(el.dataset.result || "{}"));
    }
  }
};
var LibGate = class {
  /**
   * @param {object} plugin  the plugin instance: needs meta, onReady(api); may have onTeardown()
   * @param {string} range   caret range of WacnsLib versions it works with, e.g. "^1.0.0"
   */
  constructor(plugin, range) {
    this.plugin = plugin;
    this.range = range;
    this.api = null;
    this.state = "idle";
    this.problem = null;
    this.timer = null;
  }
  get name() {
    return this.plugin.meta?.name ?? "Plugin";
  }
  start() {
    this.state = "waiting";
    this.problem = null;
    if (!this.tryAcquire()) this.arm();
  }
  /** WacnsLib calls this (through the plugin) when it starts. */
  onLibraryReady(lib) {
    if (this.state === "waiting" || this.state === "blocked") this.tryAcquire(lib);
  }
  stop() {
    clearTimeout(this.timer);
    notice.remove(this.name);
    if (this.state === "ready") this.teardown();
    this.api = null;
    this.problem = null;
    this.state = "idle";
  }
  /** After a while without the library, say why instead of waiting silently. */
  arm() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (this.state === "waiting") this.block(this.classify());
    }, WAIT_MS);
  }
  classify() {
    const lib = BdApi.Plugins.get(LIB);
    if (!lib) return { ok: false, reason: "missing" };
    if (!BdApi.Plugins.isEnabled(LIB)) return { ok: false, reason: "disabled" };
    return { ok: false, reason: "not-started" };
  }
  tryAcquire(lib = BdApi.Plugins.get(LIB)?.instance) {
    if (typeof lib?.request !== "function") return false;
    let result;
    try {
      result = lib.request(this.plugin.meta, this.range, { onLost: () => this.lost() });
    } catch (e) {
      result = { ok: false, reason: "request-failed", have: String(lib.version), need: this.range };
      BdApi.Logger.error(this.name, "Asking WacnsLib for its API failed", e);
    }
    if (result?.reason === "stopped") return false;
    if (!result?.ok) {
      this.block(result ?? { ok: false, reason: "request-failed" });
      return true;
    }
    clearTimeout(this.timer);
    notice.remove(this.name);
    this.problem = null;
    this.api = result.api;
    this.state = "ready";
    try {
      this.plugin.onReady(this.api);
    } catch (e) {
      BdApi.Logger.error(this.name, "Starting failed", e);
      BdApi.UI.showToast(`${this.name} couldn't start. See the console for details.`, { type: "error" });
      this.teardown();
      this.state = "blocked";
      this.problem = { ok: false, reason: "start-failed" };
    }
    return true;
  }
  block(result) {
    notice.remove(this.name);
    this.state = "blocked";
    this.problem = result;
    notice.add(result, this.name);
  }
  /** The library is stopping (disabled, reloaded or updated). Drop everything and wait for it to come back. */
  lost() {
    if (this.state !== "ready") return;
    try {
      this.plugin.onTeardown?.();
    } catch (e) {
      BdApi.Logger.error(this.name, "Stopping failed", e);
    }
    this.api = null;
    this.state = "waiting";
    this.arm();
  }
  teardown() {
    try {
      this.plugin.onTeardown?.();
    } catch (e) {
      BdApi.Logger.error(this.name, "Stopping failed", e);
    }
    try {
      this.api?.release();
    } catch (e) {
      BdApi.Logger.error(this.name, "Releasing WacnsLib failed", e);
    }
    this.api = null;
  }
  /** A settings panel that explains the problem, for while the plugin can't run. */
  panel() {
    const { React } = BdApi;
    const result = this.problem ?? this.classify();
    const text = (NOTICE_TEXT[result.reason] ?? NOTICE_TEXT.other)(this.name, { have: "?", need: this.range, ...result });
    const buttons = buttonsFor(result);
    return React.createElement(
      "div",
      { style: { color: "var(--text-normal, #dbdee1)", lineHeight: 1.4 } },
      React.createElement("p", { style: { marginTop: 0 } }, text),
      buttons.map((b) => React.createElement("button", {
        key: b.label,
        type: "button",
        onClick: b.onClick,
        style: { background: "var(--brand-500, #5865f2)", color: "#fff", border: 0, borderRadius: 4, padding: "6px 14px", cursor: "pointer" }
      }, b.label))
    );
  }
};

// Plugins/BulkVoiceManager/src/index.js
var BulkVoiceManager = class {
  constructor(meta) {
    this.meta = meta;
    this.gate = new LibGate(this, "^1.0.0");
    this.lib = null;
    this.settings = null;
    this.selectedUsers = /* @__PURE__ */ new Set();
    this.movingUsers = /* @__PURE__ */ new Set();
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
    api.Changelog.showIfUpdated(changelog_default);
    api.bd.DOM.addStyle(styles_default);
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
    api.ContextMenu.patchChannel((channel) => this.channelMenuItems(channel), { separator: true });
    this.observer = new MutationObserver(() => {
      if (this.pendingFrame) return;
      this.pendingFrame = requestAnimationFrame(() => {
        this.pendingFrame = null;
        this.refreshHighlights();
      });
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
    this.job?.cancel();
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
    document.querySelectorAll(".bvm-selected, .bvm-candidate, .bvm-moving, .bvm-removing").forEach((el) => el.classList.remove("bvm-selected", "bvm-candidate", "bvm-moving", "bvm-removing"));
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
    return this.lib.Settings.panel(this.settings, buildSettingsSchema(this.settings), {
      changelog: changelog_default,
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
      case "ctrl":
        return e.ctrlKey && !e.altKey;
      case "shift":
        return e.shiftKey && !e.altKey;
      case "alt":
        return e.altKey;
      default:
        return (e.ctrlKey || e.shiftKey) && !e.altKey;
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
    e.preventDefault();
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
    } else if (drag.button === 0) {
      handled = this.handleSelectClick(drag.target);
    }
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
    document.querySelectorAll(".bvm-candidate").forEach((el) => el.classList.remove("bvm-candidate", "bvm-removing"));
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
    const allSelected = ids.every((id) => this.selectedUsers.has(id));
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
      expires: Date.now() + 15e3
    };
  }
  onDragEnd() {
    if (this.groupDrag) this.groupDrag.expires = Math.min(this.groupDrag.expires, Date.now() + 5e3);
  }
  onVoiceStateChange() {
    if (this.selectedUsers.size && !this.move) {
      let changed = false;
      for (const id of this.selectedUsers) {
        if (!this.voiceChannelOf(id)) {
          this.selectedUsers.delete(id);
          changed = true;
        }
      }
      if (changed) this.refreshHighlights();
      this.updateBar();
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
      const targets = this.voiceChannelsFor(channel.guild_id).filter((c) => c.id !== excludeId && this.canMoveInChannel(c)).map((target) => ({ target, count: this.usersToMove(target.id, null, ids).length })).filter((t) => t.count > 0);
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
    const variants = [["mute", true], ["mute", false], ["deafen", true], ["deafen", false], ["disconnect", void 0]];
    const actionItems = (ids, source, prefix) => variants.map(([kind, value]) => {
      const plan = this.planAction(kind, ids, value);
      if (!plan) return null;
      return {
        id: `bvm-${prefix}-${plan.words[0].toLowerCase()}`,
        label: `${plan.words[0]} ${plan.users.length}`,
        color: kind === "disconnect" ? "danger" : void 0,
        disabled: busy,
        action: () => this.requestAction(kind, ids, source, value)
      };
    }).filter(Boolean);
    if (selected.length) {
      const sub = [moveToItem(selected, "selected", channel.id), ...actionItems(selected, "selected", "selected")].filter(Boolean);
      if (sub.length) items.push({ type: "submenu", id: "bvm-selected", label: `Selected (${selected.length})`, items: sub });
    }
    const me = this.lib.Discord.currentUser()?.id;
    const inChannel = this.peopleIn(channel.id).filter((id) => id !== me);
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
    return ids.filter((id) => {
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
      }).then((ok) => {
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
  planAction(kind, ids, forced = void 0) {
    const action = ACTIONS[kind];
    const eligible = ids.filter((id) => {
      const channel = this.isVoiceChannel(this.voiceChannelOf(id));
      return channel && this.can(action.perm, channel);
    });
    if (eligible.length === 0) return null;
    if (!action.field) return { kind, users: eligible, value: null, words: action.on };
    const isOn = (id) => !!this.store("VoiceStateStore")?.getVoiceStateForUser?.(id)?.[action.field];
    if (typeof forced === "boolean") {
      const users = eligible.filter((id) => isOn(id) !== forced);
      return users.length ? { kind, users, value: forced, words: forced ? action.on : action.off } : null;
    }
    if (eligible.every(isOn)) return { kind, users: eligible, value: false, words: action.off };
    return { kind, users: eligible.filter((id) => !isOn(id)), value: true, words: action.on };
  }
  requestAction(kind, ids, source, forced = void 0) {
    if (this.move) return;
    const plan = this.planAction(kind, ids, forced);
    if (!plan) {
      const verb2 = (forced === false ? ACTIONS[kind].off : ACTIONS[kind].on)[0].toLowerCase();
      this.toast(`Nobody there to ${verb2}`, "warning", true);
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
    }).then((ok) => {
      if (ok && this.lib === api) run();
    });
  }
  /* ---------- running actions ---------- */
  /** Applies one action to one person through Discord's own action creators (REST as fallback). */
  async applyAction(guildId, userId, kind, value) {
    const m = this.lib.Discord.VoiceActions();
    const viaHttp = (body) => {
      const http = this.lib.Discord.RestAPI();
      if (!http?.patch) throw new Error(`No method available to ${kind}`);
      return http.patch({ url: `/guilds/${guildId}/members/${userId}`, body });
    };
    switch (kind) {
      case "move":
        return m?.setChannel ? await m.setChannel(guildId, userId, value) : await viaHttp({ channel_id: value });
      case "disconnect":
        return m?.setChannel ? await m.setChannel(guildId, userId, null) : await viaHttp({ channel_id: null });
      case "mute":
        return m?.setServerMute ? await m.setServerMute(guildId, userId, value) : await viaHttp({ mute: value });
      case "deafen":
        return m?.setServerDeaf ? await m.setServerDeaf(guildId, userId, value) : await viaHttp({ deaf: value });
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
      guildId: channel.guild_id,
      users,
      kind: "move",
      value: channel.id,
      words: ["Move", "Moving", "Moved"],
      channelName: channel.name,
      alreadyMovedId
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
    const job = api.Queue.run(users, async (userId) => {
      await this.applyAction(guildId, userId, kind, value);
      move.done++;
      return true;
    }, {
      gap: this.settings.actionDelay,
      retries: MAX_RETRIES,
      describe: (userId) => `${userId} (${kind})`,
      onProgress: ({ failed: failed2, current }) => {
        if (this.move !== move) return;
        move.failed = failed2;
        this.movingUsers.clear();
        if (current !== null) this.movingUsers.add(current);
        this.refreshHighlights();
        this.updateBar();
      }
    });
    this.job = job;
    const result = await job.done;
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
    } else if (kind === "move" && !this.settings.keepSelection && left === 0 && failed === 0) {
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
};
module.exports = module.exports.default;
