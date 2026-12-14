/**
 * Builds every project in this repository (Library/ and each folder in Plugins/) into the single, unminified
 * .plugin.js file BetterDiscord loads, next to its source.
 *
 *   npm run build                    build everything
 *   npm run build -- WhoCanAccess    build only the named projects
 *   npm run install-plugins          build, then copy into your BetterDiscord plugins folder
 *   npm run dev                      rebuild and re-install on every change
 *
 * Each project's package.json holds its version and its `betterdiscord` meta. `wacnsLib` there is the caret range
 * of WacnsLib a plugin needs: it goes into the header (so WacnsLib can find its plugins) and into the code as
 * __WACNSLIB_RANGE__, so the two can't disagree. Plugins import the gate as "wacnslib/gate".
 */
import { build, context } from "esbuild";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rootPkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const repo = String(rootPkg.repository?.url ?? rootPkg.repository ?? "").replace(/\.git$/, "");
const repoPath = repo.replace(/^https:\/\/github\.com\//, "");

const args = process.argv.slice(2);
const watch = args.includes("--watch");
const install = watch || args.includes("--install");
const only = new Set(args.filter(a => !a.startsWith("--")));

/** Library first: the plugins' tests load the built library. */
function projects() {
    const dirs = [path.join(root, "Library")];
    const plugins = path.join(root, "Plugins");
    for (const d of fs.readdirSync(plugins, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        if (d.isDirectory()) dirs.push(path.join(plugins, d.name));
    }
    return dirs
        .filter(dir => fs.existsSync(path.join(dir, "package.json")))
        .map(dir => ({ dir, pkg: JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")) }))
        .filter(p => only.size === 0 || only.has(p.pkg.betterdiscord.name));
}

function pluginsFolder() {
    if (process.env.BD_PLUGINS_DIR) return process.env.BD_PLUGINS_DIR;
    switch (process.platform) {
        case "win32": return path.join(process.env.APPDATA, "BetterDiscord", "plugins");
        case "darwin": return path.join(os.homedir(), "Library", "Application Support", "BetterDiscord", "plugins");
        default: return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config"), "BetterDiscord", "plugins");
    }
}

function optionsFor({ dir, pkg }) {
    const { name, author, authorId, description, wacnsLib, fileName } = pkg.betterdiscord;
    const file = fileName ?? `${name}.plugin.js`;
    const rel = path.relative(root, dir).split(path.sep).join("/");
    // The meta header BetterDiscord reads. The version always comes from the project's package.json.
    const meta = {
        name,
        description,
        version: pkg.version,
        author,
        authorId,
        website: `${repo}/tree/main/${rel}`,
        source: `https://raw.githubusercontent.com/${repoPath}/main/${rel}/${file}`,
        wacnsLib
    };
    const header = ["/**", ...Object.entries(meta).filter(([, v]) => v).map(([k, v]) => ` * @${k} ${v}`), " */", ""].join("\n");
    const outfile = path.join(dir, file);
    const entry = ["index.jsx", "index.js"].map(f => path.join(dir, "src", f)).find(f => fs.existsSync(f));

    const report = {
        name: "report-and-install",
        setup(b) {
            b.onEnd(result => {
                if (result.errors.length) return;
                console.log(`Built ${path.relative(root, outfile)} (v${pkg.version})`);
                if (!install) return;
                const target = pluginsFolder();
                if (!fs.existsSync(target)) {
                    console.warn(`BetterDiscord plugins folder not found at ${target}. Set BD_PLUGINS_DIR to install somewhere else.`);
                    return;
                }
                fs.copyFileSync(outfile, path.join(target, file));
                console.log(`  installed to ${target}`);
            });
        }
    };

    return {
        entryPoints: [entry],
        outfile,
        bundle: true,
        format: "cjs",
        platform: "node",
        target: "chrome120",
        charset: "utf8",
        minify: false, // BetterDiscord's guidelines require readable plugins
        sourcemap: false,
        legalComments: "none",
        loader: { ".css": "text" },
        // JSX compiles to plain BdApi.React calls; React itself is Discord's copy, not bundled.
        jsxFactory: "BdApi.React.createElement",
        jsxFragment: "BdApi.React.Fragment",
        alias: { "wacnslib/gate": path.join(root, "Library", "gate", "LibGate.js") },
        define: { __WACNSLIB_RANGE__: JSON.stringify(wacnsLib ?? null) },
        banner: { js: header },
        // BetterDiscord expects module.exports to be the plugin class itself.
        footer: { js: "module.exports = module.exports.default;" },
        plugins: [report],
        logLevel: "warning"
    };
}

const list = projects();
if (list.length === 0) {
    console.error(`Nothing to build${only.size ? ` named ${[...only].join(", ")}` : ""}.`);
    process.exit(1);
}
for (const project of list) {
    if (watch) await (await context(optionsFor(project))).watch();
    else await build(optionsFor(project));
}
if (watch) console.log("Watching for changes. Press Ctrl+C to stop.");
