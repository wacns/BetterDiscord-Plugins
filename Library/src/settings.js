/**
 * Settings: typed load/save with defaults, and a settings panel built with BdApi's own components.
 * Each plugin keeps its own schema; this only removes the boilerplate around it.
 */

/** Keeps only keys from `defaults`, and only values of the same type as the default. Pure, so it's testable. */
export function mergeSettings(defaults, saved) {
    const out = {};
    const source = saved && typeof saved === "object" ? saved : {};
    for (const key of Object.keys(defaults)) {
        out[key] = typeof source[key] === typeof defaults[key] ? source[key] : defaults[key];
    }
    return out;
}

/** Fills `value` for every setting in a schema (categories included) that doesn't have one. */
export function fillValues(schema, settings) {
    return schema.map(item => {
        if (item.type === "category" && Array.isArray(item.settings)) return { ...item, settings: fillValues(item.settings, settings) };
        if (item.value === undefined && item.id in settings) return { ...item, value: settings[item.id] };
        return item;
    });
}

export function createSettings(ctx) {
    let defaults = null;

    const api = {
        /** Loads the saved settings merged over `defaults`, keeping the types of `defaults`. */
        load(newDefaults) {
            defaults = newDefaults;
            return mergeSettings(newDefaults, ctx.bd.Data.load("settings"));
        },

        save(settings) {
            ctx.bd.Data.save("settings", settings);
        },

        /**
         * Builds the settings panel. Values come from `settings` unless the schema sets them.
         * Every change is type-coerced to match the default, saved, then passed to `onChange[id]` (and to
         * `onChange["*"]` with the id) for side effects. With `changelog`, a "What's new" button is added.
         */
        panel(settings, schema, { onChange = {}, changelog = null } = {}) {
            const items = fillValues(schema, settings);
            if (changelog) {
                items.push({
                    type: "button",
                    id: "wacnslib-whats-new",
                    name: "What's new",
                    note: `See what changed in version ${ctx.meta.version}.`,
                    children: "Show changelog",
                    onClick: () => ctx.Changelog.show(changelog)
                });
            }
            return BdApi.UI.buildSettingsPanel({
                settings: items,
                onChange: (_category, id, value) => {
                    if (!(id in settings)) return;
                    const base = defaults?.[id] ?? settings[id];
                    if (typeof base === "number") {
                        value = Number(value);
                        if (!Number.isFinite(value)) return; // e.g. a number field being cleared
                    }
                    else if (typeof base === "boolean") value = !!value;
                    // BetterDiscord reports changes inside a category twice; handle each once.
                    if (Object.is(settings[id], value)) return;
                    settings[id] = value;
                    api.save(settings);
                    ctx.guard(`settings change "${id}"`, () => {
                        onChange[id]?.(value);
                        onChange["*"]?.(id, value);
                    });
                }
            });
        }
    };
    return api;
}
