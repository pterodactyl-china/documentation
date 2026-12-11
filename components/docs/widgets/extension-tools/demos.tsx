'use client';

import { useState } from 'react';
import { AlertTriangle, Cpu, FileText, HardDrive, MemoryStick, NotebookPen, Server as ServerIcon, Terminal } from 'lucide-react';
import { Segmented, Widget } from '../../widget';
import { Code, GreyBox, PanelButton, PanelFrame, SlotRegion, Stat, Toggle } from './mini-panel';
import { CONTRACTS, slotContract, slotSnippet, type SlotName } from './slot-catalog';

const NOTE = '每周日 04:00 重启。\n白名单申请请发到 #support。\n备份保留 14 天。';

const NOTE_PREVIEW = `slots.register('server.console.before', NotePreview);`;

/* ------------------------------------------------------------------ */
/* Slots                                                              */
/* ------------------------------------------------------------------ */

const CONSOLE_SLOTS = ['server.console.before', 'server.console.power.before', 'server.console.power.after', 'server.console.after'] as const;

/** The console page with its four slots. Installing Server Notes fills the one above the console. */
export function SlotDemo() {
  const [installed, setInstalled] = useState(false);
  const [selected, setSelected] = useState<SlotName>('server.console.before');
  const select = (id: string) => setSelected(id as SlotName);
  const contract = CONTRACTS[slotContract(selected)];
  const usesNotes = installed && selected === 'server.console.before';

  return (
    <Widget
      title="插槽"
      actions={<Toggle label="已安装 Server Notes" checked={installed} onChange={setInstalled} />}
    >
      <PanelFrame>
        <SlotRegion id="server.console.before" selected={selected === 'server.console.before'} onSelect={select}>
          {installed && (
            <GreyBox icon={NotebookPen} title="服务器备注">
              <p className="whitespace-pre-line">{NOTE}</p>
            </GreyBox>
          )}
        </SlotRegion>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-ui font-semibold text-white">Survival SMP</p>
            <p className="font-mono text-mono-sm text-fg-faint">play.example.com:25565</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <SlotRegion id="server.console.power.before" inline selected={selected === 'server.console.power.before'} onSelect={select} />
            <PanelButton tone="green">启动</PanelButton>
            <PanelButton>重启</PanelButton>
            <PanelButton tone="red">停止</PanelButton>
            <SlotRegion id="server.console.power.after" inline selected={selected === 'server.console.power.after'} onSelect={select} />
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_10rem]">
          <div className="rounded-md border border-hairline bg-black/30 p-3 font-mono text-mono-sm leading-relaxed text-fg-muted">
            <p>[04:00:01 INFO]: Starting minecraft server version 26.3</p>
            <p>[04:00:03 INFO]: Preparing level &quot;world&quot;</p>
            <p>[04:00:09 INFO]: Done (6.2s)! For help, type &quot;help&quot;</p>
            <p className="text-fg-faint">&gt; _</p>
          </div>
          <div className="grid gap-2">
            <Stat icon={Cpu} label="CPU" value="41 %" />
            <Stat icon={MemoryStick} label="内存" value="3.3 GiB" />
            <Stat icon={HardDrive} label="磁盘" value="8.6 GiB" />
          </div>
        </div>

        <SlotRegion id="server.console.after" selected={selected === 'server.console.after'} onSelect={select} />
      </PanelFrame>

      <div className="mt-4 space-y-3">
        <p className="text-note text-fg-muted">
          <code className="font-mono text-mono-md text-white">{selected}</code> 接收 <code className="font-mono text-mono-md text-fg-strong">{contract.props}</code>。{' '}
          {contract.summary}
        </p>
        <Code code={usesNotes ? NOTE_PREVIEW : slotSnippet(selected)} />
      </div>
    </Widget>
  );
}

/* ------------------------------------------------------------------ */
/* Screens                                                            */
/* ------------------------------------------------------------------ */

const CORE_TABS = ['控制台', '文件', '数据库', '计划任务', '用户', '备份', '网络', '启动', '设置'];

