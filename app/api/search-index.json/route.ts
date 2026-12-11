import { searchIndex } from '@/lib/search';

// The index the browser searches: written once at build time, then downloaded
// the first time the search dialog opens.
export const dynamic = 'force-static';

export function GET() {
    return searchIndex();
}
