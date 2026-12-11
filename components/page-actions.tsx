'use client';

import { useMemo } from 'react';
import { usePathname } from 'next/navigation';
import { ChevronDown, ExternalLink, FileText } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from 'fumadocs-ui/components/ui/popover';
import { buttonVariants } from 'fumadocs-ui/components/ui/button';

export { MarkdownCopyButton } from 'fumadocs-ui/layouts/docs/page';

/**
 * The page's "Open" menu. Every entry takes the question along in the URL, so
 * the target site is ready to answer as soon as it loads. Apps that cannot
 * receive a prompt this way (DeepSeek, Kimi, Qwen, Doubao, ...) are left out
 * on purpose: opening them empty-handed and asking the reader to paste is
 * worse than not listing them at all.
 */

interface Action {
  label: string;
  href: string;
  icon?: React.ReactNode;
}

function GitHubMark() {
  return (
    <svg fill="currentColor" role="img" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

const LINK_CLASS =
  'text-sm p-2 rounded-lg inline-flex items-center gap-2 hover:text-fd-accent-foreground hover:bg-fd-accent [&_svg]:size-4';

/** Keeps labels of icon-less entries aligned with the ones that have an icon. */
function IconSpacer() {
  return <span className="size-4 shrink-0" aria-hidden="true" />;
}

export function ViewOptionsPopover({
  markdownUrl,
  githubUrl,
  className,
  children,
}: {
  markdownUrl?: string;
  githubUrl?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const pathname = usePathname();

  const items = useMemo(() => {
    const pageUrl = typeof window === 'undefined' ? pathname : new URL(pathname, window.location.origin);
    const prompt = `阅读 ${pageUrl}，我想就它提问。`;
    const list: Action[] = [];

    if (githubUrl) list.push({ label: '在 GitHub 中打开', href: githubUrl, icon: <GitHubMark /> });
    if (markdownUrl) list.push({ label: '以 Markdown 查看', href: markdownUrl, icon: <FileText /> });

    list.push(
      {
        label: '在 Scira AI 中打开',
        href: `https://scira.ai/?${new URLSearchParams({ q: prompt })}`,
        icon: <IconSpacer />,
      },
      {
        label: '在 ChatGPT 中打开',
        href: `https://chatgpt.com/?${new URLSearchParams({ prompt, hints: 'search' })}`,
        icon: <IconSpacer />,
      },
      {
        label: '在 Claude 中打开',
        href: `https://claude.ai/new/?${new URLSearchParams({ q: prompt })}`,
        icon: <IconSpacer />,
      },
      {
        label: '在 Cursor 中打开',
        href: `https://cursor.com/link/prompt?${new URLSearchParams({ text: prompt })}`,
        icon: <IconSpacer />,
      },
    );

    return list;
  }, [githubUrl, markdownUrl, pathname]);

  return (
    <Popover>
      <PopoverTrigger
        className={`${buttonVariants({ variant: 'secondary', size: 'sm' })} gap-2 data-[state=open]:bg-fd-accent data-[state=open]:text-fd-accent-foreground${className ? ` ${className}` : ''}`}
      >
        {children ?? '打开'}
        <ChevronDown className="size-3.5 text-fd-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent className="flex flex-col">
        {items.map((item) => (
          <a
            key={item.href + item.label}
            href={item.href}
            rel="noreferrer noopener"
            target="_blank"
            className={LINK_CLASS}
          >
            {item.icon}
            {item.label}
            <ExternalLink className="size-3.5 text-fd-muted-foreground ms-auto" />
          </a>
        ))}
      </PopoverContent>
    </Popover>
  );
}
