'use client';

import Link from 'next/link';
import { Fragment, useDeferredValue, useId, useMemo, useState, type ReactNode } from 'react';
import { useSetup, type Setup } from '../setup';
import { Button, Label, Output, Status, Widget } from '../widget';
import { EXAMPLES, matchProblems, type Match } from './troubleshooting/catalog';

const SHOWN = 4;

/** Turns `code spans` in catalog text into <code>. */
function inline(text: string): ReactNode {
  return text.split(/(`[^`]+`)/g).map((part, i) =>
    part.startsWith('`') && part.endsWith('`') ? (
      <code key={i} className="rounded border border-hairline bg-surface-raised px-1 py-px font-mono text-mono-md text-fg-strong">
        {part.slice(1, -1)}
      </code>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

function panelUrl(setup: Setup): string {
  return setup.domain ? `${setup.ssl ? 'https' : 'http'}://${setup.domain}` : 'https://panel.example.com';
}

/** Fills the reader's values into catalog text. */
function fill(text: string, setup: Setup): string {
  return text.replaceAll('{path}', setup.path).replaceAll('{php}', setup.php).replaceAll('{panel}', panelUrl(setup));
}

function ProblemCard({ match, setup, top }: { match: Match; setup: Setup; top: boolean }) {
  const { problem, score, hits } = match;
  const strong = score >= 3;

  return (
    <article className={`rounded-lg border bg-surface p-4 sm:p-5 ${top ? 'border-hairline-strong' : 'border-hairline'}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Status tone={strong ? 'green' : 'yellow'}>{strong ? '高度匹配' : '可能匹配'}</Status>
        <span className="eyebrow">{problem.where}</span>
      </div>
      <h3 className="mt-2 text-entry text-white">{problem.title}</h3>

      {hits.length > 0 && (
        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-ui-sm text-fg-faint">
          <span>匹配到</span>
          {hits.map((hit) => (
            <span key={hit} className="inline-block max-w-full rounded bg-accent-soft px-1.5 py-0.5 font-mono text-mono-sm leading-snug break-all text-fg-strong">
              {hit}
            </span>
          ))}
        </p>
      )}

      <p className="eyebrow mt-4 mb-1">原因</p>
      <p className="text-note text-fg-muted">{inline(fill(problem.why, setup))}</p>

      <p className="eyebrow mt-4 mb-1">修复方法</p>
      <ol className="list-decimal space-y-1 pl-5 text-note text-fg-muted marker:text-fg-dim">
        {problem.fix.map((step) => (
          <li key={step}>{inline(fill(step, setup))}</li>
        ))}
      </ol>

      {problem.commands && problem.commands.length > 0 && (
        <div className="mt-3">
          <Output>{problem.commands.map((c) => fill(c, setup)).join('\n')}</Output>
        </div>
      )}

      <Link href={problem.link.href} className="mt-3 inline-flex text-ui-sm text-fg-muted underline decoration-fg-dim underline-offset-4 hover:text-white hover:decoration-accent">
        阅读更多：{problem.link.label}
      </Link>
    </article>
  );
}

function NoMatch({ setup }: { setup: Setup }) {
  return (
    <div className="rounded-lg border border-dashed border-hairline-strong p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Status tone="blue">无匹配</Status>
      </div>
      <p className="mt-2 text-note text-fg-muted">
        此列表中没有任何内容与该文本匹配。请收集下面的日志行，删除所有密码或令牌，然后在翼龙中国社区或 QQ 频道求助时一并附上。Panel 日志和 Wings 日志通常会记录真正的错误，就在第一条堆栈信息的上方几行。
      </p>
      <div className="mt-3">
        <Output>
          {[
            '# 今天的 Panel 日志',
            `tail -n 100 ${setup.path}/storage/logs/laravel-$(date +%F).log`,
            '',
            '# Wings 服务日志',
            'journalctl -u wings -n 100 --no-pager',
            '',
            '# 一份 Wings 报告。选择在上传前先审阅。',
            'sudo wings diagnostics',
          ].join('\n')}
        </Output>
      </div>
    </div>
  );
}

export function TroubleshootingMatcher() {
  const setup = useSetup();
  const id = useId();
  const [text, setText] = useState('');
  const [showAll, setShowAll] = useState(false);
  const query = useDeferredValue(text);
  const matches = useMemo(() => matchProblems(query), [query]);
  const shown = showAll ? matches : matches.slice(0, SHOWN);
  const hasInput = query.trim().length >= 2;

  const choose = (value: string) => {
    setText(value);
    setShowAll(false);
  };

  return (
    <Widget
      title="将错误匹配到对应的修复方法"
      actions={
        text ? (
          <Button onClick={() => choose('')}>清除</Button>
        ) : undefined
      }
    >
      <label htmlFor={id} className="eyebrow mb-2 block">
        错误或日志行
      </label>
      <textarea
        id={id}
        value={text}
        onChange={(e) => choose(e.target.value)}
        rows={4}
        spellCheck={false}
        autoComplete="off"
        placeholder="Could not establish a connection to the machine running this server..."
        className="block w-full resize-y rounded-lg border border-hairline bg-black/40 px-3 py-2.5 font-mono text-mono-lg leading-relaxed text-fg-strong placeholder:text-fg-ghost focus:border-accent focus:outline-none"
      />

      <div className="mt-4">
        <Label>常见问题</Label>
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((example) => (
            <button
              key={example.label}
              type="button"
              onClick={() => choose(example.text)}
              aria-pressed={text === example.text}
              className={`rounded-md border px-2.5 py-1 text-ui-sm transition-colors ${
                text === example.text
                  ? 'border-accent bg-accent-soft text-white'
                  : 'border-hairline text-fg-muted hover:border-hairline-strong hover:text-white'
              }`}
            >
              {example.label}
            </button>
          ))}
        </div>
      </div>

      <div className={hasInput ? 'mt-6 border-t border-hairline pt-5' : undefined} aria-live="polite">
        {!hasInput ? null : matches.length === 0 ? (
          <NoMatch setup={setup} />
        ) : (
          <>
            <p className="mb-3 text-ui-sm text-fg-subtle">
              {matches.length} 个已知问题匹配。
            </p>
            <div className="space-y-4">
              {shown.map((match, i) => (
                <ProblemCard key={match.problem.id} match={match} setup={setup} top={i === 0} />
              ))}
            </div>
            {matches.length > SHOWN && (
              <div className="mt-4">
                <Button onClick={() => setShowAll(!showAll)}>{showAll ? '显示更少' : `再显示 ${matches.length - SHOWN} 个`}</Button>
              </div>
            )}
          </>
        )}
      </div>
    </Widget>
  );
}
