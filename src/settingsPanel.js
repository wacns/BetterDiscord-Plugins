import { DEFAULT_SETTINGS, MODIFIER_LABELS } from "./constants.js";

/** Builds the plugin's settings panel with BetterDiscord's own controls. */
export default function buildSettingsPanel(plugin) {
    const s = plugin.settings;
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
            },
            {
                type: "button",
                id: "whatsNew",
                name: "What's new",
                note: `See what changed in version ${plugin.meta.version}.`,
                children: "Show changelog",
                onClick: () => plugin.showChangelog()
            }
        ],
        onChange: (category, id, value) => {
            if (!(id in DEFAULT_SETTINGS)) return;
            if (typeof DEFAULT_SETTINGS[id] === "number") value = Number(value);
            plugin.settings[id] = value;
            plugin.saveSettings();
            if (id === "accentColor") plugin.applyAccent();
            if (id === "showBar" || id === "selectKey" || id === "dragMovesGroup" || id === "escClears") plugin.updateBar();
        }
    });
}
