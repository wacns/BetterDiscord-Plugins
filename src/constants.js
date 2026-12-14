export const VOICE_CHANNEL_TYPES = new Set([2, 13]); // GUILD_VOICE, GUILD_STAGE_VOICE

// Discord permission bits; the same values as WacnsLib's Permissions.FLAGS (checked by the tests).
// Kept here because ACTIONS below is built before the library is available.
export const MUTE_MEMBERS = 1n << 22n;
export const DEAFEN_MEMBERS = 1n << 23n;
export const MOVE_MEMBERS = 1n << 24n;

/**
 * Voice actions that can be applied to a group.
 * `field` is the voice-state flag the action toggles (null for one-way actions).
 * `on` / `off` are [verb, -ing form, past tense] used in labels and messages.
 */
export const ACTIONS = {
    mute: { perm: MUTE_MEMBERS, field: "mute", on: ["Mute", "Muting", "Muted"], off: ["Unmute", "Unmuting", "Unmuted"] },
    deafen: { perm: DEAFEN_MEMBERS, field: "deaf", on: ["Deafen", "Deafening", "Deafened"], off: ["Undeafen", "Undeafening", "Undeafened"] },
    disconnect: { perm: MOVE_MEMBERS, field: null, on: ["Disconnect", "Disconnecting", "Disconnected"], off: null }
};

export const DRAG_THRESHOLD = 4;
export const MAX_RETRIES = 4; // rate-limit retries per person (WacnsLib's Queue waits each one out)
export const BAR_AVATARS = 3;

export const DEFAULT_SETTINGS = {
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

export const MODIFIER_LABELS = {
    ctrlShift: "Ctrl/Shift",
    ctrl: "Ctrl",
    shift: "Shift",
    alt: "Alt"
};

export const VOICE_USER_SELECTOR = '[class^="voiceUser"], [class*=" voiceUser"]';
export const CHANNEL_ROW_SELECTOR = '[data-list-item-id^="channels___"]';
export const CHANNEL_LIST_SELECTOR = '#channels, [data-list-id="channels"]';
