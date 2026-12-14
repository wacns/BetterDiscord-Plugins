/**
 * Adds items to Discord's right-click menus. A thin layer over BdApi.ContextMenu: the plugin returns plain item
 * objects (BdApi.ContextMenu.buildItem format), and this handles inserting them, errors and removal on release.
 */

/** Inserts built items into a menu tree. Handles children as an array or a single element. Pure, so it's testable. */
export function insertItems(tree, built, position = "end") {
    if (!tree?.props || built.length === 0) return false;
    let children = tree.props.children;
    if (!Array.isArray(children)) {
        children = children === undefined || children === null ? [] : [children];
        tree.props.children = children;
    }
    // "beforeLast" keeps Discord's last group (usually "Copy ID") at the bottom.
    const at = position === "beforeLast" ? Math.max(children.length - 1, 0) : children.length;
    children.splice(at, 0, ...built);
    return true;
}

export function createContextMenu(ctx) {
    const api = {
        /**
         * Patches a menu by its navId ("channel-context", "user-context", ...). `build(tree, props)` returns the items
         * to add, or null/[] for none.
         * Options: position "end" (default) or "beforeLast"; group: wrap the items in their own group;
         * separator: put a separator before them.
         * @returns a function that removes the patch (also done automatically on release).
         */
        patch(navId, build, { position = "end", group = false, separator = false } = {}) {
            const unpatch = BdApi.ContextMenu.patch(navId, (tree, props) => {
                const items = ctx.guard(`building the "${navId}" menu`, () => build(tree, props));
                if (!Array.isArray(items) || items.length === 0) return;
                let built;
                try {
                    built = group
                        ? [BdApi.ContextMenu.buildItem({ type: "group", items })]
                        : items.map(item => BdApi.ContextMenu.buildItem(item));
                    if (separator && !group) built.unshift(BdApi.ContextMenu.buildItem({ type: "separator" }));
                }
                catch (e) {
                    ctx.bd.Logger.error(`Couldn't build the "${navId}" menu items`, e);
                    return;
                }
                insertItems(tree, built, position);
            });
            return ctx.disposer.add(() => unpatch?.());
        },

        /** Shortcut for the channel menu: `build(channel, props)` only runs when there is a channel. */
        patchChannel(build, opts) {
            return api.patch("channel-context", (tree, props) => (props?.channel ? build(props.channel, props, tree) : null), opts);
        },

        /** An onContextMenu handler that opens a menu with `items()` (plain item objects). */
        handler(items) {
            return e => {
                e.preventDefault();
                e.stopPropagation();
                const list = ctx.guard("building a menu", () => items(e));
                if (!Array.isArray(list) || list.length === 0) return;
                BdApi.ContextMenu.open(e, BdApi.ContextMenu.buildMenu(list));
            };
        }
    };
    return api;
}
