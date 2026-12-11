import Link from 'next/link';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { ThemeSwitch } from 'fumadocs-ui/layouts/shared/slots/theme-switch';
import { source } from '@/lib/source';
import { HUES } from '@/kit';
import { HomeSearch } from '@/components/home-search';
import { NavSearch } from '@/components/nav-search';
import { SiteNav } from '@/kit/react/SiteNav';
import { SiteFooter } from '@/kit/react/SiteFooter';
import { Field } from '@/components/home/field';
import { SetupPreview } from '@/components/home/setup-preview';
import { UpgradeProgress } from '@/components/home/upgrade-progress';
import { ApiExchange } from '@/components/home/api-exchange';
import { PathRow } from '@/components/home/path-row';
import { RowIndex } from '@/components/home/row-index';
import { ArchitectureTour, SlotDemo, TroubleshootingMatcher } from '@/components/docs/widgets';

export const metadata: Metadata = {
  title: { absolute: 'Pterodactyl-China 文档' },
  description:
    'Pterodactyl-China 中文文档：安装、运行并扩展 Panel 和 Wings，包含 API 参考与社区指南，适用于 2.0 和 1.x。',
};

const versions = [
  {
    slug: 'v2',
    name: 'Pterodactyl 2.0',
    status: '稳定版',
    live: 'is-running',
    blurb: '新的主版本，带来扩展、主题和全新的管理区域。新建 Panel 请从这里开始。',
    sections: [
      { slug: 'project', label: '项目', entry: 'about' },
      { slug: 'panel', label: 'Panel', entry: 'requirements' },
      { slug: 'wings', label: 'Wings', entry: 'installing' },
      { slug: 'extensions', label: '扩展' },
      { slug: 'upgrading', label: '从 1.x 升级', entry: 'upgrading-from-v1' },
      { slug: 'guides', label: '社区指南', entry: 'tutorials' },
      { slug: 'api', label: 'API 参考' },
    ],
  },
  {
    slug: 'v1',
    name: 'Pterodactyl 1.x',
    status: '旧版本',
    live: 'is-running',
    blurb: '上一个发布系列，适用于尚未升级到 2.0 的 Panel。',
    sections: [
      { slug: 'project', label: '项目', entry: 'about' },
      { slug: 'panel', label: 'Panel', entry: 'getting-started' },
      { slug: 'wings', label: 'Wings', entry: 'installing' },
      { slug: 'guides', label: '社区指南', entry: 'panel-installation' },
      { slug: 'api', label: 'API 参考' },
    ],
  },
];

const quick = [
  { label: '安装 Panel', href: '/v2/panel/getting-started' },
  { label: '安装 Wings', href: '/v2/wings/installing' },
  { label: '升级到 2.0', href: '/v2/upgrading/upgrading-from-v1' },
  { label: 'API 参考', href: '/v2/api' },
];

const rows = [
  { id: 'how-it-works', label: '工作原理', hue: HUES.violet },
  { id: 'upgrading', label: '升级', hue: HUES.amber },
  { id: 'extensions', label: '扩展', hue: HUES.blue },
  { id: 'troubleshooting', label: '故障排查', hue: HUES.rose },
  { id: 'api', label: 'API', hue: HUES.emerald },
];
/** One slab between the page rails, ruled and ticked at the top. */
function Section({ first = false, className = '', children }: { first?: boolean; className?: string; children: ReactNode }) {
  return <section className={`${first ? 'wrapper' : 'wrapper rail-ticks border-t'} ${className}`}>{children}</section>;
}

