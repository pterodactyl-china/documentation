import { searchMeta } from '@/lib/search';

// Written once at build time, then served as a plain file: the GitHub Pages
// build has no server to answer for it.
export const dynamic = 'force-static';

export function GET() {
    return searchMeta().then((meta) => Response.json(meta));
}
