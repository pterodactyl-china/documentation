import { strict } from '@/lib/search';

// The index a static build ships: the browser loads this file once and runs
// every query against it.
export const dynamic = 'force-static';

export function GET() {
    return strict.staticGET();
}