export default function HomePage() {
  const pages = source.getPages();

  const shelves = versions.map((version) => {
    const own = pages.filter((page) => page.slugs[0] === version.slug);
    return {
      ...version,
      sections: version.sections.map((section) => {
        const inside = own.filter((page) => page.slugs[1] === section.slug);
        const landing = inside.find((page) => page.slugs.length === 2) ?? inside.find((page) => page.slugs[2] === section.entry) ?? inside[0];
        return { ...section, href: landing?.url ?? `/${version.slug}`, count: inside.length };
      }),
    };
  });

  return (
    <div className="flex min-h-screen flex-col bg-black text-white">
      <SiteNav current="docs" search={<NavSearch />} actions={<ThemeSwitch className="max-sm:hidden" />} />

      <main className="flex-1">
        {/* The hero: search, and the reader's server, standing in the light */}
        <Section first className="isolate overflow-hidden">
          {/* Side by side, one light spans the hero and pools behind the card.
              Stacked, the words get a clean ground and the light moves into
              the card's own column (below). Each field is lazy, so the one
              that is hidden at this width never takes a WebGL context. */}
          <div className="pointer-events-none absolute inset-0 -z-10 hidden lg:block">
            <Field
              mode="glow"
              color={HUES.blue}
              focus={[0.74, 0.46]}
              radius={0.9}
              intensity={0.72}
              lightIntensity={0.5}
              wash={0.16}
              pointer
              className="fade-y block size-full"
            />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
            <div className="px-gutter pt-10 pb-12 sm:px-gutter-lg sm:pt-20 lg:pb-20">
              <h1 className="font-display text-display">
                Pterodactyl-China
                <br />
                <span className="text-fg-faint">文档</span>
              </h1>
              <p className="mt-6 max-w-measure-sm text-lead text-fg-muted sm:mt-7">
                安装、运行并扩展 Panel 和 Wings，适用于 2.0 和 1.x。
              </p>
              <p className="mt-3 max-w-measure-sm text-note text-fg-subtle">
                Pterodactyl-China 是面向中文用户的非官方文档站点，官方项目与文档见{' '}
                <a href="https://pterodactyl.top" className="underline underline-offset-4 hover:text-white">
                  pterodactyl.top
                </a>
                。
              </p>
              <div className="mt-8 max-w-xl">
                <HomeSearch />
              </div>
              {/* a phone gets the four ways in as a ruled grid of thumb-sized
                  cells; wider screens set them as a line of links */}
              <ul className="mt-4 grid grid-cols-2 gap-px border border-hairline bg-hairline sm:mt-6 sm:flex sm:flex-wrap sm:gap-x-6 sm:gap-y-2 sm:border-0 sm:bg-transparent">
                {quick.map((link) => (
                  <li key={link.href} className="bg-black sm:bg-transparent">
                    <Link
                      href={link.href}
                      className="group flex min-h-12 items-center justify-between gap-1.5 px-3 text-ui text-fg-strong transition-colors hover:text-white sm:inline-flex sm:min-h-9 sm:justify-start sm:px-0 sm:text-fg-subtle"
                    >
                      {link.label}
                      <ArrowRight className="size-3.5 text-fg-ghost transition-transform duration-300 group-hover:translate-x-0.5 group-hover:text-accent" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative isolate flex flex-col justify-center gap-4 px-gutter pt-10 pb-14 sm:px-gutter-lg lg:py-20 lg:pl-0">
              <div className="pointer-events-none absolute -inset-x-16 inset-y-0 -z-10 lg:hidden">
                <Field
                  mode="glow"
                  color={HUES.blue}
                  focus={[0.7, 0.36]}
                  radius={0.62}
                  intensity={0.6}
                  lightIntensity={0.42}
                  wash={0.14}
                  className="fade-y block size-full"
                />
              </div>
              <SetupPreview />
            </div>
          </div>
        </Section>

        {/* The two versions, as a shared-line grid */}
        <Section>
          <div className="grid grid-cols-1 gap-px bg-hairline lg:grid-cols-2">
            {shelves.map((shelf) => (
              <div key={shelf.slug} className="pad-cell flex flex-col bg-black">
                <p className="flex items-center gap-2 font-mono text-mono-sm text-fg-subtle">
                  <span className={`status-dot ${shelf.live}`} aria-hidden="true" />
                  {shelf.status}
                </p>
                <h2 className="mt-4 font-display text-title">{shelf.name}</h2>
                <p className="mt-3 max-w-measure-sm text-body text-fg-subtle">{shelf.blurb}</p>

                <ul className="mt-8 divide-y divide-hairline border-y border-hairline">
                  {shelf.sections.map((section) => (
                    <li key={section.slug}>
                      <Link href={section.href} className="group flex items-center justify-between gap-4 py-3 text-ui text-fg-strong transition-colors hover:text-white">
                        <span className="flex items-center gap-2">
                          {section.label}
                          <ArrowRight className="size-3.5 text-fg-ghost transition-transform duration-300 group-hover:translate-x-0.5 group-hover:text-accent" strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        {section.count > 1 && <span className="font-mono text-mono-sm text-fg-faint tabular-nums">{section.count} 页</span>}
                      </Link>
                    </li>
                  ))}
                </ul>

                <div className="mt-6">
                  <Link href={`/${shelf.slug}`} className={shelf.slug === 'v2' ? 'btn btn-primary' : 'btn btn-ghost'}>
                    阅读 {shelf.name.replace('Pterodactyl ', '')} 文档
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* The paths: each a claim, and the part of the docs that proves it, working */}
        <Section>
          <div className="grid grid-cols-1 lg:grid-cols-[12.5rem_minmax(0,1fr)]">
            <aside className="hidden border-r border-hairline lg:block">
              <RowIndex rows={rows} />
            </aside>

            <div className="min-w-0">
              <PathRow
                id="how-it-works"
                hue={HUES.violet}
                title="Panel 负责管理。"
                quiet="Wings 负责运行。"
                focus={[0.5, 0.2]}
                light={{ mode: 'mesh', seed: 'how-it-works', intensity: 0.5, radius: 1.2 }}
                links={[
                  { label: 'Pterodactyl 的工作原理', href: '/v2/project/how-it-works' },
                  { label: 'Panel 环境要求', href: '/v2/panel/requirements' },
                ]}
                figure={<ArchitectureTour />}
              >
                <p>
                  你的浏览器与 Panel 通信。Panel 与每个节点上的 Wings 通信，玩家则直接连接到他们的游戏服务器。
                </p>
              </PathRow>

              <PathRow
                id="upgrading"
                hue={HUES.amber}
                title="迁移到 2.0，"
                quiet="一步一个脚印。"
                flip
                focus={[0.45, 0.3]}
                light={{ pattern: 'lines', direction: 'up', chaos: 0.25, seed: 'upgrading' }}
                links={[
                  { label: '从 1.x 升级', href: '/v2/upgrading/upgrading-from-v1' },
                  { label: '1.x 有哪些变化', href: '/v2/upgrading/changes-from-v1' },
                  { label: '测试升级', href: '/v2/upgrading/testing-the-upgrade' },
                ]}
                figure={<UpgradeProgress />}
              >
                <p>
                  三个阶段共十二个步骤，从更新 1.x 到保留旧文件。请先在副本上测试升级。
                </p>
              </PathRow>

              <PathRow
                id="extensions"
                hue={HUES.blue}
                title="扩展 Panel"
                quiet="无需分叉。"
                focus={[0.7, 0.4]}
                light={{ mode: 'contour', seed: 'docs-extensions', intensity: 0.75, radius: 1.35 }}
                links={[
                  { label: '扩展', href: '/v2/extensions' },
                  { label: '构建扩展', href: '/v2/extensions/building' },
                  { label: '插槽、页面与列', href: '/v2/extensions/frontend' },
                ]}
                figure={<SlotDemo />}
              >
                <p>
                  扩展通过 Panel 提供的插槽来添加页面、标签页、表格列和 API 路由。
                </p>
              </PathRow>

              <PathRow
                id="troubleshooting"
                hue={HUES.rose}
                title="找到解决办法"
                quiet="按错误来。"
                flip
                focus={[0.5, 0.5]}
                light={{ mode: 'ripple', seed: 'troubleshooting', intensity: 0.6, radius: 1.1 }}
                links={[
                  { label: '2.0 故障排查', href: '/v2/panel/troubleshooting' },
                  { label: '1.x 故障排查', href: '/v1/panel/troubleshooting' },
                ]}
                figure={<TroubleshootingMatcher />}
              >
                <p>
                  针对人们最常遇到的问题的修复方法，从节点无法连接，到控制台一直卡在连接中。
                </p>
              </PathRow>

              <PathRow
                id="api"
                hue={HUES.emerald}
                title="自动化操作"
                quiet="通过 API。"
                focus={[0.6, 0.45]}
                light={{ mode: 'stream', seed: 'api', intensity: 0.6 }}
                links={[
                  { label: '2.0 API 参考', href: '/v2/api' },
                  { label: '1.x API 参考', href: '/v1/api' },
                ]}
                figure={<ApiExchange />}
              >
                <p>
                  Panel 所做的一切都是一次 API 调用。客户端密钥代表用户在其服务器上的身份；应用密钥则用于管理 Panel。参考文档根据 API 自身的规范生成。
                </p>
              </PathRow>
            </div>
          </div>
        </Section>
      </main>

      <SiteFooter current="docs" />
    </div>
  );
}
