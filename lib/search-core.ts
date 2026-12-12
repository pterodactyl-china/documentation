import type { SortedResult } from 'fumadocs-core/search';

export interface SearchRow {
    url: string;
    title: string;
    excerpt?: string;
    method?: string;
    path?: string;
}

export interface SearchCard {
    id: string;
    url?: string;
    title: string;
    crumbs: string[];
    description?: string;
    rows: SearchRow[];
    /** Set on API cards, which group endpoints and have no page of their own. */
    endpoints?: number;
}

export interface SearchResults {
    cards: SearchCard[];
    guides: number;
    endpoints: number;
    /** The query the results are for, when a typo was corrected. */
    corrected?: string;
}

export interface Operation {
    method: string;
    path: string;
}

export interface PageMeta {
    url: string;
    title?: string;
    description?: string;
    tag?: string;
    headings: { id: string; content: string }[];
}

export interface Version {
    root: string;
    name: string;
}

/** Runs one query against an index. The server and the browser both fit this. */
export type Searcher = (query: string, options: { tag?: string; limit?: number }) => Promise<SortedResult[]>;

/** Everything the search needs that does not come from the index itself. */
export interface SearchData {
    strict: Searcher;
    loose: Searcher;
    pages: Map<string, PageMeta>;
    operations: Map<string, Operation>;
    versions: Version[];
    /** Suggested cards per version, built ahead of time. */
    suggested: Record<string, SearchCard[]>;
}

interface Group {
    page: SortedResult;
    hits: SortedResult[];
}

type Ranked<T> = T & { score: number };

const MAX_GUIDES = 20;
const MAX_ENDPOINTS = 40;
const MAX_SECTIONS = 3;

export const SUGGESTED: Record<string, string[]> = {
    v2: [
        '/v2/panel/getting-started',
        '/v2/panel/docker',
        '/v2/wings/installing',
        '/v2/upgrading/upgrading-from-v1',
        '/v2/panel/troubleshooting',
    ],
    v1: [
        '/v1/panel/getting-started',
        '/v1/wings/installing',
        '/v1/panel/updating',
        '/v1/wings/upgrading',
        '/v1/panel/troubleshooting',
    ],
};

// The words in a piece of text, lowercased. Chinese writes without spaces, so
// the split goes through Intl's word breaker, the same one the index is built
// with; the character class is only there for runtimes that lack it.
const segmenter = typeof Intl === 'object' && typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'word' }) : null;

export function wordsOf(text: string): string[] {
    const plain = text.replace(/<\/?mark>/g, '').toLowerCase();

    if (!segmenter) return plain.split(/[^a-z0-9]+/).filter(Boolean);

    return Array.from(segmenter.segment(plain), (part) => (part.isWordLike ? [part.segment] : [])).flat();
}

// Plurals and "-ing" forms are the same word.
function sameWord(a: string, b: string): boolean {
    const [short, long] = a.length < b.length ? [a, b] : [b, a];

    return a === b || (short.length > 2 && long.startsWith(short) && long.length - short.length < 4);
}

function strength(content: string, terms: string[]): number {
    const words = wordsOf(content);

    return terms.filter((term) => words.some((word) => sameWord(term, word))).length;
}

// Short words and ones with digits have too many near neighbors to guess at,
// and an unseen Chinese word is far more likely to be a real one than a typo.
function correctable(word: string): boolean {
    return /^[a-z]{4,}$/.test(word);
}

// Edits between two words, counting two swapped letters as one.
function distance(a: string, b: string): number {
    let previous: number[] = [];
    let current = Array.from({ length: b.length + 1 }, (_, index) => index);

    for (let i = 1; i <= a.length; i++) {
        const next = [i];

        for (let j = 1; j <= b.length; j++) {
            next[j] = Math.min(current[j] + 1, next[j - 1] + 1, current[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));

            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], previous[j - 2] + 1);
        }

        previous = current;
        current = next;
    }

    return current[b.length];
}

