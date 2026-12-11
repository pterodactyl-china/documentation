'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { applySetup, useSetup } from '../setup';
import { createStore } from '../store';
import { checklist, NO_STEPS, STEP_GROUPS, STEP_IDS, STEPS, useCompletedSteps } from '../upgrade-steps';
import { Button, Label, Segmented, Status, Widget } from '../widget';

/* ==================================================================== *
 * Shared pieces
 * ==================================================================== */

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-3"
      aria-hidden="true"
    >
      <path d="M3.5 8.5l3 3 6-7" />
    </svg>
  );
}

/** The visible box of a checkbox. Place it right after an `sr-only peer` input. */
function Box({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-4 shrink-0 items-center justify-center rounded border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent ${
        checked ? 'border-accent bg-accent-soft text-accent' : 'border-hairline-strong bg-surface text-transparent'
      }`}
    >
      <CheckIcon />
    </span>
  );
}

function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const percent = max === 0 ? 0 : Math.round((value / max) * 100);

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className="h-1.5 overflow-hidden rounded-full bg-surface-raised"
    >
      <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${percent}%` }} />
    </div>
  );
}

const linkClass = 'text-white underline decoration-fg-dim underline-offset-4 hover:decoration-accent';

/* ==================================================================== *
 * Upgrade checklist
 *
 * The steps of Upgrading From 1.x, in the order the page gives them.
 * Each anchor is the id of that step's heading on the page.
 * ==================================================================== */

function setStep(id: string, done: boolean): void {
  const current = new Set(checklist.read());
  if (done) current.add(id);
  else current.delete(id);
  checklist.write(STEP_IDS.filter((stepId) => current.has(stepId)));
}

/**
 * A checklist of the upgrade's steps with a progress bar. Progress is saved in
 * this browser. Once the reader scrolls past it, a small bar at the bottom of
 * the window keeps the progress and the next step in view.
 */
