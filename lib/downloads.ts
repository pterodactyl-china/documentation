/**
 * Where the downloads come from.
 *
 * GitHub is the source of record; `MIRROR` is a third-party reverse proxy that
 * makes the same URLs reachable from mainland China by prefixing them. It is
 * not ours and it can disappear, so the docs always offer both and say so.
 */
export const GITHUB = 'https://github.com';

/** `https://ghfast.top/https://github.com/…` — same bytes, different route. */
export const GITHUB_MIRROR = 'https://ghfast.top/';

/** ghcr.io images, via the Nanjing University mirror (prefix `ghcr.nju.edu.cn`). */
export const GHCR_MIRROR = 'ghcr.nju.edu.cn';

/** `owner/repo/releases/download/tag/file` → the two addresses it can be fetched from. */
export function downloadUrls(path: string) {
    return {
        github: `${GITHUB}/${path}`,
        mirror: `${GITHUB_MIRROR}${GITHUB}/${path}`,
    };
}
