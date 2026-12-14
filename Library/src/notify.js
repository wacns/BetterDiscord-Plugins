/** Toasts that can follow a "show messages" setting, and one call to log and report an error. */
export function createNotify(ctx) {
    let enabled = () => true;
    return {
        /** Shows a toast unless the plugin turned toasts off. `force` shows it anyway (for problems). */
        toast(text, { type = "info", force = false } = {}) {
            if (!force && !enabled()) return;
            BdApi.UI.showToast(text, { type });
        },

        /** Lets the plugin's setting decide whether non-forced toasts show. */
        setEnabled(getter) {
            enabled = typeof getter === "function" ? getter : () => !!getter;
        },

        /** Logs under the plugin's name and shows "<Plugin>: <what>. See the console." */
        error(what, err) {
            ctx.bd.Logger.error(what, err);
            BdApi.UI.showToast(`${ctx.name}: ${what}. See the console for details.`, { type: "error" });
        }
    };
}
