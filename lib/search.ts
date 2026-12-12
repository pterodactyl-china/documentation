import { getBreadcrumbItems } from 'fumadocs-core/breadcrumb';
import { createFromSource } from 'fumadocs-core/search/server';
import { source, type SourcePage } from '@/lib/source';
import {
    SUGGESTED,
    type Operation,
    type PageMeta,
    type SearchCard,
    type Version,
} from '@/lib/search-core';

export type { SearchCard, SearchResults, SearchRow } from '@/lib/search-core';

function createServer() {
    return createFromSource(source, {
        // Chinese has no spaces, so the English splitter throws every query away
        // as punctuation. "multilingual" segments through Intl's word breaker,
        // which is also what the browser picks up from the exported file.
        language: 'multilingual',
        search: { threshold: 0, groupBy: { properties: ['page_id'], maxResult: 8 } },
        buildIndex(page) {
            return {
                id: page.url,
                title: page.data.title ?? '',
                description: page.data.description,
                url: page.url,
                structuredData: page.data.structuredData,
                tag: page.slugs[0],
            };
        },
    });
}

async function operationOf(page: SourcePage): Promise<Operation | undefined> {
    if (page.type === 'openapi') return page.data.getOpenAPIPageProps().operations?.[0];

    // 1.x API pages are generated MDX. The path is only in their <APIPage /> element.
    const method = page.data._openapi?.method;
    if (typeof method !== 'string') return undefined;

    const path = /path&#x22;:&#x22;(.+?)&#x22;/.exec(await page.data.getText('processed'))?.[1];

    return path ? { method, path } : undefined;
}

/** Everything a search needs, in the shape the browser build also receives. */
export interface SearchMeta {
    pages: PageMeta[];
    operations: ({ url: string } & Operation)[];
    versions: Version[];
    suggested: Record<string, SearchCard[]>;
}

interface Built {
    index: ReturnType<typeof createServer>;
    meta: SearchMeta;
}

async function build(): Promise<Built> {
    const index = createServer();

    const pages = new Map<string, PageMeta>(
        source.getPages().map((page) => [
            page.url,
            {
                url: page.url,
                title: page.data.title,
                description: page.data.description,
                tag: page.slugs[0],
                headings: page.data.structuredData.headings.map((heading) => ({ id: heading.id, content: heading.content })),
            },
        ]),
    );

    // Sidebar order, newest first. "v2" reads as "Pterodactyl 2.0" when results span versions.
    const versions: Version[] = source.getPageTree().children.flatMap((node) => {
        if (typeof node.name !== 'string') return [];

        return [{ root: node.name, name: 'description' in node && typeof node.description === 'string' ? node.description : node.name }];
    });

    const operations = new Map<string, Operation>(
        await Promise.all(
            source.getPages().map(async (page) => [page.url, await operationOf(page)] as const),
        ).then((entries) => entries.filter((entry): entry is readonly [string, Operation] => entry[1] !== undefined)),
    );

    const suggested: Record<string, SearchCard[]> = {};

    for (const [tag, urls] of Object.entries(SUGGESTED)) {
        suggested[tag] = urls.flatMap((url) => {
            const page = pages.get(url);
            if (!page) return [];

            const crumbs = getBreadcrumbItems(url, source.getPageTree()).flatMap((item) => (typeof item.name === 'string' ? [item.name] : []));

            return [{ id: url, url, title: page.title ?? '', crumbs, description: page.description, rows: [] }];
        });
    }

    return {
        index,
        meta: {
            pages: Array.from(pages.values()),
            operations: Array.from(operations, ([url, operation]) => ({ url, ...operation })),
            versions,
            suggested,
        },
    };
}

// Nothing here runs while the app boots: one index over 400+ pages, plus every
// page's processed MDX, is more work than a server should do at startup. The
// routes below are written once at build time, and every query then runs in the
// browser against the file they produced.
let built: Promise<Built> | null = null;

function once() {
    return (built ??= build());
}

/** The page titles, headings and prebuilt suggestions the browser searches against. */
export async function searchMeta() {
    return (await once()).meta;
}

/** The index itself, as the search client downloads it. */
export async function searchIndex() {
    return (await once()).index.staticGET();
}
