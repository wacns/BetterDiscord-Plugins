/**
 * Release notes shown in BetterDiscord's changelog window.
 * Add the new version at the top when you release. Section types: added, improved, fixed, progress.
 */
export default {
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
