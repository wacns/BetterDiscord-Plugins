import CSS from "./styles.css";
import CHANGELOG from "./changelog.js";
import AccessWindow, { windowTitle } from "./AccessWindow.jsx";
import { FLAGS, SUPPORTED_TYPES } from "./permissions.js";
import { LibGate } from "wacnslib/gate";
import * as D from "./discord.js";

const DEFAULT_SETTINGS = {
    includeBots: true
};

const SETTINGS_SCHEMA = [
    {
        type: "switch",
        id: "includeBots",
        name: "Include apps and bots",
        note: "List bots alongside people."
    }
];

/**
 * Runs on WacnsLib (the shared library plugin). LibGate connects to it, waits for it, and explains in a notice when
 * it's missing or too old. Everything set up in onReady through the library is undone by the library on stop.
 */
export default class WhoCanAccess {
    constructor(meta) {
        this.meta = meta;
        this.gate = new LibGate(this, __WACNSLIB_RANGE__);
        this.lib = null;
    }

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

    onReady(lib) {
        this.lib = lib;
        D.useLibrary(lib);
        this.settings = lib.Settings.load(DEFAULT_SETTINGS);
        lib.bd.DOM.addStyle(CSS);
        // Its own group just above Discord's last group (usually "Copy Channel ID").
        lib.ContextMenu.patchChannel(channel => this.menuItems(channel), { position: "beforeLast", group: true });
        lib.Changelog.showIfUpdated(CHANGELOG);
    }

    onTeardown() {
        D.useLibrary(null);
        this.lib = null;
    }

    getSettingsPanel() {
        if (!this.lib) return this.gate.panel();
        return this.lib.Settings.panel(this.settings, SETTINGS_SCHEMA, { changelog: CHANGELOG });
    }

    menuItems(channel) {
        if (!channel?.guild_id || !SUPPORTED_TYPES.has(channel.type)) return null;
        // Never offer this for channels you can't see yourself (for example ones shown by other plugins).
        if (D.selfCan(FLAGS.VIEW_CHANNEL, channel) === false) return null;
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
}
