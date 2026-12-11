# pterodactyl-docs

This is a Next.js application generated with
[Create Fumadocs](https://github.com/fuma-nama/fumadocs).

Run development server:

```bash
npm run dev
# or
pnpm dev
# or
yarn dev
```

Open http://localhost:3000 with your browser to see the result.

## Explore

In the project, you can see:

- `lib/source.ts`: Code for content source adapter, [`loader()`](https://fumadocs.dev/docs/headless/source-api) provides the interface to access your content.
- `lib/layout.shared.tsx`: Shared options for layouts, optional but preferred to keep.

| Route                              | Description                                          |
| ---------------------------------- | ---------------------------------------------------- |
| `app/(home)`                       | The route group for your landing page and other pages. |
| `app/docs`                         | The documentation layout and pages.                  |
| `app/api/search-index.json`        | The search index, written at build time.              |

### Fumadocs MDX

A `source.config.ts` config file has been included, you can customise different options like frontmatter schema.

Read the [Introduction](https://fumadocs.dev/docs/mdx) for further details.

## Deployment

Every push to `master` deploys twice:

- **GitHub Pages** (`.github/workflows/pages.yml`) builds a static export and
  serves it at <https://docs.pterodactyl.top>. `PAGES_BUILD=1 npm run build`
  switches `next.config.mjs` to `output: 'export'`; `scripts/pages-postbuild.mjs`
  then writes the redirect stubs and Markdown copies and drops the RSC payloads.
  There is no server, so search runs in the browser against the exported index.
- **Docker** (`.github/workflows/docker-release.yml`) publishes
  `ghcr.io/pterodactyl-china/documentation` from the plain `npm run build`.

## Learn More

To learn more about Next.js and Fumadocs, take a look at the following
resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js
  features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.
- [Fumadocs](https://fumadocs.dev) - learn about Fumadocs
