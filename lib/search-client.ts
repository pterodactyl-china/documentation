import { staticClient } from 'fumadocs-core/search/client/orama-static';
import { createSearch, type PageMeta, type SearchCard, type SearchResults } from '@/lib/search-core';

// Root deployment (docs.pterodactyl.top); set the base path only if the site
// ever moves back to a subdirectory.
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

interface Meta {
    pages: PageMeta[];
    operations: { url: string; method: string; path: string }[];
    versions: { root: string; name: string }[];
    suggested: Record<string, SearchCard[]>;
}

let ready: Promise<ReturnType<typeof createSearch>> | null = null;

// The GitHub Pages build ships its indexes as files. They download once, when
// the search dialog first opens, and every query after that runs here.
async function load() {
    const response = await fetch(`${BASE}/api/search-meta.json`);
    if (!response.ok) throw new Error(`search metadata unavailable: ${response.status}`);

    const meta = (await response.json()) as Meta;
    const clients = new Map<string, ReturnType<typeof staticClient>>();

    const searcher = (file: string) => async (query: string, options: { tag?: string } = {}) => {
        const key = `${file}:${options.tag ?? ''}`;
        let client = clients.get(key);

        if (!client) {
            client = staticClient({ from: `${BASE}${file}`, tag: options.tag });
            clients.set(key, client);
        }

        return await client.search(query);
    };

    return createSearch({
        strict: searcher('/api/search-index.json'),
        loose: searcher('/api/search-loose.json'),
        pages: new Map(meta.pages.map((page) => [page.url, page])),
        operations: new Map(meta.operations.map((operation) => [operation.url, { method: operation.method, path: operation.path }])),
        versions: meta.versions,
        suggested: meta.suggested,
    });
}

export async function search(query: string, tag?: string): Promise<SearchResults> {
    const engine = await (ready ??= load());

    return query ? engine.search(query, tag) : engine.suggested(tag ?? 'v2');
}