function excerpt(markdown: string): string {
    const blocks = markdown.split(/\n{2,}/).filter((block) => !/^[#|]/.test(block));
    const block = blocks.find((candidate) => candidate.includes('<mark>')) ?? blocks[0] ?? '';

    return block
        .split(/(`[^`]*`)/)
        .map((part, index) => (index % 2 ? part : part.replace(/\*\*|~~/g, '')))
        .join('')
        .replace(/\s+/g, ' ');
}

function groupByPage(results: SortedResult[]): Group[] {
    const groups: Group[] = [];

    for (const result of results) {
        if (result.type === 'page') groups.push({ page: result, hits: [] });
        else groups.at(-1)?.hits.push(result);
    }

    return groups;
}

function byScore(a: { score: number }, b: { score: number }): number {
    return b.score - a.score;
}

export function createSearch(data: SearchData) {
    const { pages, operations, versions } = data;

    // What a typo can be corrected to: the words of every title and heading, per version ('' is all of them).
    const topics = new Map<string, Map<string, number>>();

    for (const page of pages.values()) {
        const text = [page.title, ...page.headings.map((heading) => heading.content)].join(' ');

        for (const word of wordsOf(text).filter(correctable)) {
            for (const key of ['', page.tag ?? '']) {
                const words = topics.get(key) ?? new Map<string, number>();

                topics.set(key, words.set(word, (words.get(word) ?? 0) + 1));
            }
        }
    }

    function closest(word: string, tag = ''): string | undefined {
        const limit = word.length > 6 ? 2 : 1;
        let best: { word: string; edits: number; count: number } | undefined;

        for (const [candidate, count] of topics.get(tag) ?? []) {
            if (Math.abs(candidate.length - word.length) > limit) continue;

            const edits = distance(word, candidate);
            if (edits > limit || (best && (edits > best.edits || (edits === best.edits && count <= best.count)))) continue;

            best = { word: candidate, edits, count };
        }

        return best?.word;
    }

    // Only words the index has never seen are replaced, so a real word is never "corrected".
    async function correct(query: string, tag?: string): Promise<string | undefined> {
        const words = wordsOf(query);
        const fixed = await Promise.all(
            words.map(async (word) => {
                if (!correctable(word) || (await data.loose(word, { tag, limit: 1 })).length) return word;

                return closest(word, tag) ?? word;
            }),
        );

        return fixed.some((word, index) => word !== words[index]) ? fixed.join(' ') : undefined;
    }

    function guideCard({ page, hits }: Group, crumbs: string[], terms: string[]): Ranked<SearchCard> {
        const meta = pages.get(page.url);
        const sections = new Map<string, Ranked<SearchRow>>();
        let description: string | undefined;

        for (const hit of hits) {
            const id = hit.url.split('#')[1];

            if (!id) {
                description ??= excerpt(hit.content);
                continue;
            }

            const row = sections.get(id) ?? {
                url: hit.url,
                title: meta?.headings.find((heading) => heading.id === id)?.content ?? '',
                score: 0,
            };

            if (hit.type === 'heading') {
                row.title = hit.content;
                row.score = strength(hit.content, terms);
            } else {
                row.excerpt ??= excerpt(hit.content);
            }

            sections.set(id, row);
        }

        const rows = Array.from(sections.values()).sort(byScore).slice(0, MAX_SECTIONS);
        const title = strength(page.content, terms);
        const heading = rows[0]?.score ?? 0;

        return {
            id: page.url,
            url: page.url,
            title: page.content,
            crumbs,
            description: description ?? (rows.length ? undefined : meta?.description),
            rows: rows.map(({ score: _, ...row }) => row),
            score: title ? title * 10 + 3 : heading ? heading * 10 + 2 : 0,
        };
    }

    function endpointRow({ page, hits }: Group, { method, path }: Operation, terms: string[]): Ranked<SearchRow> {
        const title = strength(page.content, terms);

        return {
            url: page.url,
            title: page.content,
            excerpt: title || !hits[0] ? undefined : excerpt(hits[0].content),
            method: method.toUpperCase(),
            path,
            score: title ? title * 10 + 1 : 0,
        };
    }

    async function search(query: string, tag?: string): Promise<SearchResults> {
        let results = await data.strict(query, { tag });
        let corrected: string | undefined;

        if (!results.length) {
            corrected = await correct(query, tag);
            if (corrected) results = await data.strict(corrected, { tag });

            if (!results.length) {
                corrected = undefined;
                results = await data.loose(query, { tag });
            }
        }

        const terms = wordsOf(corrected ?? query);
        const guides: Ranked<SearchCard>[] = [];
        const found: (Ranked<SearchRow> & { crumbs: string[] })[] = [];

        const groups = groupByPage(results).map((group) => {
            const [root = '', ...rest] = (group.page.breadcrumbs ?? []).slice(1);
            const version = versions.findIndex((candidate) => candidate.root === root);

            return { group, version, crumbs: tag ? rest : [versions[version]?.name ?? root, ...rest] };
        });

        // Equal matches keep this order, so the newest version leads.
        groups.sort((a, b) => a.version - b.version);

        for (const { group, crumbs } of groups) {
            const operation = operations.get(group.page.url);

            if (operation) found.push({ ...endpointRow(group, operation, terms), crumbs });
            else guides.push(guideCard(group, crumbs, terms));
        }

        // Endpoints that only mention the words are noise beside ones named for them.
        const best = Math.max(0, ...found.map((row) => row.score));
        const endpoints = found.filter((row) => row.score === best);
        const apis = new Map<string, Ranked<SearchCard>>();

        endpoints.forEach(({ crumbs, score, ...row }, index) => {
            const id = crumbs.join('/');
            const shown = index < MAX_ENDPOINTS;
            if (!shown && !apis.has(id)) return;

            const card = apis.get(id) ?? { id, title: crumbs.at(-1) ?? '', crumbs: crumbs.slice(0, -1), rows: [], endpoints: 0, score };

            card.endpoints = (card.endpoints ?? 0) + 1;
            if (shown) card.rows.push(row as SearchRow);
            apis.set(id, card);
        });

        // Title matches, then heading matches, then endpoints, then pages that mention the words.
        const cards = [...guides.sort(byScore).slice(0, MAX_GUIDES), ...apis.values()].sort(byScore);

        return {
            cards: cards.map(({ score: _, ...card }) => card),
            guides: guides.length,
            endpoints: endpoints.length,
            corrected,
        };
    }

    function suggested(tag = 'v2'): SearchResults {
        const cards = data.suggested[tag] ?? [];

        return { cards, guides: cards.length, endpoints: 0 };
    }

    return { search, suggested };
}
