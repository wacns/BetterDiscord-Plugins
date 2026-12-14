/** React hooks for plugin UIs (React is Discord's own, via BdApi.React). */
export function createHooks() {
    return {
        /**
         * Returns `factory()` and recomputes it when any of `stores` change (at most once per `throttle` ms) or
         * when `deps` change. Missing stores are skipped. Re-renders only when the value actually changes.
         */
        useStores(stores, factory, deps = [], { throttle = 0 } = {}) {
            const { useState, useEffect, useRef } = BdApi.React;
            const factoryRef = useRef(factory);
            factoryRef.current = factory;
            const [value, setValue] = useState(() => factory());
            const mounted = useRef(false);

            useEffect(() => {
                if (!mounted.current) { mounted.current = true; return; } // already computed by useState
                const next = factoryRef.current();
                setValue(prev => (Object.is(prev, next) ? prev : next));
            }, deps); // eslint-disable-line react-hooks/exhaustive-deps

            useEffect(() => {
                let timer = null;
                const update = () => {
                    timer = null;
                    const next = factoryRef.current();
                    setValue(prev => (Object.is(prev, next) ? prev : next));
                };
                const onChange = throttle > 0 ? () => { if (!timer) timer = setTimeout(update, throttle); } : update;
                const live = (stores ?? []).filter(s => typeof s?.addChangeListener === "function");
                live.forEach(s => s.addChangeListener(onChange));
                // Catch anything that changed between render and subscribing, or a store that just appeared.
                update();
                return () => {
                    clearTimeout(timer);
                    live.forEach(s => s.removeChangeListener(onChange));
                };
            }, [throttle, ...(stores ?? [])]); // eslint-disable-line react-hooks/exhaustive-deps

            return value;
        },

        /** True once `modal` (from Modals.open) reports the plugin stopped. */
        useModalStopped(modal) {
            const { useState, useEffect } = BdApi.React;
            const [stopped, setStopped] = useState(!!modal?.stopped);
            useEffect(() => modal?.subscribe?.(() => setStopped(true)), [modal]);
            return stopped;
        }
    };
}
