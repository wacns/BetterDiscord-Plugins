/**
 * Dialogs and windows. Windows opened here are closed when the plugin stops; if Discord's close function can't be
 * found, the window is told it was stopped (handle.stopped) so it can show a message and drop its listeners.
 */

const SIZES = { small: "bd-modal-small", medium: "bd-modal-medium", large: "bd-modal-large" };

export function createModals(ctx) {
    let modalActions;

    /** Discord's closeModal, found the same way BetterDiscord finds it (needs BD 1.14.2+ for `map`). */
    const closeModal = key => {
        if (key === null || key === undefined) return false;
        if (modalActions === undefined) {
            try {
                const { Webpack } = BdApi;
                modalActions = Webpack.getBySource("?.stackNextByDefault", {
                    map: { closeModal: Webpack.Filters.byStrings(".setState", ".getState()[") }
                }) ?? null;
            }
            catch {
                modalActions = null;
            }
        }
        if (typeof modalActions?.closeModal !== "function") return false;
        try {
            modalActions.closeModal(key);
            return true;
        }
        catch {
            return false;
        }
    };

    const api = {
        /** A yes/no dialog. Resolves true on confirm, false on cancel or dismiss, and false if the plugin stops. */
        confirm({ title, body, confirmText = "Okay", cancelText = "Cancel", danger = false }) {
            return new Promise(resolve => {
                let settled = false;
                let forget = () => {};
                const done = value => {
                    if (settled) return;
                    settled = true;
                    forget();
                    resolve(value);
                };
                if (ctx.disposer.disposed) return done(false);
                try {
                    const key = BdApi.UI.showConfirmationModal(title, body, {
                        confirmText, cancelText, danger,
                        onConfirm: () => done(true),
                        onCancel: () => done(false),
                        onClose: () => done(false)
                    });
                    // If the plugin stops while the dialog is open, close it and answer "no".
                    forget = ctx.disposer.add(() => {
                        if (settled) return;
                        closeModal(key);
                        done(false);
                    });
                }
                catch (e) {
                    ctx.bd.Logger.error("Couldn't open a dialog", e);
                    done(false);
                }
            });
        },

        /**
         * Opens `Component` in a window titled `title`. The component gets `props` plus `modal`: a handle with
         * close(), `stopped`, and subscribe(fn) to hear when the plugin stops.
         * @returns the handle, or null if the window couldn't open.
         */
        open(title, Component, props = {}, { size = "large", closeText = "Close" } = {}) {
            const listeners = new Set();
            const handle = {
                key: null,
                stopped: false,
                closed: false,
                close: () => closeModal(handle.key),
                subscribe(fn) {
                    listeners.add(fn);
                    return () => listeners.delete(fn);
                }
            };
            let removeFromDisposer = () => {};
            const content = BdApi.React.createElement(Component, { ...props, modal: handle });
            const Boundary = BdApi.Components?.ErrorBoundary;
            try {
                handle.key = BdApi.UI.showConfirmationModal(title, Boundary ? BdApi.React.createElement(Boundary, { id: ctx.name, name: ctx.name }, content) : content, {
                    confirmText: closeText,
                    cancelText: null,
                    size: SIZES[size] ?? SIZES.large,
                    onClose: () => {
                        handle.closed = true;
                        removeFromDisposer();
                    }
                });
            }
            catch (e) {
                ctx.Notify.error("couldn't open the window", e);
                return null;
            }
            // On release: mark it stopped, tell the window, then try to close it.
            removeFromDisposer = ctx.disposer.add(() => {
                if (handle.closed) return;
                handle.stopped = true;
                for (const fn of [...listeners]) {
                    try { fn(); } catch (e) { ctx.bd.Logger.error("Window stop listener failed", e); }
                }
                handle.close();
            });
            return handle;
        }
    };
    return api;
}
