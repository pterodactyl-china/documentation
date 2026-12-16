'use client';

import { Children, isValidElement, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import { DynamicCodeBlock } from 'fumadocs-ui/components/dynamic-codeblock';
import { Tabs, TabsContent, TabsList, TabsTrigger } from 'fumadocs-ui/components/ui/tabs';

/**
 * Proxies that serve the same github.com / raw.githubusercontent.com path by
 * prefixing it. `自动` probes them in parallel and uses the first that answers.
 */
const MIRRORS = [
    'https://ghfast.top',
    'https://ghproxy.net',
    'https://gh-proxy.com',
    'https://github.chenc.dev',
    'https://fastgit.cc',
    'https://gh.noki.icu',
    'https://cors.isteed.cc',
    'https://gh-proxy.org',
    'https://githubproxy.gohj99.site',
    'https://github.xxlab.tech',
] as const;

type Mirror = (typeof MIRRORS)[number];
type Choice = 'auto' | Mirror;
type Source = 'cn' | 'intl';

/** How long a mirror gets to answer before the race ignores it. */
const PROBE_TIMEOUT = 6000;

const host = (mirror: Mirror) => mirror.replace(/^https:\/\//, '');

// The same classes fumadocs' own <Tabs> puts on its list, triggers and panels,
// with the header free to hold the mirror menu without clipping it.
const LIST = 'flex items-center gap-3.5 px-4 text-fd-secondary-foreground not-prose';
const TRIGGER =
    'inline-flex items-center gap-2 whitespace-nowrap text-fd-muted-foreground border-b border-transparent py-2 text-sm font-medium transition-colors hover:text-fd-accent-foreground disabled:pointer-events-none disabled:opacity-50 data-[state=active]:border-fd-primary data-[state=active]:text-fd-primary';
const PANEL =
    'p-4 bg-fd-background rounded-xl outline-none prose-no-margin data-[state=inactive]:hidden [&>figure:only-child]:-m-4 [&>figure:only-child]:border-none';
const CODE_OPTIONS = { themes: { light: 'github-light', dark: 'github-dark' } };

/** Raw text and language of the fenced code block among the children. */
function sourceOf(children: ReactNode): { lang: string; code: string } | null {
    const queue = Children.toArray(children);
    while (queue.length > 0) {
        const node = queue.shift();
        if (!isValidElement(node)) continue;

        const props = node.props as { 'data-code'?: unknown; 'data-language'?: unknown; children?: ReactNode };
        if (typeof props['data-code'] === 'string') {
            return {
                lang: typeof props['data-language'] === 'string' ? props['data-language'] : 'text',
                code: props['data-code'],
            };
        }
        if (props.children) queue.push(...Children.toArray(props.children));
    }
    return null;
}

/** Where the mirror prefix goes in the command, e.g. `{github-mirrors}https://github.com/…`. */
const PLACEHOLDER = '{github-mirrors}';

/**
 * A GitHub download written as an ordinary fenced code block. Put
 * `{github-mirrors}` right before the GitHub address: the 国内源 tab swaps in
 * the chosen mirror, 国际源 drops it. The fence is read back out of the
 * children (the pipeline puts the raw text on the `pre` as `data-code`); tabs
 * and the mirror picker are drawn around it. 国内源 first.
 */
export function GithubDownload({ children }: { children?: ReactNode }) {
    const block = sourceOf(children);
    const lang = block?.lang ?? 'bash';
    const command = block?.code ?? '';
    // The address to probe the mirrors with: the rest of the line after the
    // placeholder, minus a closing quote when the command wraps it in one.
    // (The address itself may contain double quotes, e.g. `$([[ ... "x86_64" ...`)`.
    const line = command.split('\n').find((item) => item.includes(PLACEHOLDER));
    const target = line ? line.slice(line.indexOf(PLACEHOLDER) + PLACEHOLDER.length).replace(/"$/, '') : '';

    const [source, setSource] = useState<Source>('cn');
    const [choice, setChoice] = useState<Choice>('auto');
    const [picked, setPicked] = useState<Mirror | null>(null);
    const [probing, setProbing] = useState(true);
    const [open, setOpen] = useState(false);
    const [menuPos, setMenuPos] = useState<{ top?: number; bottom?: number; right: number } | null>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLUListElement>(null);
    const MENU_HEIGHT = 288 + 8; // max-h-72 plus breathing room

    // The menu lives in a portal: the Tabs frame clips anything outside it.
    const toggleMenu = () => {
        if (open) {
            setOpen(false);
            return;
        }

        const rect = buttonRef.current?.getBoundingClientRect();
        if (!rect) return;

        const right = Math.max(8, window.innerWidth - rect.right);
        setMenuPos(
            rect.bottom + MENU_HEIGHT <= window.innerHeight
                ? { top: rect.bottom + 4, right }
                : { bottom: window.innerHeight - rect.top + 4, right },
        );
        setOpen(true);
    };

    // Close the menu on an outside press, Escape, scroll or resize.
    useEffect(() => {
        if (!open) return;

        const onPointerDown = (event: PointerEvent) => {
            const target = event.target as Node;
            if (!buttonRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setOpen(false);
                buttonRef.current?.focus();
            }
        };
        // Wheel-scrolling inside the list is the list scrolling itself; only
        // the page moving under the menu should dismiss it.
        const onScroll = (event: Event) => {
            const target = event.target;
            if (target instanceof Node && menuRef.current?.contains(target)) return;
            setOpen(false);
        };
        const onResize = () => setOpen(false);

        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        window.addEventListener('resize', onResize);
        window.addEventListener('scroll', onScroll, true);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('resize', onResize);
            window.removeEventListener('scroll', onScroll, true);
        };
    }, [open]);

    useEffect(() => {
        if (choice !== 'auto') {
            setProbing(false);
            return;
        }

        const stop = new AbortController();
        let settled = false;
        setProbing(true);
        setPicked(null);

        const probe = (mirror: Mirror) =>
            new Promise<Mirror>((resolve, reject) => {
                const attempt = new AbortController();
                const timer = window.setTimeout(() => attempt.abort(), PROBE_TIMEOUT);
                stop.signal.addEventListener('abort', () => attempt.abort(), { once: true });

                fetch(`${mirror}/${target}`, { mode: 'no-cors', cache: 'no-store', signal: attempt.signal })
                    .then(() => {
                        window.clearTimeout(timer);
                        attempt.abort();
                        resolve(mirror);
                    })
                    .catch((error) => {
                        window.clearTimeout(timer);
                        reject(error);
                    });
            });

        Promise.any(MIRRORS.map(probe))
            .then((mirror) => {
                if (settled) return;
                settled = true;
                setPicked(mirror);
                setProbing(false);
                stop.abort();
            })
            .catch(() => {
                if (settled) return;
                settled = true;
                setProbing(false);
            });

        return () => {
            settled = true;
            stop.abort();
        };
    }, [choice, target]);

    const mirror: Mirror | null = choice === 'auto' ? (picked ?? (probing ? MIRRORS[0] : null)) : choice;
    const cn = command.split(PLACEHOLDER).join(mirror ? `${mirror}/` : '');
    const intl = command.split(PLACEHOLDER).join('');

    const autoLabel = probing
        ? '自动（检测中…）'
        : picked
          ? `自动（${host(picked)}）`
          : '自动（都不通，用官方地址）';
    const current = choice === 'auto' ? autoLabel : host(choice);

    const options: Array<{ value: Choice; label: string }> = [
        { value: 'auto', label: autoLabel },
        ...MIRRORS.map((item) => ({ value: item as Choice, label: host(item) })),
    ];

    return (
        <Tabs
            value={source}
            onValueChange={(value) => setSource(value as Source)}
            className="my-4 flex flex-col overflow-hidden rounded-xl border bg-fd-secondary"
        >
            <TabsList className={LIST}>
                <TabsTrigger value="cn" className={TRIGGER}>
                    国内源
                </TabsTrigger>
                <TabsTrigger value="intl" className={TRIGGER}>
                    国际源
                </TabsTrigger>

                {source === 'cn' && (
                    <div className="relative ms-auto">
                        <button
                            ref={buttonRef}
                            type="button"
                            aria-haspopup="listbox"
                            aria-expanded={open}
                            onClick={toggleMenu}
                            className={`inline-flex h-7 items-center gap-1.5 rounded-md border bg-surface px-2 font-mono text-mono-xs transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-accent ${
                                open ? 'border-hairline-strong text-fg-strong' : 'border-hairline text-fg-muted hover:border-hairline-strong hover:text-fg-strong'
                            }`}
                        >
                            <span className="text-fg-subtle">镜像源</span>
                            <span>{current}</span>
                            <ChevronDown aria-hidden className={`size-3 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
                        </button>

                        {open &&
                            menuPos &&
                            createPortal(
                                <ul
                                    ref={menuRef}
                                    role="listbox"
                                    aria-label="镜像源"
                                    style={{ position: 'fixed', ...menuPos }}
                                    className="z-50 max-h-72 w-64 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-lg border border-hairline-strong bg-surface-raised-flat p-1 shadow-xl"
                                >
                                    {options.map((option) => {
                                        const active = option.value === choice;
                                        return (
                                            <li key={option.value} role="none">
                                                <button
                                                    type="button"
                                                    role="option"
                                                    aria-selected={active}
                                                    onClick={() => {
                                                        setChoice(option.value);
                                                        setOpen(false);
                                                    }}
                                                    className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left font-mono text-mono-sm transition-colors ${
                                                        active ? 'bg-surface-raised text-white' : 'text-fg-muted hover:bg-surface-raised hover:text-white'
                                                    }`}
                                                >
                                                    <span className="truncate">{option.label}</span>
                                                    {active && <Check aria-hidden className="size-3.5 shrink-0 text-accent" />}
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>,
                                document.body,
                            )}
                    </div>
                )}
            </TabsList>

            <TabsContent value="cn" className={PANEL}>
                <DynamicCodeBlock lang={lang} code={cn} wrapInSuspense={false} options={CODE_OPTIONS} />
            </TabsContent>
            <TabsContent value="intl" className={PANEL}>
                <DynamicCodeBlock lang={lang} code={intl} wrapInSuspense={false} options={CODE_OPTIONS} />
            </TabsContent>
        </Tabs>
    );
}
