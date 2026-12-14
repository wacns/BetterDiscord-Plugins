/**
 * @name WhoCanAccess
 * @description Right-click any channel and choose "Who can access" to see which members and roles can view it (or use any other permission there), with the exact reason for each: roles, channel overrides, Administrator, owner or timeout.
 * @version 1.0.0
 * @author wacns
 * @authorId 734136730357071894
 * @website https://github.com/wacns/BetterDiscord-Plugins/tree/main/Plugins/WhoCanAccess
 * @source https://raw.githubusercontent.com/wacns/BetterDiscord-Plugins/main/Plugins/WhoCanAccess/WhoCanAccess.plugin.js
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

// Plugins/WhoCanAccess/src/index.jsx
var index_exports = {};
__export(index_exports, {
  default: () => WhoCanAccess
});
module.exports = __toCommonJS(index_exports);

// Plugins/WhoCanAccess/src/styles.css
var styles_default = "/* WhoCanAccess. Colours come from Discord's own theme variables (old and new names) so light, dark and custom themes all work. */\r\n\r\n.wca-root {\r\n    --wca-bg: var(--background-secondary, var(--background-base-lower, #2b2d31));\r\n    --wca-bg-alt: var(--background-secondary-alt, var(--background-base-lowest, #232428));\r\n    --wca-hover: var(--background-modifier-hover, rgba(78, 80, 88, 0.3));\r\n    --wca-border: var(--background-modifier-accent, var(--border-subtle, rgba(78, 80, 88, 0.48)));\r\n    --wca-text: var(--text-normal, var(--text-default, #dbdee1));\r\n    --wca-muted: var(--text-muted, #949ba4);\r\n    --wca-strong: var(--header-primary, var(--text-strong, #f2f3f5));\r\n    --wca-allow: var(--status-positive, var(--green-360, #23a55a));\r\n    --wca-deny: var(--status-danger, var(--red-400, #f23f43));\r\n    --wca-special: var(--status-warning, var(--yellow-300, #f0b232));\r\n    --wca-accent: var(--brand-500, var(--brand-experiment, #5865f2));\r\n\r\n    display: flex;\r\n    flex-direction: column;\r\n    gap: 10px;\r\n    color: var(--wca-text);\r\n    font-size: 14px;\r\n    line-height: 1.35;\r\n    min-width: 0;\r\n}\r\n\r\n\r\n.wca-sub { color: var(--wca-muted); font-size: 13px; margin-top: -4px; }\r\n\r\n.wca-controls { display: flex; gap: 8px; flex-wrap: wrap; }\r\n\r\n.wca-select, .wca-search {\r\n    background: var(--wca-bg-alt);\r\n    color: var(--wca-text);\r\n    border: 1px solid var(--wca-border);\r\n    border-radius: 6px;\r\n    padding: 7px 10px;\r\n    font: inherit;\r\n    outline: none;\r\n    min-width: 0;\r\n}\r\n.wca-select { flex: 1 1 220px; cursor: pointer; }\r\n.wca-search { flex: 1 1 180px; }\r\n.wca-select:focus, .wca-search:focus { border-color: var(--wca-accent); }\r\n.wca-select option, .wca-select optgroup { background: var(--wca-bg-alt); color: var(--wca-text); }\r\n\r\n.wca-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--wca-border); }\r\n.wca-tab {\r\n    background: none;\r\n    border: none;\r\n    border-bottom: 2px solid transparent;\r\n    color: var(--wca-muted);\r\n    padding: 6px 10px;\r\n    margin-bottom: -1px;\r\n    font: inherit;\r\n    font-weight: 500;\r\n    cursor: pointer;\r\n}\r\n.wca-tab:hover { color: var(--wca-text); }\r\n.wca-tab.wca-active { color: var(--wca-strong); border-bottom-color: var(--wca-accent); }\r\n.wca-count { margin-left: 4px; font-size: 12px; opacity: 0.8; }\r\n\r\n.wca-note {\r\n    background: var(--wca-bg-alt);\r\n    border-radius: 6px;\r\n    padding: 8px 10px;\r\n    font-size: 13px;\r\n    color: var(--wca-muted);\r\n}\r\n.wca-note.wca-warn { background: color-mix(in srgb, var(--wca-special) 14%, var(--wca-bg-alt)); color: var(--wca-text); }\r\n\r\n.wca-list {\r\n    display: flex;\r\n    flex-direction: column;\r\n    /* Sized to fit inside BetterDiscord's large modal (at most min(960px, 70vh) tall) so only the list scrolls. */\r\n    max-height: max(180px, calc(min(960px, 70vh) - 400px));\r\n    overflow-y: auto;\r\n    margin: 0 -6px;\r\n    padding: 0 6px;\r\n}\r\n\r\n.wca-list::-webkit-scrollbar { width: 8px; }\r\n.wca-list::-webkit-scrollbar-track { background: transparent; }\r\n.wca-list::-webkit-scrollbar-thumb {\r\n    background: var(--scrollbar-auto-thumb, var(--scrollbar-thin-thumb, rgba(26, 27, 30, 0.9)));\r\n    border-radius: 4px;\r\n}\r\n\r\n.wca-row {\r\n    display: flex;\r\n    align-items: center;\r\n    gap: 10px;\r\n    padding: 6px 8px;\r\n    border-radius: 6px;\r\n    cursor: pointer;\r\n    min-width: 0;\r\n    background: none;\r\n    border: none;\r\n    color: inherit;\r\n    font: inherit;\r\n    text-align: left;\r\n    width: 100%;\r\n}\r\n.wca-row:hover, .wca-row:focus-visible { background: var(--wca-hover); outline: none; }\r\n.wca-row.wca-open { background: var(--wca-hover); }\r\n\r\n.wca-avatar { width: 32px; height: 32px; border-radius: 50%; flex: none; object-fit: cover; }\r\n.wca-dot { width: 12px; height: 12px; border-radius: 50%; flex: none; margin: 0 10px; background: var(--wca-muted); }\r\n\r\n.wca-names { display: flex; flex-direction: column; min-width: 0; flex: 1 1 auto; }\r\n.wca-name-row { display: flex; align-items: center; gap: 6px; min-width: 0; }\r\n.wca-name { color: var(--wca-strong); font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }\r\n.wca-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }\r\n.wca-handle { color: var(--wca-muted); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\r\n.wca-tag {\r\n    font-size: 10px;\r\n    font-weight: 600;\r\n    text-transform: uppercase;\r\n    background: var(--wca-accent);\r\n    color: #fff;\r\n    border-radius: 3px;\r\n    padding: 0 4px;\r\n    flex: none;\r\n}\r\n\r\n.wca-reason {\r\n    flex: 0 1 auto;\r\n    max-width: 45%;\r\n    font-size: 12px;\r\n    padding: 2px 8px;\r\n    border-radius: 10px;\r\n    white-space: nowrap;\r\n    overflow: hidden;\r\n    text-overflow: ellipsis;\r\n    background: var(--wca-bg-alt);\r\n    color: var(--wca-muted);\r\n}\r\n.wca-tone-allow { color: var(--wca-allow); }\r\n.wca-tone-deny { color: var(--wca-deny); }\r\n.wca-tone-special { color: var(--wca-special); }\r\n.wca-tone-role { color: var(--wca-text); }\r\n\r\n.wca-steps {\r\n    list-style: none;\r\n    margin: 2px 0 8px 50px;\r\n    padding: 0;\r\n    display: flex;\r\n    flex-direction: column;\r\n    gap: 4px;\r\n    font-size: 13px;\r\n}\r\n.wca-step { display: flex; gap: 8px; align-items: baseline; }\r\n.wca-step-mark { flex: none; width: 14px; text-align: center; font-weight: 700; }\r\n.wca-step-allow .wca-step-mark { color: var(--wca-allow); }\r\n.wca-step-deny .wca-step-mark { color: var(--wca-deny); }\r\n.wca-step-label { color: var(--wca-strong); font-weight: 500; }\r\n.wca-step-detail { color: var(--wca-muted); }\r\n\r\n.wca-empty { color: var(--wca-muted); text-align: center; padding: 24px 0; }\r\n\r\n.wca-more {\r\n    align-self: center;\r\n    margin: 6px 0;\r\n    background: var(--wca-bg-alt);\r\n    border: 1px solid var(--wca-border);\r\n    color: var(--wca-text);\r\n    border-radius: 6px;\r\n    padding: 5px 14px;\r\n    font: inherit;\r\n    cursor: pointer;\r\n}\r\n.wca-more:hover { background: var(--wca-hover); }\r\n";

// Plugins/WhoCanAccess/src/changelog.js
var changelog_default = {
  "1.0.0": [
    {
      title: "First release",
      type: "added",
      items: [
        'Right-click a channel or category and choose "Who can access" to see who can view it, or use any other permission there.',
        "Every member gets a one-line reason; click them for each step Discord applies.",
        "Can't and Roles tabs, search, and a right-click menu for each member.",
        "Uses WacnsLib, a small shared library plugin: keep it installed and enabled."
      ]
    }
  ]
};

// Plugins/WhoCanAccess/src/permissions.js
var bit = (n) => 1n << BigInt(n);
var FLAGS = {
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
var ALL = Object.values(FLAGS).reduce((a, b) => a | b, 0n);
var SEND_DEPENDENT = FLAGS.MENTION_EVERYONE | FLAGS.SEND_TTS_MESSAGES | FLAGS.ATTACH_FILES | FLAGS.EMBED_LINKS;
var TIMEOUT_KEEPS = FLAGS.VIEW_CHANNEL | FLAGS.READ_MESSAGE_HISTORY;
var QUARANTINE_KEEPS = FLAGS.VIEW_CHANNEL | FLAGS.READ_MESSAGE_HISTORY | FLAGS.CHANGE_NICKNAME;
var PENDING_KEEPS = FLAGS.VIEW_CHANNEL | FLAGS.READ_MESSAGE_HISTORY;
var CONNECT_DEPENDENT = FLAGS.MANAGE_CHANNELS | FLAGS.MANAGE_ROLES | FLAGS.PRIORITY_SPEAKER | FLAGS.STREAM | FLAGS.SPEAK | FLAGS.MUTE_MEMBERS | FLAGS.DEAFEN_MEMBERS | FLAGS.MOVE_MEMBERS | FLAGS.USE_VAD | FLAGS.REQUEST_TO_SPEAK | FLAGS.USE_EMBEDDED_ACTIVITIES | FLAGS.USE_SOUNDBOARD | FLAGS.USE_EXTERNAL_SOUNDS;
var QUARANTINE_MEMBER_FLAGS = 1 << 7 | 1 << 10;
var OBFUSCATED_CHANNEL_FLAG = 1 << 17;
var CHANNEL_TYPES = {
  TEXT: 0,
  VOICE: 2,
  CATEGORY: 4,
  ANNOUNCEMENT: 5,
  STAGE: 13,
  FORUM: 15,
  MEDIA: 16
};
var SUPPORTED_TYPES = new Set(Object.values(CHANNEL_TYPES));
var T = "text";
var V = "voice";
var S = "stage";
var PERMISSIONS = [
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
].map((p) => ({ ...p, flag: FLAGS[p.key] }));
var PERMISSION_BY_KEY = Object.fromEntries(PERMISSIONS.map((p) => [p.key, p]));
function columnFor(type) {
  switch (type) {
    case CHANNEL_TYPES.VOICE:
      return V;
    case CHANNEL_TYPES.STAGE:
      return S;
    case CHANNEL_TYPES.CATEGORY:
      return null;
    default:
      return T;
  }
}
function permissionsForChannelType(type) {
  const column = columnFor(type);
  return column ? PERMISSIONS.filter((p) => p.on.includes(column)) : PERMISSIONS;
}
function toBig(value) {
  if (typeof value === "bigint") return value;
  if (value === null || value === void 0 || value === "") return 0n;
  try {
    return BigInt(value);
  } catch {
    return 0n;
  }
}
function compareIds(a, b) {
  a = String(a);
  b = String(b);
  return a.length - b.length || (a < b ? -1 : a > b ? 1 : 0);
}
function isMemberOverwrite(overwrite) {
  return overwrite?.type === 1 || overwrite?.type === "member" || overwrite?.type === "1";
}
function isQuarantined(member) {
  return ((Number(member?.flags) || 0) & QUARANTINE_MEMBER_FLAGS) !== 0;
}
function isObfuscated(channel) {
  return ((Number(channel?.flags) || 0) & OBFUSCATED_CHANNEL_FLAG) !== 0;
}
function isTimedOut(member, now = Date.now()) {
  const until = member?.communicationDisabledUntil;
  if (!until) return false;
  const end = typeof until === "number" ? until : Date.parse(until);
  return Number.isFinite(end) && end > now;
}
function explain({ guildId, ownerId, roles, channel, userId, roleIds, timedOut = false, quarantined = false, pending = false, pendingKeeps: pendingKeeps2 = PENDING_KEEPS, flag }) {
  const steps = [];
  const everyone = roles.get(guildId);
  const memberRoles = (roleIds ?? []).map((id) => roles.get(id)).filter(Boolean).sort((a, b) => (b.position ?? 0) - (a.position ?? 0) || compareIds(a.id, b.id));
  const roleName = (r) => r.id === guildId ? "@everyone" : `@${r.name}`;
  const names = (list) => list.map(roleName).join(", ");
  const lead = (list) => list.find((r) => r.id === guildId) ?? list[0];
  if (userId && ownerId && userId === ownerId) {
    steps.push({ label: "Server owner", effect: "allow", detail: "The owner has every permission everywhere." });
    return { allowed: true, discordAllowed: true, summary: "Server owner", tone: "special", steps };
  }
  const baseRoles = [everyone, ...memberRoles].filter(Boolean);
  const adminRoles = baseRoles.filter((r) => toBig(r.permissions) & FLAGS.ADMINISTRATOR);
  if (adminRoles.length) {
    steps.push({ label: "Administrator", effect: "allow", detail: `Granted by ${names(adminRoles)}. Administrator ignores every channel override.` });
    if (pending && !(flag & toBig(pendingKeeps2))) {
      steps.push({ label: "Hasn't accepted the rules", effect: "deny", detail: "They haven't finished the server's rules screening yet, so even Administrator is limited to looking around." });
      steps.push({ label: "Result: denied", effect: "deny" });
      return { allowed: false, discordAllowed: false, summary: "Hasn't accepted the rules", tone: "deny", steps };
    }
    return { allowed: true, discordAllowed: true, summary: `Administrator via ${roleName(lead(adminRoles))}`, tone: "special", steps };
  }
  let perms = 0n;
  for (const r of baseRoles) perms |= toBig(r.permissions);
  const granting = baseRoles.filter((r) => toBig(r.permissions) & flag);
  let has = (perms & flag) !== 0n;
  let decided = has ? { summary: `Server role ${roleName(lead(granting))}`, tone: "role" } : { summary: "No role grants it", tone: "none" };
  steps.push(has ? { label: "Server roles", effect: "allow", detail: `Granted by ${names(granting)}.` } : { label: "Server roles", effect: "deny", detail: "None of their roles grant it." });
  const overwrites = channel?.permissionOverwrites ?? {};
  const apply = (allow, deny) => {
    perms = perms & ~deny | allow;
  };
  const everyoneOw = overwrites[guildId];
  if (everyoneOw) {
    const allow = toBig(everyoneOw.allow), deny = toBig(everyoneOw.deny);
    apply(allow, deny);
    if (allow & flag) {
      steps.push({ label: "@everyone override", effect: "allow", detail: "This channel allows it for @everyone." });
      decided = { summary: "Allowed for @everyone here", tone: "allow" };
    } else if (deny & flag) {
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
  } else if (deniedBy.length) {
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
      } else if (deny & flag) {
        steps.push({ label: "Member override", effect: "deny", detail: "This channel denies it for them personally." });
        decided = { summary: "Denied for them personally", tone: "deny" };
      }
    }
  }
  has = (perms & flag) !== 0n;
  const voice = channel?.type === CHANNEL_TYPES.VOICE || channel?.type === CHANNEL_TYPES.STAGE;
  const postsChannel = channel?.type === CHANNEL_TYPES.FORUM || channel?.type === CHANNEL_TYPES.MEDIA;
  const blockers = [];
  if (flag !== FLAGS.VIEW_CHANNEL && !(perms & FLAGS.VIEW_CHANNEL)) {
    blockers.push({ summary: "Can't view the channel", detail: "Without View Channel, nothing else applies here." });
  }
  if (voice && flag & CONNECT_DEPENDENT && !(perms & FLAGS.CONNECT)) {
    blockers.push({ summary: "Can't connect", detail: "In voice channels this is ignored without Connect." });
  }
  const canWrite = postsChannel ? perms & (FLAGS.SEND_MESSAGES | FLAGS.SEND_MESSAGES_IN_THREADS) : perms & FLAGS.SEND_MESSAGES;
  if (flag & SEND_DEPENDENT && !canWrite) {
    blockers.push({
      summary: "Can't send messages",
      detail: postsChannel ? "This depends on being able to write here: Send Messages (new posts) or Send Messages in Threads (replies)." : "This depends on Send Messages, which they don't have here."
    });
  }
  if (timedOut && !(flag & TIMEOUT_KEEPS)) {
    blockers.push({ mask: true, summary: "Timed out", detail: "A timed-out member can only view channels and read message history." });
  }
  if (quarantined && !(flag & QUARANTINE_KEEPS)) {
    blockers.push({ mask: true, summary: "AutoMod quarantine", detail: "AutoMod has quarantined their profile, so they can only view channels, read history and change their nickname." });
  }
  if (pending && !(flag & toBig(pendingKeeps2))) {
    blockers.push({ mask: true, summary: "Hasn't accepted the rules", detail: "They haven't finished the server's rules screening yet, so they can only look around." });
  }
  const discordAllowed = has && !blockers.some((b) => b.mask);
  if (has && blockers.length) {
    has = false;
    decided = { summary: blockers[0].summary, tone: "deny" };
    for (const b of blockers) steps.push({ label: b.summary, effect: "deny", detail: b.detail });
  } else if (!has && blockers.length) {
    for (const b of blockers) steps.push({ label: `${b.summary} (also)`, effect: "deny", detail: b.detail });
  }
  steps.push({ label: has ? "Result: allowed" : "Result: denied", effect: has ? "allow" : "deny" });
  return { allowed: has, discordAllowed, summary: decided.summary, tone: decided.tone, steps };
}

// Plugins/WhoCanAccess/src/model.js
function roleColor(role) {
  if (!role) return null;
  const primary = role.colorStrings?.primaryColor ?? role.colorString;
  if (primary) return primary;
  const value = role.colors?.primary_color ?? role.colors?.primaryColor ?? role.color;
  return typeof value === "number" && value > 0 ? `#${value.toString(16).padStart(6, "0")}` : null;
}
var byPosition = (a, b) => (b.position ?? 0) - (a.position ?? 0) || compareIds(a.id, b.id);
function buildModel({ guildId, ownerId, channel, flag, roles, members, getUser: getUser2, nameOf, pendingKeeps: pendingKeeps2 = PENDING_KEEPS, includeBots = true, now = Date.now() }) {
  const allowed = [], denied = [];
  const roleMemberCounts = /* @__PURE__ */ new Map();
  const overwrites = channel?.permissionOverwrites ?? {};
  const cache = /* @__PURE__ */ new Map();
  let hiddenBots = 0;
  for (const member of members) {
    const roleIds = (member.roles ?? []).filter((id) => roles.has(id));
    for (const id of roleIds) roleMemberCounts.set(id, (roleMemberCounts.get(id) ?? 0) + 1);
    const user = getUser2(member.userId);
    if (!includeBots && user?.bot) {
      hiddenBots++;
      continue;
    }
    const memberRoles = roleIds.map((id) => roles.get(id)).sort(byPosition);
    const topRole = memberRoles[0] ?? null;
    const color = member.colorStrings?.primaryColor ?? member.colorString ?? roleColor(memberRoles.find((r) => roleColor(r)));
    const name = nameOf(member, user);
    const timedOut = isTimedOut(member, now), quarantined = isQuarantined(member), pending = !!member.isPending;
    const personal = member.userId === ownerId || overwrites[member.userId] ? member.userId : "";
    const key = `${personal}|${timedOut ? 1 : 0}${quarantined ? 1 : 0}${pending ? 1 : 0}|${[...roleIds].sort().join(",")}`;
    let result = cache.get(key);
    if (!result) {
      result = explain({ guildId, ownerId, roles, channel, flag, userId: member.userId, roleIds, timedOut, quarantined, pending, pendingKeeps: pendingKeeps2 });
      cache.set(key, result);
    }
    const row = {
      userId: member.userId,
      member,
      user,
      name,
      handle: user?.username ?? "",
      bot: !!user?.bot,
      topPosition: topRole?.position ?? 0,
      topRole,
      color,
      result,
      search: `${name}
${user?.username ?? ""}
${user?.globalName ?? ""}
${member.userId}`.toLowerCase()
    };
    (result.allowed ? allowed : denied).push(row);
  }
  const byRank = (a, b) => b.topPosition - a.topPosition || a.name.localeCompare(b.name);
  allowed.sort(byRank);
  denied.sort(byRank);
  const roleRows = [...roles.values()].sort(byPosition).map((role) => {
    const isEveryone = role.id === guildId;
    const result = explain({ guildId, ownerId, roles, channel, userId: null, roleIds: isEveryone ? [] : [role.id], flag });
    return {
      role,
      name: isEveryone ? "@everyone" : role.name,
      isEveryone,
      color: roleColor(role),
      loadedMembers: isEveryone ? null : roleMemberCounts.get(role.id) ?? 0,
      result,
      search: `${role.name}
${role.id}`.toLowerCase()
    };
  });
  return { allowed, denied, roles: roleRows, hiddenBots };
}
function matches(row, query) {
  if (!query) return true;
  return row.search.includes(query.trim().toLowerCase());
}

// Plugins/WhoCanAccess/src/discord.js
var lib = null;
function useLibrary(api) {
  lib = api;
}
var stores = () => ({
  GuildMemberStore: lib?.Discord.store("GuildMemberStore") ?? null,
  GuildRoleStore: lib?.Discord.store("GuildRoleStore") ?? null,
  GuildStore: lib?.Discord.store("GuildStore") ?? null,
  ChannelStore: lib?.Discord.store("ChannelStore") ?? null,
  PermissionStore: lib?.Discord.store("PermissionStore") ?? null
});
var getRoles = (guildId) => lib?.Discord.getRoles(guildId) ?? /* @__PURE__ */ new Map();
var getMembers = (guildId) => lib?.Discord.getMembers(guildId) ?? [];
var getMemberCount = (guildId) => lib?.Discord.memberCount(guildId) ?? null;
var getGuild = (guildId) => lib?.Discord.getGuild(guildId) ?? null;
var getChannel = (channelId) => lib?.Discord.getChannel(channelId) ?? null;
var getUser = (userId) => lib?.Discord.getUser(userId) ?? null;
var currentUser = () => lib?.Discord.currentUser() ?? null;
var displayName = (member, user) => lib?.Users.displayName(member, user) ?? member?.nick ?? user?.username ?? member?.userId ?? "Unknown";
var avatarUrl = (user, guildId) => lib?.Users.avatarUrl(user, guildId) ?? null;
var selfCan = (flag, channel) => lib?.Permissions.selfCan(flag, channel) ?? null;
function pendingKeeps(channel) {
  try {
    const list = channel?.computeLurkerPermissionsAllowList?.();
    return list === null || list === void 0 ? PENDING_KEEPS : toBig(list);
  } catch {
    return PENDING_KEEPS;
  }
}
function isViewingAsRole(guildId) {
  try {
    return !!lib?.Discord.store("ImpersonateStore")?.isViewingRoles?.(guildId);
  } catch {
    return false;
  }
}
function isGuest(guildId) {
  try {
    return !!lib?.Discord.store("GuildMemberStore")?.isCurrentUserGuest?.(guildId);
  } catch {
    return false;
  }
}
var ids = /* @__PURE__ */ new WeakMap();
var nextId = 1;
var idOf = (obj) => {
  if (!obj || typeof obj !== "object") return String(obj);
  if (!ids.has(obj)) ids.set(obj, nextId++);
  return ids.get(obj);
};
function fingerprint(guildId, channelId) {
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

// Plugins/WhoCanAccess/src/AccessWindow.jsx
var { useState, useMemo, useRef, useEffect } = BdApi.React;
var PAGE = 100;
var TABS = [
  { id: "allowed", label: "Can" },
  { id: "denied", label: "Can't" },
  { id: "roles", label: "Roles" }
];
var STORE_NAMES = ["GuildMemberStore", "GuildRoleStore", "ChannelStore", "GuildStore", "PermissionStore"];
function useGuildData(lib2, guildId, channelId, stopped) {
  const all = stores();
  const watched = STORE_NAMES.map((name) => stopped ? null : all[name]);
  return lib2.Hooks.useStores(watched, () => stopped ? "stopped" : fingerprint(guildId, channelId), [guildId, channelId, stopped], { throttle: 1e3 });
}
function defaultPermissionFor(type) {
  return type === CHANNEL_TYPES.VOICE || type === CHANNEL_TYPES.STAGE ? "CONNECT" : "VIEW_CHANNEL";
}
function channelLabel(channel) {
  if (!channel) return "this channel";
  const hash = [CHANNEL_TYPES.TEXT, CHANNEL_TYPES.ANNOUNCEMENT, CHANNEL_TYPES.FORUM, CHANNEL_TYPES.MEDIA].includes(channel.type);
  return hash ? `#${channel.name}` : channel.name;
}
var TYPE_NAMES = {
  [CHANNEL_TYPES.TEXT]: "Text channel",
  [CHANNEL_TYPES.VOICE]: "Voice channel",
  [CHANNEL_TYPES.CATEGORY]: "Category",
  [CHANNEL_TYPES.ANNOUNCEMENT]: "Announcement channel",
  [CHANNEL_TYPES.STAGE]: "Stage channel",
  [CHANNEL_TYPES.FORUM]: "Forum channel",
  [CHANNEL_TYPES.MEDIA]: "Media channel"
};
function windowTitle(channel) {
  return channel?.type === CHANNEL_TYPES.CATEGORY ? `Who can access the ${channel.name} category` : `Who can access ${channelLabel(channel)}`;
}
function Steps({ steps }) {
  return /* @__PURE__ */ BdApi.React.createElement("ul", { className: "wca-steps" }, steps.map((s, i) => /* @__PURE__ */ BdApi.React.createElement("li", { key: i, className: `wca-step wca-step-${s.effect}` }, /* @__PURE__ */ BdApi.React.createElement("span", { className: "wca-step-mark", "aria-hidden": "true" }, s.effect === "allow" ? "✓" : s.effect === "deny" ? "✕" : "•"), /* @__PURE__ */ BdApi.React.createElement("span", null, /* @__PURE__ */ BdApi.React.createElement("span", { className: "wca-step-label" }, s.label), s.detail ? /* @__PURE__ */ BdApi.React.createElement("span", { className: "wca-step-detail" }, " ", s.detail) : null))));
}
function MemberRow({ row, open, onToggle, guildId, channelId, lib: lib2, modal }) {
  const avatar = avatarUrl(row.user, guildId);
  const onContextMenu = lib2.ContextMenu.handler(() => lib2.Users.menuItems(
    row.user ?? { id: row.userId, username: row.handle || row.name },
    { guildId, channelId, beforeDM: () => modal?.close() }
  ));
  return /* @__PURE__ */ BdApi.React.createElement(BdApi.React.Fragment, null, /* @__PURE__ */ BdApi.React.createElement("button", { type: "button", className: `wca-row${open ? " wca-open" : ""}`, onClick: onToggle, onContextMenu, "aria-expanded": open }, avatar ? /* @__PURE__ */ BdApi.React.createElement("img", { className: "wca-avatar", src: avatar, alt: "" }) : /* @__PURE__ */ BdApi.React.createElement("span", { className: "wca-avatar wca-dot" }), /* @__PURE__ */ BdApi.React.createElement("span", { className: "wca-names" }, /* @__PURE__ */ BdApi.React.createElement("span", { className: "wca-name-row" }, /* @__PURE__ */ BdApi.React.createElement("span", { className: "wca-name", style: row.color ? { color: row.color } : void 0 }, row.name), row.bot ? /* @__PURE__ */ BdApi.React.createElement("span", { className: "wca-tag" }, "App") : null), row.handle && row.handle !== row.name ? /* @__PURE__ */ BdApi.React.createElement("span", { className: "wca-handle" }, row.handle) : null), /* @__PURE__ */ BdApi.React.createElement("span", { className: `wca-reason wca-tone-${row.result.tone}`, title: row.result.summary }, row.result.summary)), open ? /* @__PURE__ */ BdApi.React.createElement(Steps, { steps: row.result.steps }) : null);
}
function RoleRow({ row, open, onToggle }) {
  const count = row.loadedMembers === null ? "Everyone in the server" : `${row.loadedMembers.toLocaleString()} loaded member${row.loadedMembers === 1 ? "" : "s"}`;
  return /* @__PURE__ */ BdApi.React.createElement(BdApi.React.Fragment, null, /* @__PURE__ */ BdApi.React.createElement("button", { type: "button", className: `wca-row${open ? " wca-open" : ""}`, onClick: onToggle, "aria-expanded": open }, /* @__PURE__ */ BdApi.React.createElement("span", { className: "wca-dot", style: row.color ? { background: row.color } : void 0 }), /* @__PURE__ */ BdApi.React.createElement("span", { className: "wca-names" }, /* @__PURE__ */ BdApi.React.createElement("span", { className: "wca-name", style: row.color ? { color: row.color } : void 0 }, row.name), /* @__PURE__ */ BdApi.React.createElement("span", { className: "wca-handle" }, count)), /* @__PURE__ */ BdApi.React.createElement("span", { className: `wca-reason wca-tone-${row.result.allowed ? "allow" : "deny"}`, title: row.result.summary }, /* @__PURE__ */ BdApi.React.createElement("span", { "aria-hidden": "true" }, row.result.allowed ? "✓ " : "✕ "), /* @__PURE__ */ BdApi.React.createElement("span", { className: "wca-sr" }, row.result.allowed ? "Allowed: " : "Denied: "), row.result.summary)), open ? /* @__PURE__ */ BdApi.React.createElement(Steps, { steps: row.result.steps }) : null);
}
function AccessWindow({ channelId, guildId, settings, lib: lib2, modal }) {
  const stopped = lib2.Hooks.useModalStopped(modal);
  const fp = useGuildData(lib2, guildId, channelId, stopped);
  const channel = getChannel(channelId);
  const permissions = useMemo(() => permissionsForChannelType(channel?.type), [channel?.type]);
  const [permKey, setPermKey] = useState(() => defaultPermissionFor(channel?.type));
  const [tab, setTab] = useState("allowed");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState(null);
  const [limit, setLimit] = useState(PAGE);
  const tabRefs = useRef({});
  const [clock, setClock] = useState(0);
  const flag = PERMISSION_BY_KEY[permKey]?.flag ?? FLAGS.VIEW_CHANNEL;
  const canSee = channel ? selfCan(FLAGS.VIEW_CHANNEL, channel) !== false : false;
  const hidden = isObfuscated(channel);
  const data = useMemo(() => {
    if (stopped || !channel || !canSee || hidden) return null;
    const guild = getGuild(guildId);
    const members = getMembers(guildId);
    const model2 = buildModel({
      guildId,
      ownerId: guild?.ownerId,
      channel,
      flag,
      roles: getRoles(guildId),
      members,
      getUser,
      nameOf: displayName,
      pendingKeeps: pendingKeeps(channel),
      includeBots: settings.includeBots
    });
    const me = currentUser();
    const mine = me ? [...model2.allowed, ...model2.denied].find((r) => r.userId === me.id) : null;
    const selfOnlyRules = guild?.mfaLevel === 1 && !me?.mfaEnabled || mine?.member?.isPending || isGuest(guildId) || isViewingAsRole(guildId);
    const discordSays = mine && !selfOnlyRules ? selfCan(flag, channel) : null;
    const mismatch2 = !!mine && discordSays !== null && discordSays !== mine.result.discordAllowed;
    const now = Date.now();
    const nextExpiry = members.reduce((soonest, m) => {
      const end = m.communicationDisabledUntil ? Date.parse(m.communicationDisabledUntil) : NaN;
      return end > now && end < soonest ? end : soonest;
    }, Infinity);
    return { model: model2, loaded: members.length, total: getMemberCount(guildId), mismatch: mismatch2, nextExpiry };
  }, [fp, clock, stopped, channel, canSee, hidden, flag, guildId, settings.includeBots]);
  useEffect(() => {
    const at = data?.nextExpiry;
    if (!Number.isFinite(at)) return void 0;
    const id = setTimeout(() => setClock((c) => c + 1), Math.min(Math.max(at - Date.now() + 100, 0), 2 ** 31 - 1));
    return () => clearTimeout(id);
  }, [data?.nextExpiry]);
  const resetList = () => {
    setLimit(PAGE);
    setOpenId(null);
  };
  const chooseTab = (id) => {
    setTab(id);
    resetList();
  };
  if (stopped) return /* @__PURE__ */ BdApi.React.createElement("div", { style: { color: "var(--text-normal, var(--text-default, #dbdee1))", padding: "16px 0" } }, "WhoCanAccess or WacnsLib was turned off, so this window no longer updates. Close it, and open it again once both are on.");
  if (!channel) return /* @__PURE__ */ BdApi.React.createElement("div", { className: "wca-root" }, /* @__PURE__ */ BdApi.React.createElement("div", { className: "wca-empty" }, "This channel no longer exists."));
  if (!canSee) return /* @__PURE__ */ BdApi.React.createElement("div", { className: "wca-root" }, /* @__PURE__ */ BdApi.React.createElement("div", { className: "wca-empty" }, "You can't see this channel anymore."));
  if (hidden) return /* @__PURE__ */ BdApi.React.createElement("div", { className: "wca-root" }, /* @__PURE__ */ BdApi.React.createElement("div", { className: "wca-empty" }, "Discord hides this channel's real permissions from you, so they can't be checked."));
  const { model, loaded, total, mismatch } = data;
  const rows = tab === "roles" ? model.roles : tab === "allowed" ? model.allowed : model.denied;
  const shown = rows.filter((r) => matches(r, query));
  const parent = channel.parent_id ? getChannel(channel.parent_id) : null;
  const permName = PERMISSION_BY_KEY[permKey]?.name ?? "View Channel";
  const counts = { allowed: model.allowed.length, denied: model.denied.length, roles: model.roles.length };
  const groups = [];
  for (const p of permissions) {
    let g = groups.find((x) => x.name === p.group);
    if (!g) groups.push(g = { name: p.group, items: [] });
    g.items.push(p);
  }
  const bots = model.hiddenBots ? ` ${model.hiddenBots.toLocaleString()} app${model.hiddenBots === 1 ? " is" : "s are"} hidden (see settings).` : "";
  const everyoneLoaded = total !== null && loaded >= total;
  const membersNote = everyoneLoaded ? `All ${loaded.toLocaleString()} members are loaded, so this list is complete.${bots}` : `Showing the ${loaded.toLocaleString()} members Discord has loaded${total ? ` out of ${total.toLocaleString()}` : ""}. Discord mostly loads members who are online or recently active, and this plugin doesn't make it load more. The Roles tab is always complete.${bots}`;
  const categoryNote = channel.type === CHANNEL_TYPES.CATEGORY && permKey === "VIEW_CHANNEL" ? " A category also shows up for anyone who can see one of its channels; this checks the category's own permissions." : "";
  const onTabKey = (e) => {
    const index = TABS.findIndex((t) => t.id === tab);
    const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: TABS.length - 1 }[e.key];
    if (next === void 0) return;
    e.preventDefault();
    const id = TABS[(next + TABS.length) % TABS.length].id;
    chooseTab(id);
    tabRefs.current[id]?.focus();
  };
  return /* @__PURE__ */ BdApi.React.createElement("div", { className: "wca-root" }, /* @__PURE__ */ BdApi.React.createElement("div", { className: "wca-sub" }, TYPE_NAMES[channel.type] ?? "Channel", parent ? ` in ${parent.name}` : ""), /* @__PURE__ */ BdApi.React.createElement("div", { className: "wca-controls" }, /* @__PURE__ */ BdApi.React.createElement("select", { className: "wca-select", value: permKey, onChange: (e) => {
    setPermKey(e.target.value);
    resetList();
  }, "aria-label": "Permission to check" }, groups.map((g) => /* @__PURE__ */ BdApi.React.createElement("optgroup", { key: g.name, label: g.name }, g.items.map((p) => /* @__PURE__ */ BdApi.React.createElement("option", { key: p.key, value: p.key }, p.name))))), /* @__PURE__ */ BdApi.React.createElement(
    "input",
    {
      className: "wca-search",
      type: "search",
      placeholder: tab === "roles" ? "Search roles" : "Search members",
      value: query,
      onChange: (e) => {
        setQuery(e.target.value);
        resetList();
      },
      "aria-label": tab === "roles" ? "Search roles" : "Search members"
    }
  )), /* @__PURE__ */ BdApi.React.createElement("div", { className: "wca-tabs", role: "tablist", "aria-label": "Results" }, TABS.map((t) => /* @__PURE__ */ BdApi.React.createElement(
    "button",
    {
      key: t.id,
      ref: (el) => {
        tabRefs.current[t.id] = el;
      },
      id: `wca-tab-${t.id}`,
      type: "button",
      role: "tab",
      "aria-selected": tab === t.id,
      "aria-controls": "wca-panel",
      tabIndex: tab === t.id ? 0 : -1,
      className: `wca-tab${tab === t.id ? " wca-active" : ""}`,
      onClick: () => chooseTab(t.id),
      onKeyDown: onTabKey
    },
    t.label,
    /* @__PURE__ */ BdApi.React.createElement("span", { className: "wca-count" }, counts[t.id].toLocaleString())
  ))), mismatch ? /* @__PURE__ */ BdApi.React.createElement("div", { className: "wca-note wca-warn", role: "status" }, `Discord's own answer for you differs from this plugin's for "`, permName, '". Discord may have changed how permissions work, so treat these results with care.') : null, /* @__PURE__ */ BdApi.React.createElement("div", { className: "wca-note" }, tab === "roles" ? `Each role is checked on its own, as if a member had only that role (plus @everyone). Members with several roles can end up with a different result; see the Can and Can't tabs.${categoryNote}` : `${membersNote}${categoryNote}`), /* @__PURE__ */ BdApi.React.createElement("div", { className: "wca-list", id: "wca-panel", role: "tabpanel", "aria-labelledby": `wca-tab-${tab}` }, shown.length === 0 ? /* @__PURE__ */ BdApi.React.createElement("div", { className: "wca-empty" }, query ? "Nothing matches your search." : tab === "allowed" ? `No loaded member has "${permName}" here.` : tab === "denied" ? `Every loaded member has "${permName}" here.` : "No roles.") : null, shown.slice(0, limit).map((row) => {
    const id = tab === "roles" ? row.role.id : row.userId;
    const toggle = () => setOpenId(openId === id ? null : id);
    return tab === "roles" ? /* @__PURE__ */ BdApi.React.createElement(RoleRow, { key: id, row, open: openId === id, onToggle: toggle }) : /* @__PURE__ */ BdApi.React.createElement(MemberRow, { key: id, row, open: openId === id, onToggle: toggle, guildId, channelId, lib: lib2, modal });
  }), shown.length > limit ? /* @__PURE__ */ BdApi.React.createElement("button", { type: "button", className: "wca-more", onClick: () => setLimit(limit + PAGE) }, "Show ", Math.min(PAGE, shown.length - limit), " more (", (shown.length - limit).toLocaleString(), " left)") : null));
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
  onLibraryReady(lib2) {
    if (this.state === "waiting" || this.state === "blocked") this.tryAcquire(lib2);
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
    const lib2 = BdApi.Plugins.get(LIB);
    if (!lib2) return { ok: false, reason: "missing" };
    if (!BdApi.Plugins.isEnabled(LIB)) return { ok: false, reason: "disabled" };
    return { ok: false, reason: "not-started" };
  }
  tryAcquire(lib2 = BdApi.Plugins.get(LIB)?.instance) {
    if (typeof lib2?.request !== "function") return false;
    let result;
    try {
      result = lib2.request(this.plugin.meta, this.range, { onLost: () => this.lost() });
    } catch (e) {
      result = { ok: false, reason: "request-failed", have: String(lib2.version), need: this.range };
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

// Plugins/WhoCanAccess/src/index.jsx
var DEFAULT_SETTINGS = {
  includeBots: true
};
var SETTINGS_SCHEMA = [
  {
    type: "switch",
    id: "includeBots",
    name: "Include apps and bots",
    note: "List bots alongside people."
  }
];
var WhoCanAccess = class {
  constructor(meta) {
    this.meta = meta;
    this.gate = new LibGate(this, "^1.0.0");
    this.lib = null;
  }
  start() {
    this.gate.start();
  }
  stop() {
    this.gate.stop();
  }
  /** WacnsLib calls this when it starts after this plugin did. */
  onLibraryReady(lib2) {
    this.gate.onLibraryReady(lib2);
  }
  onReady(lib2) {
    this.lib = lib2;
    useLibrary(lib2);
    this.settings = lib2.Settings.load(DEFAULT_SETTINGS);
    lib2.bd.DOM.addStyle(styles_default);
    lib2.ContextMenu.patchChannel((channel) => this.menuItems(channel), { position: "beforeLast", group: true });
    lib2.Changelog.showIfUpdated(changelog_default);
  }
  onTeardown() {
    useLibrary(null);
    this.lib = null;
  }
  getSettingsPanel() {
    if (!this.lib) return this.gate.panel();
    return this.lib.Settings.panel(this.settings, SETTINGS_SCHEMA, { changelog: changelog_default });
  }
  menuItems(channel) {
    if (!channel?.guild_id || !SUPPORTED_TYPES.has(channel.type)) return null;
    if (selfCan(FLAGS.VIEW_CHANNEL, channel) === false) return null;
    return [{ id: "wca-who-can-access", label: "Who can access", action: () => this.open(channel) }];
  }
  open(channel) {
    this.lib?.Modals.open(windowTitle(channel), AccessWindow, {
      channelId: channel.id,
      guildId: channel.guild_id,
      settings: this.settings,
      lib: this.lib
    }, { size: "large" });
  }
};
module.exports = module.exports.default;
