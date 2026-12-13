// GitHub Pages serves files only, so the things the Node build answers with
// redirects and rewrites have to exist as files in the export. This turns the
// redirect table into stub pages, puts the Markdown and llms-full.txt copies
// where their public URLs expect them, and drops the React Server Component
// payloads.
//
// Those payloads only exist for client-side navigation, and this app cannot do
// it on a static host: the router asks for them under names the export does not
// write, so every prefetch 404s and every click falls back to a full page load.
// They are most of the site's weight, and the 1 GB Pages limit is what decides
// whether it can be published at all.
import { copyFile, mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const OUT = 'out';
// Kept in step with the custom domain configured for Pages: a CNAME file that
// names a different one sends every request to a host that may not exist. The
// apex belongs to the website repository; the docs answer on the subdomain.
const CNAME = 'docs.pterodactyl.top';
const MARKER = join(OUT, '.pages-postbuild');

// The stubs this writes are pages, so a second run would take them for real
// ones and stub their stubbed selves. One run per export.
try {
    await stat(MARKER);
    console.error(`${OUT} has already been through this script; export again instead of running it twice.`);
    process.exit(1);
} catch (error) {
    if (error.code !== 'ENOENT') throw error;
}

/** Every built page, as a URL path: /v2/panel/getting-started */
async function pages(dir = OUT, prefix = '') {
    const found = [];

    for (const entry of await readdir(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);

        if (entry.isDirectory()) {
            found.push(...(await pages(path, `${prefix}/${entry.name}`)));
        } else if (entry.name === 'index.html') {
            found.push(prefix || '/');
        } else if (entry.name.endsWith('.html') && entry.name !== '404.html') {
            found.push(`${prefix}/${entry.name.slice(0, -'.html'.length)}`.replace(/\/index$/, '') || '/');
        }
    }

    return found;
}

async function write(path, content) {
    const file = join(OUT, path);

    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, content);
}

// The export runs with trailingSlash, so every URL is served by a directory.
const stubPath = (url) => `${url.replace(/^\//, '')}/index.html`;

function stub(destination) {
    const url = destination.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

    return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>跳转中…</title>
<link rel="canonical" href="${url}">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=${url}">
</head>
<body>
<p>此页面已移动到 <a href="${url}">${url}</a>。</p>
<script>location.replace(${JSON.stringify(destination)} + location.hash)</script>
</body>
</html>
`;
}

const built = await pages();
const existing = new Set(built);

// Paths with no wildcard in lib/redirects.mjs.
const stubs = new Map([
    ['/docs', '/'],
    ['/api', '/v1/api'],
    ['/v2/project/terminology', '/v2/project/how-it-works#terms'],
]);

// Wildcard rules there, as destination prefix -> the source prefix it used to
// live at.
const prefixes = [
    ['/v1/api/', '/api/'],
    ['/v2/api/', '/api-v2/'],
    ['/v1/project/', '/project/'],
    ['/v1/panel/', '/panel/'],
    ['/v1/wings/', '/wings/'],
    ['/v1/guides/', '/guides/'],
    ['/v2/api/authentication/', '/v2/api/endpoints/'],
];

for (const page of built) {
    // The site used to sit under /docs.
    if (page !== '/') stubs.set(`/docs${page}`, page);

    for (const [destination, source] of prefixes) {
        if (page.startsWith(destination)) stubs.set(source + page.slice(destination.length), page);
    }
}

let written = 0;

for (const [source, destination] of stubs) {
    if (existing.has(source) || existing.has(source.replace(/\/$/, ''))) continue;

    await write(stubPath(source), stub(destination));
    written++;
}

// /:version/:path*.md and /:version/llms-full.txt are rewrites in the Node
// build. The route handlers already wrote those files, just at their own paths.
async function copies() {
    let done = 0;

    async function walk(dir, prefix = '') {
        for (const entry of await readdir(dir, { withFileTypes: true })) {
            const path = join(dir, entry.name);

            if (entry.isDirectory()) {
                await walk(path, `${prefix}/${entry.name}`);
            } else if (entry.name === 'content.md') {
                // /llms.mdx/v2/panel/getting-started/content.md -> /v2/panel/getting-started.md
                const url = `${prefix}/${entry.name}`.slice(0, -'content.md'.length).replace(/\/$/, '');
                const target = `${url.replace(/^\//, '')}.md`;

                await mkdir(dirname(join(OUT, target)), { recursive: true });
                await copyFile(path, join(OUT, target));
                done++;
            }
        }
    }

    await walk(join(OUT, 'llms.mdx'));
    return done;
}

let markdown = 0;

try {
    markdown = await copies();
} catch (error) {
    if (error.code !== 'ENOENT') throw error;
}

// Each version's own llms-full.txt, written by app/llms-full/[version].
for (const version of ['v1', 'v2']) {
    await mkdir(join(OUT, version), { recursive: true });
    await copyFile(join(OUT, 'llms-full', version), join(OUT, version, 'llms-full.txt'));
}

async function weight(dir = OUT) {
    let bytes = 0;

    for (const entry of await readdir(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);

        bytes += entry.isDirectory() ? await weight(path) : (await stat(path)).size;
    }

    return bytes;
}

const before = await weight();

// A page's payload is the file beside its HTML with the same name, plus the
// __next.* prefetch trees Next writes next to it. The Markdown and llms-full
// copies have no HTML beside them, so they survive.
let dropped = 0;
let saved = 0;

async function prune(dir) {
    const entries = await readdir(dir, { withFileTypes: true });
    const names = new Set(entries.map((entry) => entry.name));

    for (const entry of entries) {
        const path = join(dir, entry.name);

        if (entry.isDirectory()) {
            if (entry.name.startsWith('__next.')) {
                saved += await weight(path);
                await rm(path, { recursive: true });
                dropped++;
                continue;
            }

            await prune(path);
        } else if (entry.name.startsWith('__next.') || (entry.name.endsWith('.txt') && names.has(`${entry.name.slice(0, -'.txt'.length)}.html`))) {
            saved += (await stat(path)).size;
            await rm(path);
            dropped++;
        }
    }
}

await prune(OUT);

// The theme's not-found page is a full document with the site chrome, and every
// prefetch above answers with it. A short one keeps those misses cheap.
await writeFile(
    join(OUT, '404.html'),
    `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>页面不存在 - Pterodactyl-China 文档</title>
<meta name="robots" content="noindex">
<style>
body{font:15px/1.6 system-ui,sans-serif;margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center;background:#0b0c0e;color:#e6e7e9}
main{text-align:center;padding:24px}
h1{font-size:44px;margin:0 0 8px;font-weight:600}
a{color:#7aa2f7;text-decoration:none}
a:hover{text-decoration:underline}
</style>
</head>
<body>
<main>
<h1>404</h1>
<p>这个页面不存在，可能已经移动了。</p>
<p><a href="/">返回文档首页</a></p>
</main>
</body>
</html>
`,
);

await writeFile(join(OUT, '.nojekyll'), '');
await writeFile(join(OUT, 'CNAME'), `${CNAME}\n`);
await writeFile(MARKER, '');

const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(0)} MB`;

console.log(
    `pages: ${built.length}, redirect stubs: ${written}, markdown copies: ${markdown}, ` +
        `RSC payloads dropped: ${dropped} (${mb(saved)}), size: ${mb(before)} -> ${mb(await weight())}`,
);
