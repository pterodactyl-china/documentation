import type { Document } from 'fumadocs-openapi';
import { createOpenAPI } from 'fumadocs-openapi/server';
import v1Spec from '../openapi.json';
import v2Spec from '../openapi-v2.json';

// The specs are imported rather than read from disk: a Worker has no filesystem,
// and bundling them keeps one code path for the Node image and Workers alike.
// 1.x pages are committed MDX; 2.0 pages are generated from the spec at build time.
export const openapi = createOpenAPI({
    input: { openapi: v1Spec as unknown as Document },
});

export const openapiV2 = createOpenAPI({
    input: { 'openapi-v2': v2Spec as unknown as Document },
});

// Pterodactyl+ lives in a private repository. Its specs would be read from
// content/docs/plus/_spec, which this fork does not carry.
export const openapiPlus: { name: string; title: string; openapi: ReturnType<typeof createOpenAPI> }[] = [];
