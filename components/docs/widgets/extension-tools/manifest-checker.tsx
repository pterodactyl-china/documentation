'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { Button, Label, Output, Status, Widget } from '../../widget';
import { checkManifest, type CheckResult, type Stage } from './manifest-rules';

/** The Server Notes manifest from Building Extensions, with the ui.prefix that p:extension:make adds. */
const EXAMPLE = `{
    "$schema": "./node_modules/@pterodactyl/sdk/manifest.schema.json",
    "id": "server-notes",
    "name": "Server Notes",
    "version": "1.0.0",
    "requires": {
        "panel": "^2.0.0-dev",
        "sdk": "^2.0",
        "php": "^8.3"
    },
    "description": "Keep shared notes on each server.",
    "provider": "ServerNotes\\\\ServerNotesProvider",
    "autoload": {
        "ServerNotes\\\\": "src"
    },
    "ui": {
        "entry": "dist/client.js",
        "mode": "native",
        "prefix": "sn",
        "screens": [
            {
                "id": "notes",
                "area": "server",
                "path": "notes",
                "nav": { "label": "Notes" }
            }
        ]
    }
}
`;

const ACCOUNT_SCREEN = `,
            {
                "id": "logs",
                "area": "account",
                "path": "logs/$date",
                "nav": { "label": "Logs" },
                "permission": ["file.read"]
            }
        ]`;

const PRESETS: ReadonlyArray<{ key: string; label: string; apply: (source: string) => string }> = [
  { key: 'id', label: '错误的 id', apply: (source) => source.replace('"id": "server-notes"', '"id": "Server Notes"') },
  { key: 'prefix', label: '缺少 Tailwind 前缀', apply: (source) => source.replace('        "prefix": "sn",\n', '') },
  { key: 'screen', label: '错误的页面', apply: (source) => source.replace(/\n {12}\}\n {8}\]/, `\n            }${ACCOUNT_SCREEN}`) },
  { key: 'core', label: '核心路径', apply: (source) => source.replace('"path": "notes"', '"path": "files"') },
  { key: 'constraint', label: 'Ruby 风格约束', apply: (source) => source.replace('"panel": "^2.0.0-dev"', '"panel": "~>2.0"') },
];

const GROUPS = ['文件', '结构', '版本', '页面', '路由', '标识', '自动加载', '前端', '后端', '兼容性'];

const STAGE_TAG: Record<Stage, string | null> = {
  read: null,
  discover: '发现阶段',
  enable: '启用时',
  build: '构建检查',
  browser: '在浏览器中',
};

const TONE = { pass: 'green', fail: 'red', warn: 'yellow', skip: 'blue' } as const;
const WORD = { pass: '通过', fail: '失败', warn: '警告', skip: '不适用' } as const;

function VersionInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="flex min-w-0 flex-1 items-center gap-2 text-ui-sm text-fg-subtle">
      <span className="shrink-0">{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
        autoComplete="off"
        className="w-full min-w-0 rounded-md border border-hairline bg-surface px-2 py-1 font-mono text-mono-md text-fg-strong focus:border-accent focus:outline-none"
      />
    </label>
  );
}

function Row({ result, reported }: { result: CheckResult; reported: boolean }) {
  const stage = STAGE_TAG[result.stage];
  const problem = result.status === 'fail' || result.status === 'warn';
  return (
    <li
      title={result.source}
      className={`flex items-start gap-2 border-b border-hairline px-2.5 py-1.5 leading-snug last:border-b-0 ${reported ? 'bg-red/5' : ''} ${result.status === 'skip' ? 'opacity-60' : ''}`}
    >
      <span className="flex w-10 shrink-0 leading-4">
        <Status tone={TONE[result.status]}>{WORD[result.status]}</Status>
      </span>
      <div className="min-w-0 flex-1 leading-snug">
        <code className="mr-2 break-all font-mono text-mono-md text-fg-strong">{result.path}</code>
        <span className="text-note text-fg-subtle">{result.label}</span>
        {stage && <span className="ml-2 whitespace-nowrap rounded border border-hairline px-1 font-mono text-mono-xs text-fg-faint">{stage}</span>}
        {reported && <span className="ml-2 whitespace-nowrap rounded bg-red/10 px-1 font-mono text-mono-xs text-red">已报告</span>}
        {result.message && (
          <p className={`mt-1 break-words font-mono text-mono-sm ${result.status === 'warn' ? 'text-yellow' : 'text-red'}`}>{result.message}</p>
        )}
        {result.note && <p className="mt-0.5 text-mono-sm text-fg-faint">{result.note}</p>}
        {problem && <p className="mt-0.5 font-mono text-mono-xs text-fg-dim">{result.source}</p>}
      </div>
    </li>
  );
}

