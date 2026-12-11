import { getBreadcrumbItems } from 'fumadocs-core/breadcrumb';
import { createFromSource } from 'fumadocs-core/search/server';
import { source, type SourcePage } from '@/lib/source';
import {
    SUGGESTED,
    createSearch,
    type Operation,
    type PageMeta,
    type SearchCard,
    type SearchData,
    type Version,
} from '@/lib/search-core';

export type { SearchCard, SearchResults, SearchRow } from '@/lib/search-core';

function createServer(threshold: number) {
    return createFromSource(source, {
        language: 'english',
        search: { threshold, groupBy: { properties: ['page_id'], maxResult: 8 } },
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

async function build(): Promise<ReturnType<typeof createSearch>> {
    // Every word has to match; when nothing does, any word may.
    const strict = createServer(0);
    const loose = createServer(1);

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

    const data: SearchData = { strict: strict.search, loose: loose.search, pages, operations, versions, suggested };

    return createSearch(data);
}

// Nothing is built while the app boots: two indexes over 400+ pages, plus every
// page's processed MDX, is more work than a Worker may do at startup. The first
// search pays for it, and the isolate keeps it until it is recycled.
let engine: Promise<ReturnType<typeof createSearch>> | null = null;

function createSearchOnce() {
    if (engine === null) {
        const built = build();

        engine = built;
        built.catch(() => {
            engine = null;
        });
    }

    return engine;
}

export async function search(query: string, tag?: string) {
    return (await createSearchOnce()).search(query, tag);
}

export async function suggested(tag = 'v2') {
    return (await createSearchOnce()).suggested(tag);
}
