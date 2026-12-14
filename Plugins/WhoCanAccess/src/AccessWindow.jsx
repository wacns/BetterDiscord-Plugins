import { CHANNEL_TYPES, FLAGS, PERMISSION_BY_KEY, isObfuscated, permissionsForChannelType } from "./permissions.js";
import { buildModel, matches } from "./model.js";
import * as D from "./discord.js";

const { useState, useMemo, useRef, useEffect } = BdApi.React;

const PAGE = 100;
const TABS = [
    { id: "allowed", label: "Can" },
    { id: "denied", label: "Can't" },
    { id: "roles", label: "Roles" }
];

const STORE_NAMES = ["GuildMemberStore", "GuildRoleStore", "ChannelStore", "GuildStore", "PermissionStore"];

/**
 * Returns a fingerprint of this guild and channel's data that changes only when something relevant changed.
 * Store changes are checked at most once a second, and the window rebuilds only when the fingerprint moved:
 * on a big server Discord's stores change constantly, mostly for other servers. Once stopped, nothing is watched.
 */
function useGuildData(lib, guildId, channelId, stopped) {
    const all = D.stores();
    const watched = STORE_NAMES.map(name => (stopped ? null : all[name]));
    return lib.Hooks.useStores(watched, () => (stopped ? "stopped" : D.fingerprint(guildId, channelId)), [guildId, channelId, stopped], { throttle: 1000 });
}

export function defaultPermissionFor(type) {
    return type === CHANNEL_TYPES.VOICE || type === CHANNEL_TYPES.STAGE ? "CONNECT" : "VIEW_CHANNEL";
}

function channelLabel(channel) {
    if (!channel) return "this channel";
    const hash = [CHANNEL_TYPES.TEXT, CHANNEL_TYPES.ANNOUNCEMENT, CHANNEL_TYPES.FORUM, CHANNEL_TYPES.MEDIA].includes(channel.type);
    return hash ? `#${channel.name}` : channel.name;
}

const TYPE_NAMES = {
    [CHANNEL_TYPES.TEXT]: "Text channel",
    [CHANNEL_TYPES.VOICE]: "Voice channel",
    [CHANNEL_TYPES.CATEGORY]: "Category",
    [CHANNEL_TYPES.ANNOUNCEMENT]: "Announcement channel",
    [CHANNEL_TYPES.STAGE]: "Stage channel",
    [CHANNEL_TYPES.FORUM]: "Forum channel",
    [CHANNEL_TYPES.MEDIA]: "Media channel"
};

export function windowTitle(channel) {
    return channel?.type === CHANNEL_TYPES.CATEGORY ? `Who can access the ${channel.name} category` : `Who can access ${channelLabel(channel)}`;
}

function Steps({ steps }) {
    return (
        <ul className="wca-steps">
            {steps.map((s, i) => (
                <li key={i} className={`wca-step wca-step-${s.effect}`}>
                    <span className="wca-step-mark" aria-hidden="true">{s.effect === "allow" ? "✓" : s.effect === "deny" ? "✕" : "•"}</span>
                    <span>
                        <span className="wca-step-label">{s.label}</span>
                        {s.detail ? <span className="wca-step-detail"> {s.detail}</span> : null}
                    </span>
                </li>
            ))}
        </ul>
    );
}

