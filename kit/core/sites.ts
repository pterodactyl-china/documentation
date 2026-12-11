// The Pterodactyl sites and the menus of their shared top bar. Every site
// draws its top bar from these lists (kit/react/SiteNav), so a link added here
// shows on all of them and the sites cannot drift apart.
import { HUES } from '../hues';

export type SiteId = 'www' | 'docs' | 'eggs' | 'marketplace';

export const SITES: Record<SiteId, { label: string; origin: string; home: string }> = {
  www: { label: 'pterodactyl.top', origin: 'https://pterodactyl.top', home: '/' },
  docs: { label: '文档', origin: 'https://docs.pterodactyl.top', home: '/' },
  eggs: { label: 'eggs', origin: 'https://eggs.pterodactyl.io', home: '/' },
  marketplace: { label: 'marketplace', origin: 'https://pterodactyl.io', home: '/marketplace' },
};

export const GITHUB_URL = 'https://github.com/pterodactyl-china';
export const DISCORD_URL = 'https://discord.gg/pterodactyl';

/** A path on one of the sites, or (without `site`) a full URL to another service. */
export interface NavLink {
  label: string;
  site?: SiteId;
  href: string;
  /** a section colour, shown as a dot before the label */
  hue?: string;
}

export interface NavGroup {
  title: string;
  /** a status light and its word, for a release line */
  status?: { dot: 'is-running' | 'is-warning'; label: string };
  links: NavLink[];
}

export interface NavMenu {
  id: 'docs' | 'eggs' | 'marketplace' | 'community';
  label: string;
  hue: string;
  /** the site this menu is, so its item shows as current there */
  site?: SiteId;
  /** the large link at the start of the menu */
  feature: NavLink & { text: string; host: string };
  groups: NavGroup[];
}

export const MENUS: NavMenu[] = [
  {
    id: 'docs',
    label: '文档',
    hue: HUES.blue,
    site: 'docs',
    feature: {
      label: '文档',
      text: '安装、运行并扩展 Panel 和 Wings。',
      site: 'docs',
      href: '/',
      host: 'docs.pterodactyl.top',
    },
    groups: [
      {
        title: '2.0',
        status: { dot: 'is-running', label: '稳定版' },
        links: [
          { label: '安装 Panel', site: 'docs', href: '/v2/panel/getting-started' },
          { label: '从 1.x 升级', site: 'docs', href: '/v2/upgrading/upgrading-from-v1' },
          { label: '扩展', site: 'docs', href: '/v2/extensions' },
          { label: 'API 参考', site: 'docs', href: '/v2/api' },
        ],
      },
      {
        title: '1.x',
        status: { dot: 'is-running', label: '旧版本' },
        links: [
          { label: '安装 Panel', site: 'docs', href: '/v1/panel/getting-started' },
          { label: '安装 Wings', site: 'docs', href: '/v1/wings/installing' },
          { label: '故障排查', site: 'docs', href: '/v1/panel/troubleshooting' },
          { label: 'API 参考', site: 'docs', href: '/v1/api' },
        ],
      },
    ],
  },
  {
    id: 'eggs',
    label: 'Eggs',
    hue: HUES.emerald,
    site: 'eggs',
    feature: {
      label: 'Eggs',
      text: 'egg 告诉 Panel 如何安装和启动某一类服务器。',
      site: 'eggs',
      href: '/',
      host: 'eggs.pterodactyl.io',
    },
    groups: [
      {
        title: '浏览',
        links: [
          { label: '游戏', site: 'eggs', href: '/eggs/games', hue: HUES.emerald },
          { label: '应用', site: 'eggs', href: '/eggs/applications', hue: HUES.violet },
          { label: '语言', site: 'eggs', href: '/eggs/generic', hue: HUES.amber },
          { label: '申请 egg', site: 'eggs', href: '/request' },
        ],
      },
      {
        title: '热门',
        links: [
          { label: 'Minecraft: Paper', site: 'eggs', href: '/egg/games-paper' },
          { label: 'Counter-Strike 2', site: 'eggs', href: '/egg/games-counter-strike-2' },
          { label: 'Valheim', site: 'eggs', href: '/egg/games-valheim' },
          { label: 'Palworld', site: 'eggs', href: '/egg/games-palworld' },
        ],
      },
    ],
  },
  {
    id: 'marketplace',
    label: '市场',
    hue: HUES.violet,
    site: 'marketplace',
    feature: {
      label: '市场',
      text: '为 Panel 添加功能的扩展。',
      site: 'marketplace',
      href: '/marketplace',
      host: 'pterodactyl.io/marketplace',
    },
    groups: [
      {
        title: 'Panel 2.0',
        status: { dot: 'is-running', label: '稳定版' },
        links: [
          { label: '全部扩展', site: 'marketplace', href: '/marketplace' },
          { label: '免费扩展', site: 'marketplace', href: '/marketplace?price=free' },
          { label: '你的购买', site: 'marketplace', href: '/marketplace?view=purchases' },
        ],
      },
      {
        title: '指南',
        links: [
          { label: '安装扩展', site: 'docs', href: '/v2/extensions' },
          { label: '构建扩展', site: 'docs', href: '/v2/extensions/building' },
          { label: '扩展参考', site: 'docs', href: '/v2/extensions/reference' },
        ],
      },
    ],
  },
  {
    id: 'community',
    label: '社区',
    hue: HUES.amber,
    feature: {
      label: '翼龙中国社区',
      text: '在翼龙中国社区提问、交流与互助。',
      href: 'https://bbs.pterodactyl.top/',
      host: 'bbs.pterodactyl.top',
    },
    groups: [
      {
        title: '代码',
        links: [
          { label: 'Panel', href: 'https://github.com/pterodactyl-china/panel' },
          { label: 'Wings', href: 'https://github.com/pterodactyl-china/wings' },
          { label: '所有仓库', href: GITHUB_URL },
          { label: '报告安全问题', href: 'https://github.com/pterodactyl-china/panel/security' },
        ],
      },
      {
        title: '交流',
        links: [
          { label: '翼龙中国社区', href: 'https://bbs.pterodactyl.top/' },
          { label: 'QQ 频道', href: 'https://pd.qq.com/s/6zt1zz145' },
        ],
      },
      {
        title: '项目',
        links: [
          { label: '关于 Pterodactyl-China', site: 'docs', href: '/v2/project/about' },
          { label: '社区规范', site: 'docs', href: '/v2/project/community' },
          { label: '爱发电', href: 'https://afdian.tv/a/vlssu' },
        ],
      },
    ],
  },
];

/** A link's address as seen from `from`: a path on the same origin, a full URL otherwise. */
export function resolveHref(link: Pick<NavLink, 'site' | 'href'>, from: SiteId): string {
  if (!link.site) return link.href;
  const origin = SITES[link.site].origin;
  return origin === SITES[from].origin ? link.href : origin + link.href;
}
