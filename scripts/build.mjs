/**
 * Bundles src/ into the single .plugin.js file that BetterDiscord loads.
 * Shared by WacnsLib and the plugins that use it; keep the copies in sync.
 *
 *   npm run build            build once
 *   npm run install-plugin   build once and copy into your BetterDiscord plugins folder
 *   npm run dev              rebuild and re-install on every change in src/
 *
 * The output is deliberately not minified: BetterDiscord's guidelines require readable plugins.
 */
import { build, context } from "esbuild";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

const args = new Set(process.argv.slice(2));
const watch = args.has("--watch");
const install = watch || args.has("--install");

// The meta header BetterDiscord reads. The version always comes from package.json.
// `wacnsLib` is the caret range of WacnsLib a plugin needs; it goes in the header (so WacnsLib can find its plugins)
// and into the code as __WACNSLIB_RANGE__, so the two can't disagree.
const { name, author, authorId, description, website, source, wacnsLib, fileName } = pkg.betterdiscord;
const meta = { name, description, version: pkg.version, author, authorId, website, source, wacnsLib };
const header = ["/**", ...Object.entries(meta).filter(([, v]) => v).map(([k, v]) => ` * @${k} ${v}`), " */", ""].join("\n");

const outfile = path.join(root, fileName ?? `${name}.plugin.js`);
const entry = ["index.jsx", "index.js"].map(f => path.join(root, "src", f)).find(f => fs.existsSync(f));

function pluginsFolder() {
    if (process.env.BD_PLUGINS_DIR) return process.env.BD_PLUGINS_DIR;
    switch (process.platform) {
        case "win32": return path.join(process.env.APPDATA, "BetterDiscord", "plugins");
        case "darwin": return path.join(os.homedir(), "Library", "Application Support", "BetterDiscord", "plugins");
        default: return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config"), "BetterDiscord", "plugins");
    }
}

const report = {
    name: "report-and-install",
    setup(b) {
        b.onEnd(result => {
            if (result.errors.length) return;
            console.log(`Built ${path.relative(root, outfile)} (v${pkg.version})`);
            if (!install) return;
            const dir = pluginsFolder();
            if (!fs.existsSync(dir)) {
                console.warn(`BetterDiscord plugins folder not found at ${dir}. Set BD_PLUGINS_DIR to install somewhere else.`);
                return;
            }
            fs.copyFileSync(outfile, path.join(dir, path.basename(outfile)));
            console.log(`Installed to ${dir}`);
        });
    }
};

const options = {
    entryPoints: [entry],
    outfile,
    bundle: true,
    format: "cjs",
    platform: "node",
    target: "chrome120",
    charset: "utf8",
    minify: false,
    sourcemap: false,
    legalComments: "none",
    loader: { ".css": "text" },
    // JSX compiles to plain BdApi.React calls; React itself is Discord's copy, not bundled.
    jsxFactory: "BdApi.React.createElement",
    jsxFragment: "BdApi.React.Fragment",
    define: { __WACNSLIB_RANGE__: JSON.stringify(wacnsLib ?? null) },
    banner: { js: header },
    // BetterDiscord expects module.exports to be the plugin class itself.
    footer: { js: "module.exports = module.exports.default;" },
    plugins: [report],
    logLevel: "warning"
};

if (watch) {
    const ctx = await context(options);
    await ctx.watch();
    console.log("Watching src/ for changes. Press Ctrl+C to stop.");
}
else {
    await build(options);
}