function Group({ name, rows, open, onToggle, reportedKey }: { name: string; rows: CheckResult[]; open: boolean; onToggle: () => void; reportedKey?: string }) {
  const [showSkipped, setShowSkipped] = useState(false);
  const tally = (status: CheckResult['status']) => rows.filter((row) => row.status === status).length;
  const [fail, warn, pass, skip] = [tally('fail'), tally('warn'), tally('pass'), tally('skip')];
  const shown = rows.filter((row) => showSkipped || row.status !== 'skip');
  return (
    <section className="overflow-hidden rounded-lg border border-hairline bg-surface">
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full flex-wrap items-center gap-2 px-3 py-2 text-left hover:bg-surface-raised">
        <span className="eyebrow">{name}</span>
        <span className="ml-auto flex flex-wrap items-center gap-1">
          {fail > 0 && <Status tone="red">{fail} 个失败</Status>}
          {warn > 0 && <Status tone="yellow">{warn} 个警告</Status>}
          {pass > 0 && <Status tone="green">{pass} 个通过</Status>}
          {skip > 0 && <span className="font-mono text-mono-sm text-fg-faint">{skip} 个不适用</span>}
          <span aria-hidden className="w-3 text-center font-mono text-mono-md text-fg-subtle">
            {open ? '−' : '+'}
          </span>
        </span>
      </button>
      {open && (
        <div className="border-t border-hairline">
          {shown.length > 0 && (
            <ul>
              {shown.map((row) => (
                <Row key={row.key} result={row} reported={reportedKey === row.key} />
              ))}
            </ul>
          )}
          {skip > 0 && (
            <button
              type="button"
              onClick={() => setShowSkipped(!showSkipped)}
              className="w-full border-t border-hairline px-3 py-1.5 text-left font-mono text-mono-sm text-fg-faint first:border-t-0 hover:text-fg-strong"
            >
              {showSkipped ? '隐藏' : '显示'} {skip} 个此处不适用的检查
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function Verdict({ children, tone, title }: { children?: ReactNode; tone: 'green' | 'red'; title: string }) {
  return (
    <div className={`rounded-lg border p-3 ${tone === 'red' ? 'border-red/30 bg-red/5' : 'border-green/30 bg-green/5'}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Status tone={tone}>{tone === 'red' ? '已拒绝' : '已接受'}</Status>
        <span className="text-note text-fg-strong">{title}</span>
      </div>
      {children}
    </div>
  );
}

export function ManifestChecker() {
  const [source, setSource] = useState(EXAMPLE);
  const [preset, setPreset] = useState<string | null>(null);
  const [directory, setDirectory] = useState('server-notes');
  const [panel, setPanel] = useState('2.0.0');
  const [sdk, setSdk] = useState('2.0.0');
  const [php, setPhp] = useState('8.3.0');
  /** Groups the reader flipped from their default: open with problems, closed without. */
  const [flipped, setFlipped] = useState<ReadonlySet<string>>(new Set());

  const report = useMemo(
    () => checkManifest(source, { directory: directory.trim() || 'server-notes', installed: { panel, sdk, php } }),
    [source, directory, panel, sdk, php]
  );

  const groups = GROUPS.map((name) => {
    const rows = report.results.filter((result) => result.group === name);
    const problems = rows.some((row) => row.status === 'fail' || row.status === 'warn');
    return { name, rows, open: problems !== flipped.has(name), problems };
  }).filter((group) => group.rows.length > 0);
  const allOpen = groups.every((group) => group.open);
  const toggle = (name: string) => {
    const next = new Set(flipped);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    setFlipped(next);
  };
  const setAll = (open: boolean) => setFlipped(new Set(groups.filter((group) => group.problems !== open).map((group) => group.name)));

  const applicable = report.results.filter((result) => result.status !== 'skip');
  const passing = applicable.filter((result) => result.status === 'pass').length;
  const later = report.rejection ? [] : report.results.filter((result) => result.stage !== 'read' && result.stage !== 'discover' && result.status !== 'pass' && result.status !== 'skip');

  const applyPreset = (key: string | null) => {
    setPreset(key);
    const chosen = PRESETS.find((item) => item.key === key);
    setSource(chosen ? chosen.apply(EXAMPLE) : EXAMPLE);
    setDirectory('server-notes');
    setFlipped(new Set());
  };

  return (
    <Widget title="检查 manifest">
      <div className="flex flex-wrap items-center gap-2">
        <span className="eyebrow mr-1">制造问题</span>
        {PRESETS.map((item) => (
          <Button key={item.key} primary={preset === item.key} onClick={() => applyPreset(item.key)}>
            {item.label}
          </Button>
        ))}
        <Button onClick={() => applyPreset(null)} disabled={source === EXAMPLE && directory === 'server-notes'}>
          重置
        </Button>
      </div>

      <div className="@container mt-4">
        <div className="grid gap-5 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-3">
            <label className="flex items-center gap-2 text-ui-sm text-fg-subtle">
              <span className="shrink-0 font-mono text-mono-md">extensions/</span>
              <input
                value={directory}
                onChange={(event) => setDirectory(event.target.value)}
                spellCheck={false}
                autoComplete="off"
                aria-label="目录名"
                className="w-full min-w-0 rounded-md border border-hairline bg-surface px-2 py-1 font-mono text-mono-md text-fg-strong focus:border-accent focus:outline-none"
              />
              <span className="shrink-0 font-mono text-mono-md">/extension.json</span>
            </label>
            <textarea
              value={source}
              onChange={(event) => {
                setSource(event.target.value);
                setPreset(null);
              }}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              wrap="off"
              rows={24}
              aria-label="extension.json"
              className="block w-full resize-y overflow-auto rounded-lg border border-hairline bg-black p-3 font-mono text-mono-md leading-relaxed text-fg-strong focus:border-accent focus:outline-none"
            />
          </div>

          <div className="min-w-0 space-y-3">
            {report.rejection ? (
              <Verdict tone="red" title="Panel 在第一个失败处停止并报告：">
                <div className="mt-2">
                  <Output>{report.rejection.message}</Output>
                </div>
                <p className="mt-1.5 font-mono text-mono-sm text-fg-faint">
                  {report.rejection.path} · {report.rejection.source}
                </p>
              </Verdict>
            ) : (
              <Verdict tone="green" title="Panel 顺利读取此 manifest，没有报错。">
                {later.length > 0 && (
                  <ul className="mt-2 space-y-1.5">
                    {later.map((result) => (
                      <li key={result.key} className="flex items-start gap-2">
                        <Status tone={TONE[result.status]}>{STAGE_TAG[result.stage]}</Status>
                        <span className="min-w-0 break-words font-mono text-mono-sm text-fg-muted">{result.message}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Verdict>
            )}

            <div className="rounded-lg border border-hairline p-3">
              <Label>已安装版本</Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <VersionInput label="Panel" value={panel} onChange={setPanel} />
                <VersionInput label="SDK" value={sdk} onChange={setSdk} />
                <VersionInput label="PHP" value={php} onChange={setPhp} />
              </div>
              <p className="mt-1.5 text-mono-sm text-fg-faint">
                启用时会根据这些版本检查 requires.panel、requires.sdk 和 requires.php。Canary 构建会报告 Panel 2.0.0-dev；此
                Panel 的 SDK 为 2.0.0。
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-note text-fg-subtle">
                {passing} / {applicable.length} 项检查通过。有问题的分组会自动展开。
              </p>
              <button
                type="button"
                onClick={() => setAll(!allOpen)}
                className="text-ui-sm text-fg-muted underline decoration-fg-dim underline-offset-2 hover:text-white hover:decoration-accent"
              >
                {allOpen ? '全部折叠' : '全部展开'}
              </button>
            </div>

            <div className="space-y-2">
              {groups.map((group) => (
                <Group
                  key={group.name}
                  name={group.name}
                  rows={group.rows}
                  open={group.open}
                  onToggle={() => toggle(group.name)}
                  reportedKey={report.rejection?.key}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </Widget>
  );
}