export function UpgradeChecklist() {
  const setup = useSetup();
  const completed = useCompletedSteps();
  const done = new Set(completed);
  const next = STEPS.find((step) => !done.has(step.id));

  const frame = useRef<HTMLDivElement>(null);
  const [scrolledPast, setScrolledPast] = useState(false);

  useEffect(() => {
    const node = frame.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(([entry]) => {
      setScrolledPast(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(node);

    return () => observer.disconnect();
  }, []);

  return (
    <div ref={frame} id="upgrade-checklist" className="scroll-mt-24">
      <Widget
        title="升级清单"
        actions={
          <Button onClick={() => checklist.write(NO_STEPS)} disabled={done.size === 0}>
            重置
          </Button>
        }
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-note text-fg-subtle" aria-live="polite">
            <span className="font-mono text-mono-lg text-white">{done.size}</span> / {STEPS.length} 步已完成
          </p>
          {next ? (
            <p className="min-w-0 truncate text-note text-fg-subtle">
              下一步：{' '}
              <a href={`#${next.anchor}`} className={linkClass}>
                {next.title}
              </a>
            </p>
          ) : (
            <Status tone="green">全部步骤已完成</Status>
          )}
        </div>
        <div className="mt-3">
          <ProgressBar value={done.size} max={STEPS.length} label="升级进度" />
        </div>

        <div className="mt-5 space-y-4">
          {STEP_GROUPS.map((group, index) => (
            <div key={group}>
              <Label>{group}</Label>
              <ul className="-mx-2">
                {STEPS.filter((step) => step.group === index).map((step) => {
                  const checked = done.has(step.id);
                  return (
                    <li key={step.id} className="flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface">
                      <label className="-m-1 flex cursor-pointer items-center p-1">
                        <input
                          type="checkbox"
                          className="peer sr-only"
                          checked={checked}
                          onChange={(event) => setStep(step.id, event.target.checked)}
                          aria-label={`${step.title}：已完成`}
                        />
                        <Box checked={checked} />
                      </label>
                      <a
                        href={`#${step.anchor}`}
                        className={`min-w-0 flex-1 truncate text-note transition-colors ${
                          checked ? 'text-fg-faint line-through decoration-fg-dim' : 'text-fg-strong hover:text-white'
                        }`}
                      >
                        {step.title}
                      </a>
                      {step === next && <span className="shrink-0 font-mono text-mono-xs uppercase tracking-wider text-accent">下一步</span>}
                      <span className="hidden max-w-[45%] shrink-0 truncate font-mono text-mono-sm text-fg-faint sm:block">
                        {applySetup(step.hint, setup)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </Widget>

      {scrolledPast && next && done.size > 0 && (
        <div className="not-prose pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
          <div className="pointer-events-auto flex max-w-full items-center gap-3 rounded-full border border-hairline-strong bg-surface-raised-flat py-2 pr-4 pl-3 shadow-lg">
            <a href="#upgrade-checklist" className="flex shrink-0 items-center gap-2" aria-label="返回升级清单">
              <span className="font-mono text-mono-md text-fg-strong">
                {done.size}/{STEPS.length}
              </span>
              <span className="block w-12">
                <ProgressBar value={done.size} max={STEPS.length} label="升级进度" />
              </span>
            </a>
            <span className="min-w-0 truncate text-ui-sm text-fg-subtle">
              下一步：{' '}
              <a href={`#${next.anchor}`} className="text-white hover:underline">
                {next.title}
              </a>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Ticks one step of the upgrade checklist from inside its section, so the
 * reader does not have to scroll back up. `step` is a checklist step id.
 */
export function StepDone({ step }: { step: string }) {
  const completed = useCompletedSteps();
  const item = STEPS.find((candidate) => candidate.id === step);
  if (!item) return null;

  const checked = completed.includes(item.id);
  const next = STEPS.find((candidate) => !completed.includes(candidate.id));

  return (
    <div className="not-prose my-6 flex flex-wrap items-center gap-x-3 gap-y-2">
      <label
        className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-ui-sm transition-colors ${
          checked ? 'border-accent/40 bg-accent-soft text-fg-strong' : 'border-hairline text-fg-muted hover:border-hairline-strong hover:text-white'
        }`}
      >
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={(event) => setStep(item.id, event.target.checked)} />
        <Box checked={checked} />
        {checked ? '步骤已完成' : '标记此步骤为已完成'}
      </label>
      <span className="font-mono text-mono-sm text-fg-faint" aria-live="polite">
        {completed.length} / {STEPS.length} 步已完成
      </span>
      {checked && next && (
        <span className="text-ui-sm text-fg-subtle">
          下一步：{' '}
          <a href={`#${next.anchor}`} className={linkClass}>
            {next.title}
          </a>
        </span>
      )}
      {checked && !next && <Status tone="green">全部步骤已完成</Status>}
    </div>
  );
}

/* ==================================================================== *
 * Impact index
 *
 * The changes on Changes From 1.x, grouped by likelihood of impact. A few
 * questions about the reader's Panel mark the ones that apply. Each anchor
 * is the id of that change's heading on the page.
 * ==================================================================== */

type Impact = 'high' | 'medium' | 'low';
type Install = 'native' | 'docker';
type Factor = 'api' | 'eggs' | 'modified' | 'database';

interface Answers {
  install: Install;
  factors: readonly Factor[];
}

const FACTORS: ReadonlyArray<{ id: Factor; label: string }> = [
  { id: 'api', label: '我使用计费模块或 Application API' },
  { id: 'eggs', label: '我有自定义 egg 或 nest' },
  { id: 'modified', label: '我修改过 Panel 文件，例如主题、插件或代码' },
  { id: 'database', label: '我的数据库版本低于 MariaDB 10.11 或 MySQL 8' },
];

const FACTOR_IDS = FACTORS.map((factor) => factor.id);

interface Change {
  anchor: string;
  impact: Impact;
  title: string;
  /** What to do about it. Filled in with the reader's PHP version. */
  action: string;
  applies: (answers: Answers) => boolean;
}

const native = (answers: Answers) => answers.install === 'native';
const has = (factor: Factor) => (answers: Answers) => answers.factors.includes(factor);

const CHANGES: readonly Change[] = [
  {
    anchor: 'php-83-and-the-intl-extension',
    impact: 'high',
    title: 'PHP 8.3 与 intl 扩展',
    action: '升级前先安装 php8.3-intl。',
    applies: native,
  },
  {
    anchor: 'upgrading-with-pupgrade',
    impact: 'high',
    title: '使用 p:upgrade 升级',
    action: '改为在新目录中安装 2.0。',
    applies: native,
  },
  {
    anchor: 'nest-endpoints-removed-from-the-application-api',
    impact: 'high',
    title: 'Application API 中移除了 nest 端点',
    action: '升级前先更新你的计费模块。',
    applies: has('api'),
  },
  {
    anchor: 'the-assets-web-server-block',
    impact: 'medium',
    title: '/assets/ Web 服务器配置块',
    action: '将配置块添加到你的 Web 服务器配置中。',
    applies: native,
  },
  {
    anchor: 'nests-are-replaced-by-tags',
    impact: 'medium',
    title: 'Nest 被标签取代',
    action: '升级后检查你的 egg 上的标签。',
    applies: has('eggs'),
  },
  {
    anchor: 'changes-to-1x-panel-files',
    impact: 'medium',
    title: '1.x 面板文件的变更',
    action: '将它们重构为主题或扩展。',
    applies: has('modified'),
  },
  {
    anchor: 'database-versions',
    impact: 'medium',
    title: '数据库版本',
    action: '先升级你的数据库服务器。',
    applies: has('database'),
  },
  {
    anchor: 'admin-api',
    impact: 'low',
    title: '管理 API',
    action: '无需更改。Client API 和 Application API 路径保持不变。',
    applies: has('api'),
  },
  {
    anchor: 'building-the-frontend',
    impact: 'low',
    title: '构建前端',
    action: '仅当你从源码构建时：使用 npm 和 Node.js 22.12 或更高版本。',
    applies: has('modified'),
  },
  {
    anchor: 'docker-image',
    impact: 'low',
    title: 'Docker 镜像',
    action: '在每次部署时自行运行数据库迁移。',
    applies: (answers) => answers.install === 'docker',
  },
];

const IMPACTS: ReadonlyArray<{ id: Impact; label: string; tone: 'red' | 'yellow' | 'blue' }> = [
  { id: 'high', label: '高', tone: 'red' },
  { id: 'medium', label: '中', tone: 'yellow' },
  { id: 'low', label: '低', tone: 'blue' },
];

const DEFAULT_ANSWERS: Answers = { install: 'native', factors: [] };

const answersStore = createStore<Answers>('pterodactyl-docs:impact-index', DEFAULT_ANSWERS, (value) => {
  const input = (typeof value === 'object' && value !== null ? value : {}) as Partial<Record<keyof Answers, unknown>>;
  const factors = Array.isArray(input.factors) ? input.factors : [];

  return {
    install: input.install === 'docker' ? 'docker' : 'native',
    factors: FACTOR_IDS.filter((id) => factors.includes(id)),
  };
});

function useAnswers(): Answers {
  return useSyncExternalStore(answersStore.subscribe, answersStore.read, answersStore.server);
}

function toggleFactor(factor: Factor, on: boolean): void {
  const current = answersStore.read();
  const factors = new Set(current.factors);
  if (on) factors.add(factor);
  else factors.delete(factor);
  answersStore.write({ ...current, factors: FACTOR_IDS.filter((id) => factors.has(id)) });
}

/**
 * The 1.x to 2.0 changes by likelihood of impact, with a few questions that
 * mark the changes that apply to the reader's Panel. `page` is the path of
 * Changes From 1.x when the index is placed on another page.
 */
export function ImpactIndex({ page = '' }: { page?: string }) {
  const setup = useSetup();
  const answers = useAnswers();
  const applying = CHANGES.filter((change) => change.applies(answers));

  return (
    <Widget
      title="这是否影响你？"
      actions={
        <Button onClick={() => answersStore.write(DEFAULT_ANSWERS)} disabled={answers.install === 'native' && answers.factors.length === 0}>
          重置
        </Button>
      }
    >
      <div className="space-y-5">
        <div>
          <Label>你如何运行 Panel</Label>
          <Segmented<Install>
            label="你如何运行 Panel"
            value={answers.install}
            onChange={(install) => answersStore.write({ ...answers, install })}
            options={[
              { value: 'native', label: '原生安装' },
              { value: 'docker', label: 'Docker 镜像' },
            ]}
          />
        </div>

        <div>
          <Label>关于你的 Panel</Label>
          <div className="grid gap-2 sm:grid-cols-2">
            {FACTORS.map((factor) => {
              const checked = answers.factors.includes(factor.id);
              return (
                <label
                  key={factor.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 text-note transition-colors ${
                    checked ? 'border-accent/40 bg-accent-soft text-fg-strong' : 'border-hairline text-fg-muted hover:border-hairline-strong hover:text-fg-strong'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="peer sr-only"
                    checked={checked}
                    onChange={(event) => toggleFactor(factor.id, event.target.checked)}
                  />
                  <span className="mt-0.5">
                    <Box checked={checked} />
                  </span>
                  {factor.label}
                </label>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-6 border-t border-hairline pt-5">
        <p className="text-note text-fg-subtle" aria-live="polite">
          <span className="text-title text-white">{applying.length}</span> / {CHANGES.length} 项变更适用于你
        </p>

        {answers.install === 'docker' && (
          <p className="mt-2 text-note text-fg-subtle">
            将 1.x 数据库迁移到 2.0 Docker 镜像尚未经过测试。请参阅{' '}
            <a href="/v2/panel/docker" className={linkClass}>
              Docker 部署
            </a>
            。
          </p>
        )}

        <div className="mt-4 space-y-5">
          {IMPACTS.map((impact) => {
            const changes = CHANGES.filter((change) => change.impact === impact.id);
            const count = changes.filter((change) => change.applies(answers)).length;

            return (
              <div key={impact.id}>
                <div className="mb-1.5 flex items-center gap-2">
                  <Status tone={impact.tone}>{impact.label}</Status>
                  <span className="text-ui-sm text-fg-faint">
                    {count} / {changes.length} 项适用
                  </span>
                </div>
                <ul className="-mx-3">
                  {changes.map((change) => {
                    const applies = change.applies(answers);
                    return (
                      <li key={change.anchor}>
                        <a
                          href={`${page}#${change.anchor}`}
                          className="flex items-start gap-3 rounded-lg px-3 py-2 transition-colors hover:bg-surface-raised"
                        >
                          <span
                            aria-hidden="true"
                            className={`mt-[0.4rem] size-2 shrink-0 rounded-full ${applies ? 'bg-accent' : 'border border-fg-dim'}`}
                          />
                          <span className="min-w-0 flex-1">
                            <span className={`block text-note ${applies ? 'text-white' : 'text-fg-faint'}`}>{change.title}</span>
                            {applies && <span className="block text-ui-sm text-fg-subtle">{applySetup(change.action, setup)}</span>}
                          </span>
                          {applies ? (
                            <span className="shrink-0 font-mono text-mono-sm text-accent">适用</span>
                          ) : (
                            <span className="sr-only">不适用</span>
                          )}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>

        <p className="mt-5 border-t border-hairline pt-4 text-note text-fg-subtle">
          在我们的测试安装中，数据库迁移耗时不到十秒。要了解你自己的升级需要多久，请先在 Panel 的副本上计时试运行一次。请参阅{' '}
          <a href="/v2/upgrading/testing-the-upgrade" className={linkClass}>
            测试升级
          </a>
          。
        </p>
      </div>
    </Widget>
  );
}
