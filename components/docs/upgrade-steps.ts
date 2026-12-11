import { useSyncExternalStore } from 'react';
import { createStore } from './store';

/**
 * The steps of Upgrading From 1.x, in the order the page gives them, and the
 * reader's progress through them (saved in this browser). The checklist on
 * that page ticks them; the front page shows how far along the reader is.
 * Each anchor is the id of that step's heading on the page.
 */
export interface UpgradeStep {
  id: string;
  group: 0 | 1 | 2;
  title: string;
  anchor: string;
  /** Filled in with the reader's install directory and PHP version. */
  hint: string;
}

export const STEP_GROUPS = ['升级前', '升级', '升级后'] as const;

export const STEPS: readonly UpgradeStep[] = [
  { id: 'latest-1x', group: 0, title: '更新到最新的 1.x 版本', anchor: 'update-to-the-latest-1x-release', hint: 'Panel 1.12.0 或更高版本' },
  { id: 'intl', group: 0, title: '安装 PHP intl 扩展', anchor: 'install-the-intl-php-extension', hint: 'php8.3-intl' },
  { id: 'billing', group: 0, title: '更新你的计费模块', anchor: 'update-your-billing-module', hint: '没有则可跳过' },
  { id: 'maintenance', group: 1, title: '进入维护模式', anchor: 'enter-maintenance-mode', hint: 'php artisan down' },
  { id: 'backup', group: 1, title: '备份你的 Panel', anchor: 'back-up-your-panel', hint: '数据库、.env、文件' },
  { id: 'download', group: 1, title: '下载 2.0', anchor: 'download-20', hint: '/var/www/pterodactyl-2.0' },
  { id: 'dependencies', group: 1, title: '安装依赖', anchor: 'install-dependencies', hint: '先 Composer，再 npm' },
  { id: 'migrate', group: 1, title: '迁移数据库', anchor: 'migrate-the-database', hint: 'php artisan migrate' },
  { id: 'switch', group: 1, title: '切换到 2.0', anchor: 'switch-to-20', hint: '替换文件，添加 /assets/' },
  { id: 'online', group: 1, title: '退出维护模式', anchor: 'exit-maintenance-mode', hint: 'php artisan up' },
  { id: 'egg-tags', group: 2, title: '检查 Egg 标签', anchor: 'review-egg-tags', hint: '管理 → Eggs' },
  { id: 'keep-1x', group: 2, title: '保留你的 1.x 文件', anchor: 'keep-your-1x-files', hint: '/var/www/pterodactyl-1.x' },
];

export const STEP_IDS = STEPS.map((step) => step.id);
export const NO_STEPS: readonly string[] = [];

export const checklist = createStore<readonly string[]>('pterodactyl-docs:upgrade-checklist', NO_STEPS, (value) =>
  Array.isArray(value) ? STEP_IDS.filter((id) => value.includes(id)) : NO_STEPS,
);

export function useCompletedSteps(): readonly string[] {
  return useSyncExternalStore(checklist.subscribe, checklist.read, checklist.server);
}
