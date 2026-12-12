import { cp, writeFile } from "node:fs/promises";
import { globSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";

const project = fileURLToPath(new URL(".", import.meta.url));
const source = resolve(project, "src");
const output = resolve(project, "dist");
const legacyPages = {
    "/choose-category": "/transactions/new",
    "/add-item-category": "/transactions/new",
    "/finalizing-item": "/transactions/new",
    "/add-item-success": "/transactions",
    "/tracking-records": "/transactions",
    "/tracking-records-items-details": "/transactions/detail",
    "/wallets-add": "/wallets/new",
    "/wallets-edit": "/wallets/edit",
    "/profile-settings-free": "/profile",
    "/profile-settings-upgrade-to-pro": "/pro",
    "/profile-settings-unlocked-pro": "/pro/demo",
    "/profile-settings-pro": "/pro/profile",
    "/pro-benefit-locked": "/pro/benefits/locked",
    "/pro-benefit-unlocked": "/pro/benefits",
    "/pro-benefit-unlocked-details": "/pro/benefits/detail",
};
const aliases = [
    ...Object.entries(legacyPages).flatMap(([page, to]) => ["", ".html", "/"]
        .map((suffix) => ({ from: page + suffix, to, status: 307 }))),
    { from: "/reports/", to: "/reports", status: 307 },
    { from: "/transactions/edit/", to: "/transactions/edit", status: 307 },
    { from: "/reports", to: "/transactions", status: 200 },
    { from: "/transactions/edit", to: "/transactions/new", status: 200 },
];

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, project, "SUPABASE_");
    const url = env.SUPABASE_URL?.trim() ?? "";
    const key = env.SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";
    if (url || key) {
        const parsed = URL.canParse(url) ? new URL(url) : undefined;
        const local = parsed && ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
        if (!parsed || (parsed.protocol !== "https:" && !(local && parsed.protocol === "http:"))
            || parsed.username || parsed.password || parsed.search || parsed.hash
            || !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key)) {
            throw new Error("Isi SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY dengan URL proyek dan publishable key.");
        }
    }

    return {
        root: source,
        envDir: project,
        appType: "mpa",
        publicDir: false,
        define: {
            __SUPABASE_URL__: JSON.stringify(url),
            __SUPABASE_PUBLISHABLE_KEY__: JSON.stringify(key),
        },
        server: { host: "127.0.0.1", port: 4173, strictPort: true },
        build: {
            outDir: output,
            emptyOutDir: true,
            target: "es2022",
            rolldownOptions: {
                input: globSync("**/*.html", { cwd: source }).map((page) => resolve(source, page)),
            },
        },
        plugins: [tailwindcss(), {
            name: "saldoskop-static-assets",
            configureServer(server) {
                server.middlewares.use((request, response, next) => {
                    const url = new URL(request.url ?? "/", "http://localhost");
                    const alias = aliases.find(({ from }) => from === url.pathname);
                    if (!alias) return next();
                    const location = alias.to + url.search;
                    if (alias.status === 200) {
                        request.url = location;
                        return next();
                    }
                    response.writeHead(alias.status, { Location: location });
                    response.end();
                });
            },
            async writeBundle() {
                // Several browser modules build icon and illustration URLs at runtime.
                await Promise.all([
                    cp(resolve(source, "assets"), resolve(output, "assets"), { recursive: true }),
                    writeFile(resolve(output, "_redirects"), aliases.map(({ from, to, status }) => `${from} ${to} ${status}\n`).join("")),
                ]);
            },
        }],
    };
});
