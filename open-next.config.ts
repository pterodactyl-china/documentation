import { defineCloudflareConfig } from '@opennextjs/cloudflare';

// Every page is prerendered and the API routes are dynamic but cheap, so the
// default (no incremental cache) is enough: nothing here is revalidated.
export default defineCloudflareConfig();
