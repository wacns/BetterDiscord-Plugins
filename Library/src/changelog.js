import { compareVersions } from "./version.js";

/**
 * Picks the changelog sections to show: every version after `since` up to `current` (newest first),
 * or just `current` without `since`. Section titles get a "(vX)" suffix when several versions are shown.
 * Pure, so it's testable.
 *
 * @param {Record<string, {title: string, type?: string, items: string[]}[]>} changelog
 */
export function pickChanges(changelog, current, since = null) {
    const versions = Object.keys(changelog ?? {})
        .filter(v => compareVersions(v, current) <= 0)
        .filter(v => (since ? compareVersions(v, since) > 0 : compareVersions(v, current) === 0))
        .sort((a, b) => compareVersions(b, a));
    return versions.flatMap(v => changelog[v].map(section => ({
        ...section,
        title: versions.length > 1 ? `${section.title} (v${v})` : section.title
    })));
}

export function createChangelog(ctx) {
    const api = {
        /** Shows what changed since `since` (exclusive); without it, just this version. Returns false if empty. */
        show(changelog, since = null) {
            const changes = pickChanges(changelog, ctx.meta.version, since);
            if (changes.length === 0) return false;
            BdApi.UI.showChangelogModal({ title: ctx.name, subtitle: `Version ${ctx.meta.version}`, changes });
            return true;
        },

        /** After an update (not on first install), shows everything new since the last version seen. */
        showIfUpdated(changelog) {
            const last = ctx.bd.Data.load("version");
            ctx.bd.Data.save("version", ctx.meta.version);
            if (!last || compareVersions(last, ctx.meta.version) >= 0) return false;
            return api.show(changelog, last);
        }
    };
    return api;
}
