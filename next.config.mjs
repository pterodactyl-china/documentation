import { createMDX } from 'fumadocs-mdx/next';
import { redirects } from './lib/redirects.mjs';

const withMDX = createMDX();

// GitHub Pages answers with files only, so that build exports the site: no
// redirects, no rewrites, and a trailing slash on every path so a directory
// can hold each page. scripts/pages-postbuild.mjs writes the redirect stubs and
// the Markdown copies afterwards. Everything else keeps the standalone image.
const pages = process.env.PAGES_BUILD === '1';

/** @type {import('next').NextConfig} */
const config = {
    reactStrictMode: true,
    output: pages ? 'export' : 'standalone',
    trailingSlash: pages,
    // Served at the root of docs.pterodactyl.top. The site used to live under
    // /docs, so every link shared before the move still has to land.
    ...(pages
        ? {}
        : {
              async redirects() {
                  return redirects;
              },
              async rewrites() {
                  return [
                      { source: '/:version(v1|v2)/llms-full.txt', destination: '/llms-full/:version' },
                      { source: '/:version(v1|v2|plus).md', destination: '/llms.mdx/:version/content.md' },
                      { source: '/:version(v1|v2|plus)/:path*.md', destination: '/llms.mdx/:version/:path*/content.md' },
                  ];
              },
              async headers() {
                  return [{ source: '/:version(v1|v2|plus)/:path*', headers: [{ key: 'Vary', value: 'Accept' }] }];
              },
          }),
    images: {
        unoptimized: true,
    },
};

export default withMDX(config);
