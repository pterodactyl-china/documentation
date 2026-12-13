'use client';

import { Check, Copy, Globe, Zap } from 'lucide-react';
import { useState } from 'react';
import { downloadUrls } from '@/lib/downloads';

interface Props {
    /** Everything after `github.com/`, e.g. `pterodactyl/panel/releases/download/v2.0.0/panel.tar.gz`. */
    path: string;
    /** The command, with `{url}` where the file's address goes. Use a template string. */
    command: string;
    /** What the tabs are choosing between, in one line under them. */
    note?: string;
}

/**
 * A download in both routes: GitHub itself, or the mirror that takes the same
 * URL and is reachable from mainland China. The command is shown in full either
 * way, so what the reader copies is what they run.
 */
export function DownloadCommand({ path, command, note }: Props) {
    const [mirror, setMirror] = useState(false);
    const [copied, setCopied] = useState(false);

    const { github, mirror: proxied } = downloadUrls(path);
    const text = command.replace(/\{url\}/g, mirror ? proxied : github);

    const copy = async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1600);
    };

    return (
        <figure className="my-4 overflow-hidden rounded-xl border border-hairline bg-surface-flat">
            <figcaption className="flex flex-wrap items-center gap-1 border-b border-hairline px-2 py-1.5">
                <button
                    type="button"
                    onClick={() => setMirror(false)}
                    aria-pressed={!mirror}
                    className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-ui-sm transition-colors ${
                        mirror ? 'text-fg-subtle hover:text-white' : 'bg-surface-raised text-white'
                    }`}
                >
                    <Globe className="size-3.5" aria-hidden="true" />
                    国际源
                </button>
                <button
                    type="button"
                    onClick={() => setMirror(true)}
                    aria-pressed={mirror}
                    className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-ui-sm transition-colors ${
                        mirror ? 'bg-surface-raised text-white' : 'text-fg-subtle hover:text-white'
                    }`}
                >
                    <Zap className="size-3.5" aria-hidden="true" />
                    国内源
                </button>
                <button
                    type="button"
                    onClick={copy}
                    className="ml-auto flex items-center gap-1.5 rounded-md border border-hairline-strong px-2 py-1 font-mono text-mono-xs text-fg-muted transition-colors hover:text-white"
                >
                    {copied ? <Check className="size-3" aria-hidden="true" /> : <Copy className="size-3" aria-hidden="true" />}
                    {copied ? '已复制' : '复制'}
                </button>
            </figcaption>

            <pre className="overflow-x-auto p-3 font-mono text-mono-sm leading-relaxed text-fg-muted">
                <code>{text}</code>
            </pre>

            <p className="border-t border-hairline px-3 py-2 text-ui-sm text-fg-dim">
                {note ?? '国际源来自 GitHub；国内源是 ghfast.top 的反向代理，逐个文件转发同样的地址，不是我们的服务，失效时就换回国际源。'}
            </p>
        </figure>
    );
}
