/** Plugin-scoped CSS variables, e.g. a user-chosen accent colour. Removed when the plugin stops. */
export function createTheme(ctx) {
    const vars = new Map();
    const styleId = `${ctx.name}-vars`;
    let registered = false;

    const render = () => {
        BdApi.DOM.removeStyle(styleId);
        if (vars.size === 0) return;
        // Values come from the plugin's own settings; strip characters that could break out of the declaration.
        const body = [...vars].map(([k, v]) => `${k}: ${String(v).replace(/[;{}<>]/g, "")};`).join(" ");
        BdApi.DOM.addStyle(styleId, `:root { ${body} }`);
    };

    return {
        /** Sets `--name` to `value` on :root. */
        setVar(name, value) {
            if (!/^--[\w-]+$/.test(name)) throw new Error(`Not a CSS variable name: ${name}`);
            if (ctx.disposer.disposed) return;
            if (!registered) {
                registered = true;
                ctx.disposer.add(() => { vars.clear(); BdApi.DOM.removeStyle(styleId); });
            }
            if (value === null || value === undefined) vars.delete(name);
            else vars.set(name, value);
            render();
        }
    };
}