/** A server's navigation. A declared screen needs both its registration and a nav label to get a tab. */
export function ScreenDemo() {
  const [registered, setRegistered] = useState(true);
  const [label, setLabel] = useState(true);
  const [tab, setTab] = useState('控制台');
  const showTab = registered && label;
  const current = tab === 'Notes' && !showTab ? '控制台' : tab;

  const manifest = JSON.stringify({ id: 'notes', area: 'server', path: 'notes', ...(label ? { nav: { label: 'Notes' } } : {}) }, null, 4);
  const setup = registered ? "screens.register('notes', () => import('./screens/NotesScreen'));" : '// screens.register is missing';

  return (
    <Widget
      title="页面"
      actions={
        <div className="flex flex-wrap gap-4">
          <Toggle label="已在 setup 中注册" checked={registered} onChange={setRegistered} />
          <Toggle label="导航标签" checked={label} onChange={setLabel} />
        </div>
      }
    >
      <PanelFrame
        nav={
          registered ? (
            <div className="flex gap-1 overflow-x-auto border-b border-hairline px-2">
              {[...CORE_TABS, ...(showTab ? ['Notes'] : [])].map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setTab(name)}
                  className={`flex shrink-0 items-center gap-1.5 border-b-2 px-2 py-2 text-ui-sm transition-colors ${
                    current === name ? 'border-accent text-white' : 'border-transparent text-fg-subtle hover:text-fg-strong'
                  } ${name === 'Notes' ? 'rounded-t-sm bg-accent-soft' : ''}`}
                >
                  {name === 'Notes' && <NotebookPen aria-hidden className="size-3.5" strokeWidth={1.75} />}
                  {name}
                </button>
              ))}
            </div>
          ) : undefined
        }
      >
        {!registered ? (
          <div className="flex items-start gap-2 rounded-md border border-red/30 bg-red/10 p-3 text-note text-fg-strong">
            <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-red" strokeWidth={1.75} />
            <span>Panel 不会加载该扩展：页面 &quot;notes&quot; 已在 extension.json 中声明，但未在 setup 中注册。</span>
          </div>
        ) : current === 'Notes' ? (
          <GreyBox icon={NotebookPen} title="备注">
            <p className="whitespace-pre-line">{NOTE}</p>
          </GreyBox>
        ) : (
          <div className="rounded-md border border-hairline bg-black/30 p-6 text-center text-note text-fg-faint">Panel 的 {current} 页面</div>
        )}
        {registered && !label && (
          <p className="text-note text-fg-subtle">
            没有标签页，但页面仍可通过 <code className="font-mono text-mono-md text-fg-strong">/server/1a2b3c4d/notes</code> 访问。
          </p>
        )}
      </PanelFrame>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div>
          <p className="eyebrow mb-2">extension.json</p>
          <Code lang="json" code={manifest} />
        </div>
        <div>
          <p className="eyebrow mb-2">setup</p>
          <Code code={setup} />
        </div>
      </div>
    </Widget>
  );
}

/* ------------------------------------------------------------------ */
/* Columns                                                            */
/* ------------------------------------------------------------------ */

const NODES = [
  { name: 'eu-west-1', location: 'Amsterdam', servers: 14, fqdn: 'node1.example.com' },
  { name: 'eu-west-2', location: 'Amsterdam', servers: 9, fqdn: 'node2.example.com' },
  { name: 'us-east-1', location: 'New York', servers: 21, fqdn: 'ny1.example.com' },
];