function MemberRow({ row, open, onToggle, guildId, channelId, lib, modal }) {
    const avatar = D.avatarUrl(row.user, guildId);
    // Open profile / Message / Copy username / Copy ID. A DM opens in the main window, so this one closes first.
    const onContextMenu = lib.ContextMenu.handler(() => lib.Users.menuItems(
        row.user ?? { id: row.userId, username: row.handle || row.name },
        { guildId, channelId, beforeDM: () => modal?.close() }
    ));
    return (
        <>
            <button type="button" className={`wca-row${open ? " wca-open" : ""}`} onClick={onToggle} onContextMenu={onContextMenu} aria-expanded={open}>
                {avatar ? <img className="wca-avatar" src={avatar} alt="" /> : <span className="wca-avatar wca-dot" />}
                <span className="wca-names">
                    <span className="wca-name-row">
                        <span className="wca-name" style={row.color ? { color: row.color } : undefined}>{row.name}</span>
                        {row.bot ? <span className="wca-tag">App</span> : null}
                    </span>
                    {row.handle && row.handle !== row.name ? <span className="wca-handle">{row.handle}</span> : null}
                </span>
                <span className={`wca-reason wca-tone-${row.result.tone}`} title={row.result.summary}>{row.result.summary}</span>
            </button>
            {open ? <Steps steps={row.result.steps} /> : null}
        </>
    );
}

function RoleRow({ row, open, onToggle }) {
    const count = row.loadedMembers === null ? "Everyone in the server" : `${row.loadedMembers.toLocaleString()} loaded member${row.loadedMembers === 1 ? "" : "s"}`;
    return (
        <>
            <button type="button" className={`wca-row${open ? " wca-open" : ""}`} onClick={onToggle} aria-expanded={open}>
                <span className="wca-dot" style={row.color ? { background: row.color } : undefined} />
                <span className="wca-names">
                    <span className="wca-name" style={row.color ? { color: row.color } : undefined}>{row.name}</span>
                    <span className="wca-handle">{count}</span>
                </span>
                <span className={`wca-reason wca-tone-${row.result.allowed ? "allow" : "deny"}`} title={row.result.summary}>
                    <span aria-hidden="true">{row.result.allowed ? "✓ " : "✕ "}</span>
                    <span className="wca-sr">{row.result.allowed ? "Allowed: " : "Denied: "}</span>
                    {row.result.summary}
                </span>
            </button>
            {open ? <Steps steps={row.result.steps} /> : null}
        </>
    );
}

/**
 * The window's content. Reads everything live from Discord's stores and rebuilds when this guild's data changes.
 * @param {{ channelId: string, guildId: string, settings: object, lib: object, modal: object }} props
 *   `lib` is the WacnsLib API; `modal` is the window handle from lib.Modals.open.
 */
