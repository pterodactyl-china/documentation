import { staticClient } from 'fumadocs-core/search/client/orama-static';
import { createSearch, type PageMeta, type SearchCard, type SearchResults, type Searcher } from '@/lib/search-core';

// Root deployment (docs.pterodactyl.top); set the base path only if the site
// ever moves back to a subdirectory.
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
const INDEX = `${BASE}/api/search-index.json`;

interface Meta {
    pages: PageMeta[];
    operations: { url: string; method: string; path: string }[];
    versions: { root: string; name: string }[];
    suggested: Record<string, SearchCard[]>;
}

let ready: Promise<ReturnType<typeof createSearch>> | null = null;

// The index ships as a file. It downloads once, when the search dialog first
// opens, and every query after that runs here instead of on a server.
async function load() {
    const response = await fetch(`${BASE}/api/search-meta.json`);
    if (!response.ok) throw new Error(`search metadata unavailable: ${response.status}`);

    const meta = (await response.json()) as Meta;
    const clients = new Map<string, ReturnType<typeof staticClient>>();

    // One index for every version: narrowing to one is a tag filter on it, not
    // a second download.
    const search: Searcher = async (query, { tag } = {}) => {
        let client = clients.get(tag ?? '');

        if (!client) {
            client = staticClient({ from: INDEX, tag });
            clients.set(tag ?? '', client);
        }

        return await client.search(query);
    };

    return createSearch({
        strict: search,
        // The export carries one index and no per-query tolerance, so a second
        // pass with a wider one has nothing to widen.
        loose: search,
        pages: new Map(meta.pages.map((page) => [page.url, page])),
        operations: new Map(meta.operations.map((operation) => [operation.url, { method: operation.method, path: operation.path }])),
        versions: meta.versions,
        suggested: meta.suggested,
    });
}

export async function search(query: string, tag?: string): Promise<SearchResults> {
    // A failed download must not be remembered: the next keystroke tries again.
    try {
        const engine = await (ready ??= load());

        return query ? await engine.search(query, tag) : engine.suggested(tag ?? 'v2');
    } catch (error) {
        ready = null;
        throw error;
    }
}