/** The admin node table, with and without an extension's column. */
export function ColumnDemo() {
  const [on, setOn] = useState(true);

  return (
    <Widget
      title="表格列"
      description="列会出现在 Panel 自带的列之后，每个单元格会获得该行的数据。"
      actions={<Toggle label="已注册列" checked={on} onChange={setOn} />}
    >
      <PanelFrame>
        <div className="overflow-x-auto rounded-md border border-hairline">
          <table className="w-full min-w-[28rem] text-left text-ui-sm">
            <thead className="bg-surface text-mono-sm uppercase tracking-wide text-fg-faint">
              <tr>
                <th className="px-3 py-2 font-medium">名称</th>
                <th className="px-3 py-2 font-medium">位置</th>
                <th className="px-3 py-2 font-medium">服务器</th>
                {on && <th className="bg-accent-soft px-3 py-2 font-medium text-white">备注主机</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {NODES.map((node) => (
                <tr key={node.name} className="text-fg-muted">
                  <td className="px-3 py-2 text-fg-strong">{node.name}</td>
                  <td className="px-3 py-2">{node.location}</td>
                  <td className="px-3 py-2 font-mono text-mono-md">{node.servers}</td>
                  {on && <td className="bg-accent-soft/50 px-3 py-2 font-mono text-mono-md text-white">{node.fqdn}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PanelFrame>
    </Widget>
  );
}

/* ------------------------------------------------------------------ */
/* Component replacements                                             */
/* ------------------------------------------------------------------ */

type Variant = 'native' | 'part' | 'layout';

const VARIANTS: Record<Variant, { label: string; text: string; code: string }> = {
  native: {
    label: '原生',
    text: 'Panel 用三个部分绘制卡片：标识、地址和指标。',
    code: '// No replacement registered.',
  },
  part: {
    label: '替换一个部件的默认布局',
    text: '渲染 Default 并替换其中一个部件。Panel 会保留其余部分及其数据和链接。',
    code: `function Identity({ model }: ComponentPartProps<'dashboard.serverCard'>) {
    return <span className="font-semibold">{model.name} <small>Paper</small></span>;
}

export default function ServerCard({ Default }: ReplacementProps<'dashboard.serverCard'>) {
    return <Default parts={{ identity: Identity }} />;
}`,
  },
  layout: {
    label: '你自己的布局',
    text: '编写你自己的标记，并在需要的地方复用原生部件。',
    code: `export default function ServerCard({ model, parts }: ReplacementProps<'dashboard.serverCard'>) {
    return (
        <div className="flex flex-col gap-2">
            <strong>{model.name}</strong>
            <parts.metrics model={model} />
        </div>
    );
}`,
  },
};

/** A dashboard server card drawn natively, with a swapped part, and as an extension's own layout. */
export function ReplacementDemo() {
  const [variant, setVariant] = useState<Variant>('native');
  const changed = 'rounded-sm bg-accent-soft ring-1 ring-accent/60';

  const metrics = (
    <div className="flex gap-4 font-mono text-mono-md text-fg-muted">
      <span className="flex items-center gap-1.5">
        <Cpu aria-hidden className="size-3.5 text-fg-faint" strokeWidth={1.75} />
        41 %
      </span>
      <span className="flex items-center gap-1.5">
        <MemoryStick aria-hidden className="size-3.5 text-fg-faint" strokeWidth={1.75} />
        3.3 GiB
      </span>
      <span className="flex items-center gap-1.5">
        <HardDrive aria-hidden className="size-3.5 text-fg-faint" strokeWidth={1.75} />
        8.6 GiB
      </span>
    </div>
  );

  return (
    <Widget title="组件替换" description="高亮的部分来自扩展。">
      <Segmented<Variant> label="版本" value={variant} onChange={setVariant} options={(Object.keys(VARIANTS) as Variant[]).map((value) => ({ value, label: VARIANTS[value].label }))} />

      <div className="mt-4">
        <PanelFrame>
          {variant === 'layout' ? (
            <div className={`flex flex-col gap-2 rounded-md border border-hairline bg-black/30 p-3 ${changed}`}>
              <strong className="text-ui text-white">Survival SMP</strong>
              {metrics}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-4 rounded-md border border-hairline bg-black/30 p-3">
              <ServerIcon aria-hidden className="size-5 text-fg-faint" strokeWidth={1.75} />
              <div className={`min-w-0 flex-1 ${variant === 'part' ? changed + ' px-1' : ''}`}>
                <p className="text-ui font-semibold text-white">
                  Survival SMP {variant === 'part' && <small className="ml-1 font-normal text-fg-subtle">Paper</small>}
                </p>
                <p className="text-note text-fg-subtle">Community survival world</p>
              </div>
              <p className="flex items-center gap-1.5 font-mono text-mono-md text-fg-muted">
                <Terminal aria-hidden className="size-3.5 text-fg-faint" strokeWidth={1.75} />
                play.example.com:25565
              </p>
              {metrics}
            </div>
          )}
        </PanelFrame>
      </div>

      <p className="mt-4 text-note text-fg-muted">{VARIANTS[variant].text}</p>
      <div className="mt-3">
        <Code code={VARIANTS[variant].code} />
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-note text-fg-faint">
        <FileText aria-hidden className="size-3.5" strokeWidth={1.75} />
        在 <code className="font-mono text-mono-md">ui.components</code> 下声明 <code className="font-mono text-mono-md">dashboard.serverCard</code>，并使用{' '}
        <code className="font-mono text-mono-md">components.replace</code> 注册它。
      </p>
    </Widget>
  );
}
