// The site used to live under /docs, and 1.x guides once sat at the root, so
// every link shared before the move still has to land. The Node build serves
// these as redirects; the GitHub Pages build turns them into stub pages, so
// scripts/pages-postbuild.mjs has to be kept in step with this list.
export const redirects = [
    { source: '/docs', destination: '/', permanent: true },
    { source: '/docs/:path*', destination: '/:path*', permanent: true },
    { source: '/api-v2/:path*', destination: '/v2/api/:path*', permanent: true },
    { source: '/v2/project/terminology', destination: '/v2/project/how-it-works#terms', permanent: true },
    { source: '/v2/api/endpoints/:path*', destination: '/v2/api/authentication/:path*', permanent: true },
    ...['project', 'panel', 'wings', 'guides'].map((section) => ({
        source: `/${section}/:path*`,
        destination: `/v1/${section}/:path*`,
        permanent: true,
    })),
    { source: '/api', destination: '/v1/api', permanent: true },
    // The search files live beside this rule: /api/search-index.json and
    // /api/search-meta.json are the browser's search, not 1.x API pages.
    { source: '/api/:path((?!search(?:/|$)).*)', destination: '/v1/api/:path', permanent: true },
];
