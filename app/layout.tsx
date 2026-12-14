import { RootProvider } from 'fumadocs-ui/provider/next';
import './global.css';
import type { Metadata } from 'next';
import { JetBrains_Mono, Mona_Sans } from 'next/font/google';
import { Analytics } from '@/components/analytics';
import SearchDialog from '@/components/search';
import { i18n } from '@/lib/i18n';

// The kit's faces, the same as pterodactyl.io: Mona Sans sets the words,
// JetBrains Mono sets anything a machine would print. The kit's tokens read
// them from these two variables (kit/tokens.css).
const mona = Mona_Sans({
  subsets: ['latin'],
  variable: '--kit-font-sans',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--kit-font-mono',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://docs.pterodactyl.top'),
  title: {
    default: 'Pterodactyl-China 文档',
    template: '%s - Pterodactyl-China 文档',
  },
  description: 'Pterodactyl-China 中文文档：安装、运行并扩展 Panel 与 Wings。',
};

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="zh-CN" className={`${mona.variable} ${jetbrains.variable}`} suppressHydrationWarning>
      <body className="flex min-h-screen flex-col">
        <RootProvider
          // Follow the reader's system until they pick one; the switch next to
          // the search box still pins light or dark.
          theme={{ defaultTheme: 'system' }}
          search={{ SearchDialog }}
          i18n={i18n}
        >
          {children}
        </RootProvider>
        <Analytics />
      </body>
    </html>
  );
}
