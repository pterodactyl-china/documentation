import { getLLMFullText, LLM_VERSIONS } from '@/lib/source';

export const revalidate = false;

// Served at /<version>/llms-full.txt (see next.config.mjs): that version's
// guides, without its API reference. Only the versions built ahead of time
// exist; any other is a 404. The route sits at /llms-full rather than
// /llms-full.txt so a static export can write it beside the file of that name
// instead of on top of it.
export const dynamicParams = false;

export async function GET(_req: Request, { params }: RouteContext<'/llms-full/[version]'>) {
  const { version } = await params;

  return new Response(await getLLMFullText(version), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

export function generateStaticParams() {
  return LLM_VERSIONS.map((version) => ({ version }));
}
