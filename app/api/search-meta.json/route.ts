import { searchMeta } from '@/lib/search';

// The page titles, headings and prebuilt suggestions the browser search needs
// beside the index. Written at build time and served as a plain file.
export const dynamic = 'force-static';

export function GET() {
    return searchMeta().then((meta) => Response.json(meta));
}