export default function AccessWindow({ channelId, guildId, settings, lib, modal }) {
    const stopped = lib.Hooks.useModalStopped(modal);
    const fp = useGuildData(lib, guildId, channelId, stopped);

    const channel = D.getChannel(channelId);
    const permissions = useMemo(() => permissionsForChannelType(channel?.type), [channel?.type]);
    const [permKey, setPermKey] = useState(() => defaultPermissionFor(channel?.type));
    const [tab, setTab] = useState("allowed");
    const [query, setQuery] = useState("");
    const [openId, setOpenId] = useState(null);
    const [limit, setLimit] = useState(PAGE);
    const tabRefs = useRef({});
    // Bumped when a timeout ends: Discord changes no record then, so nothing else would refresh the list.
    const [clock, setClock] = useState(0);

    const flag = PERMISSION_BY_KEY[permKey]?.flag ?? FLAGS.VIEW_CHANNEL;
    const canSee = channel ? D.selfCan(FLAGS.VIEW_CHANNEL, channel) !== false : false;
    const hidden = isObfuscated(channel);

    const data = useMemo(() => {
        if (stopped || !channel || !canSee || hidden) return null;
        const guild = D.getGuild(guildId);
        const members = D.getMembers(guildId);
        const model = buildModel({
            guildId,
            ownerId: guild?.ownerId,
            channel,
            flag,
            roles: D.getRoles(guildId),
            members,
            getUser: D.getUser,
            nameOf: D.displayName,
            pendingKeeps: D.pendingKeeps(channel),
            includeBots: settings.includeBots
        });

        // Sanity check against Discord's own answer for the current user. Discord's number leaves out the implicit
        // View / Send / Connect rules, so it's compared with ours before those (discordAllowed). Skipped where
        // Discord applies rules that only exist for you: server-wide 2FA without 2FA on your account, rules
        // screening not finished, being a guest, or "View Server as Role".
        const me = D.currentUser();
        const mine = me ? [...model.allowed, ...model.denied].find(r => r.userId === me.id) : null;
        const selfOnlyRules = (guild?.mfaLevel === 1 && !me?.mfaEnabled) || mine?.member?.isPending
            || D.isGuest(guildId) || D.isViewingAsRole(guildId);
        const discordSays = mine && !selfOnlyRules ? D.selfCan(flag, channel) : null;
        const mismatch = !!mine && discordSays !== null && discordSays !== mine.result.discordAllowed;

        const now = Date.now();
        const nextExpiry = members.reduce((soonest, m) => {
            const end = m.communicationDisabledUntil ? Date.parse(m.communicationDisabledUntil) : NaN;
            return end > now && end < soonest ? end : soonest;
        }, Infinity);

        return { model, loaded: members.length, total: D.getMemberCount(guildId), mismatch, nextExpiry };
    }, [fp, clock, stopped, channel, canSee, hidden, flag, guildId, settings.includeBots]);

    useEffect(() => {
        const at = data?.nextExpiry;
        if (!Number.isFinite(at)) return undefined;
        const id = setTimeout(() => setClock(c => c + 1), Math.min(Math.max(at - Date.now() + 100, 0), 2 ** 31 - 1));
        return () => clearTimeout(id);
    }, [data?.nextExpiry]);

    // Paging and the open row belong to one list: reset them together with whatever changes the list.
    const resetList = () => { setLimit(PAGE); setOpenId(null); };
    const chooseTab = id => { setTab(id); resetList(); };

    // Styled inline: the plugin's stylesheet is already gone at this point.
    if (stopped) return <div style={{ color: "var(--text-normal, var(--text-default, #dbdee1))", padding: "16px 0" }}>WhoCanAccess or WacnsLib was turned off, so this window no longer updates. Close it, and open it again once both are on.</div>;
    if (!channel) return <div className="wca-root"><div className="wca-empty">This channel no longer exists.</div></div>;
    if (!canSee) return <div className="wca-root"><div className="wca-empty">You can't see this channel anymore.</div></div>;
    if (hidden) return <div className="wca-root"><div className="wca-empty">Discord hides this channel's real permissions from you, so they can't be checked.</div></div>;

    const { model, loaded, total, mismatch } = data;
    const rows = tab === "roles" ? model.roles : tab === "allowed" ? model.allowed : model.denied;
    const shown = rows.filter(r => matches(r, query));
    const parent = channel.parent_id ? D.getChannel(channel.parent_id) : null;
    const permName = PERMISSION_BY_KEY[permKey]?.name ?? "View Channel";
    const counts = { allowed: model.allowed.length, denied: model.denied.length, roles: model.roles.length };

    const groups = [];
    for (const p of permissions) {
        let g = groups.find(x => x.name === p.group);
        if (!g) groups.push(g = { name: p.group, items: [] });
        g.items.push(p);
    }

    const bots = model.hiddenBots ? ` ${model.hiddenBots.toLocaleString()} app${model.hiddenBots === 1 ? " is" : "s are"} hidden (see settings).` : "";
    const everyoneLoaded = total !== null && loaded >= total;
    const membersNote = everyoneLoaded
        ? `All ${loaded.toLocaleString()} members are loaded, so this list is complete.${bots}`
        : `Showing the ${loaded.toLocaleString()} members Discord has loaded${total ? ` out of ${total.toLocaleString()}` : ""}. Discord mostly loads members who are online or recently active, and this plugin doesn't make it load more. The Roles tab is always complete.${bots}`;
    const categoryNote = channel.type === CHANNEL_TYPES.CATEGORY && permKey === "VIEW_CHANNEL"
        ? " A category also shows up for anyone who can see one of its channels; this checks the category's own permissions."
        : "";

    // Arrow keys move between tabs, as the ARIA tab pattern expects.
    const onTabKey = e => {
        const index = TABS.findIndex(t => t.id === tab);
        const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: TABS.length - 1 }[e.key];
        if (next === undefined) return;
        e.preventDefault();
        const id = TABS[(next + TABS.length) % TABS.length].id;
        chooseTab(id);
        tabRefs.current[id]?.focus();
    };

    return (
        <div className="wca-root">
            <div className="wca-sub">
                {TYPE_NAMES[channel.type] ?? "Channel"}{parent ? ` in ${parent.name}` : ""}
            </div>

            <div className="wca-controls">
                <select className="wca-select" value={permKey} onChange={e => { setPermKey(e.target.value); resetList(); }} aria-label="Permission to check">
                    {groups.map(g => (
                        <optgroup key={g.name} label={g.name}>
                            {g.items.map(p => <option key={p.key} value={p.key}>{p.name}</option>)}
                        </optgroup>
                    ))}
                </select>
                <input
                    className="wca-search"
                    type="search"
                    placeholder={tab === "roles" ? "Search roles" : "Search members"}
                    value={query}
                    onChange={e => { setQuery(e.target.value); resetList(); }}
                    aria-label={tab === "roles" ? "Search roles" : "Search members"}
                />
            </div>

            <div className="wca-tabs" role="tablist" aria-label="Results">
                {TABS.map(t => (
                    <button
                        key={t.id}
                        ref={el => { tabRefs.current[t.id] = el; }}
                        id={`wca-tab-${t.id}`}
                        type="button"
                        role="tab"
                        aria-selected={tab === t.id}
                        aria-controls="wca-panel"
                        tabIndex={tab === t.id ? 0 : -1}
                        className={`wca-tab${tab === t.id ? " wca-active" : ""}`}
                        onClick={() => chooseTab(t.id)}
                        onKeyDown={onTabKey}
                    >
                        {t.label}<span className="wca-count">{counts[t.id].toLocaleString()}</span>
                    </button>
                ))}
            </div>

            {mismatch ? (
                <div className="wca-note wca-warn" role="status">
                    Discord's own answer for you differs from this plugin's for "{permName}". Discord may have changed how permissions work, so treat these results with care.
                </div>
            ) : null}

            <div className="wca-note">
                {tab === "roles"
                    ? `Each role is checked on its own, as if a member had only that role (plus @everyone). Members with several roles can end up with a different result; see the Can and Can't tabs.${categoryNote}`
                    : `${membersNote}${categoryNote}`}
            </div>

            <div className="wca-list" id="wca-panel" role="tabpanel" aria-labelledby={`wca-tab-${tab}`}>
                {shown.length === 0 ? (
                    <div className="wca-empty">
                        {query ? "Nothing matches your search." : tab === "allowed" ? `No loaded member has "${permName}" here.` : tab === "denied" ? `Every loaded member has "${permName}" here.` : "No roles."}
                    </div>
                ) : null}
                {shown.slice(0, limit).map(row => {
                    const id = tab === "roles" ? row.role.id : row.userId;
                    const toggle = () => setOpenId(openId === id ? null : id);
                    return tab === "roles"
                        ? <RoleRow key={id} row={row} open={openId === id} onToggle={toggle} />
                        : <MemberRow key={id} row={row} open={openId === id} onToggle={toggle} guildId={guildId} channelId={channelId} lib={lib} modal={modal} />;
                })}
                {shown.length > limit ? (
                    <button type="button" className="wca-more" onClick={() => setLimit(limit + PAGE)}>
                        Show {Math.min(PAGE, shown.length - limit)} more ({(shown.length - limit).toLocaleString()} left)
                    </button>
                ) : null}
            </div>
        </div>
    );
}
