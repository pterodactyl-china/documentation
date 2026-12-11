/**
 * The structure, defaults and notes behind <WingsConfigExplorer />.
 *
 * Keys, order and defaults follow Wings' config/config.go and
 * config/config_docker.go (the `yaml` and `default` struct tags). The keys the
 * Panel writes follow Node::getConfiguration() in the Panel.
 */

export type Scalar = string | number | boolean;
type Value = Scalar | readonly Scalar[] | Readonly<Record<string, Scalar>>;

interface Leaf {
  key: string;
  value: Value;
  secret?: boolean;
  /** Shown after list items, for values the reader has to replace. */
  comment?: string;
}

interface Branch {
  key: string;
  children: Entry[];
}

type Entry = Leaf | Branch;

export interface Line {
  /** Unique per line: the dotted path, with an index or key for list and map items. */
  id: string;
  /** The dotted path the notes are looked up by. */
  path: string;
  depth: number;
  key?: string;
  value?: Scalar;
  /** `[]` or `{}` for empty collections. */
  empty?: '[]' | '{}';
  item?: boolean;
  secret?: boolean;
  comment?: string;
  /** The line as plain text, used to find lines that changed. */
  text: string;
}

export interface ConfigOptions {
  view: 'disk' | 'panel';
  remote: string;
  fqdn: string;
  ssl: boolean;
  proxy: boolean;
  apiPort: number;
  sftpPort: number;
}

export const DEFAULT_FQDN = 'node.example.com';
export const DEFAULT_API_PORT = 8080;
export const DEFAULT_SFTP_PORT = 2022;
export const PROXY_EXAMPLE = '192.0.2.10';

const leaf = (key: string, value: Value, extra: Partial<Leaf> = {}): Leaf => ({ key, value, ...extra });
const branch = (key: string, children: Entry[]): Branch => ({ key, children });

function tree(o: ConfigOptions): Entry[] {
  const fqdn = (o.fqdn || DEFAULT_FQDN).toLowerCase();
  const ssl = branch('ssl', [
    // The Panel writes `enabled` only when the node uses SSL and is not behind a proxy.
    leaf('enabled', o.ssl && !o.proxy),
    leaf('cert', `/etc/letsencrypt/live/${fqdn}/fullchain.pem`),
    leaf('key', `/etc/letsencrypt/live/${fqdn}/privkey.pem`),
  ]);
  const identity = [
    leaf('uuid', '5b8f1c2e-7d4a-4f3b-9e6a-2c1d0b9a8f7e'),
    leaf('token_id', 'secret', { secret: true }),
    leaf('token', 'secret', { secret: true }),
  ];

  if (o.view === 'panel') {
    return [
      leaf('debug', false),
      ...identity,
      branch('api', [leaf('host', '0.0.0.0'), leaf('port', o.apiPort), ssl, leaf('upload_limit', 100)]),
      branch('system', [leaf('data', '/var/lib/pterodactyl/volumes'), branch('sftp', [leaf('bind_port', o.sftpPort)])]),
      leaf('allowed_mounts', []),
      leaf('remote', o.remote),
    ];
  }

  return [
    leaf('debug', false),
    leaf('app_name', 'Pterodactyl'),
    ...identity,
    branch('api', [
      leaf('host', '0.0.0.0'),
      leaf('port', o.apiPort),
      ssl,
      leaf('disable_remote_download', false),
      leaf('upload_limit', 100),
      leaf('trusted_proxies', o.proxy ? [PROXY_EXAMPLE] : [], { comment: o.proxy ? "你的代理地址" : undefined }),
    ]),
    branch('system', [
      leaf('root_directory', '/var/lib/pterodactyl'),
      leaf('log_directory', '/var/log/pterodactyl'),
      leaf('data', '/var/lib/pterodactyl/volumes'),
      leaf('archive_directory', '/var/lib/pterodactyl/archives'),
      leaf('backup_directory', '/var/lib/pterodactyl/backups'),
      leaf('tmp_directory', '/tmp/pterodactyl'),
      leaf('username', 'pterodactyl'),
      leaf('timezone', 'UTC'),
      branch('user', [
        branch('rootless', [leaf('enabled', false), leaf('container_uid', 0), leaf('container_gid', 0)]),
        leaf('uid', 999),
        leaf('gid', 999),
      ]),
      branch('passwd', [leaf('enabled', false), leaf('directory', '/run/wings/etc')]),
      branch('machine_id', [leaf('enabled', true), leaf('directory', '/run/wings/machine-id')]),
      leaf('disk_check_interval', 150),
      leaf('activity_send_interval', 60),
      leaf('activity_send_count', 100),
      leaf('check_permissions_on_boot', true),
      leaf('enable_log_rotate', true),
      leaf('websocket_log_count', 150),
      branch('sftp', [leaf('bind_address', '0.0.0.0'), leaf('bind_port', o.sftpPort), leaf('read_only', false)]),
      branch('crash_detection', [leaf('enabled', true), leaf('detect_clean_exit_as_crash', true), leaf('timeout', 60)]),
      branch('backups', [leaf('write_limit', 0), leaf('compression_level', 'best_speed'), leaf('restore_host_allowlist', [])]),
      branch('transfers', [leaf('download_limit', 0)]),
      leaf('openat_mode', 'auto'),
    ]),
    branch('docker', [
      branch('network', [
        leaf('interface', '172.18.0.1'),
        leaf('dns', ['1.1.1.1', '1.0.0.1']),
        leaf('name', 'pterodactyl_nw'),
        leaf('ispn', false),
        leaf('driver', 'bridge'),
        leaf('network_mode', 'pterodactyl_nw'),
        leaf('is_internal', false),
        leaf('enable_icc', true),
        leaf('network_mtu', 1500),
        branch('interfaces', [
          branch('v4', [leaf('subnet', '172.18.0.0/16'), leaf('gateway', '172.18.0.1')]),
          branch('v6', [leaf('subnet', 'fdba:17c8:6c94::/64'), leaf('gateway', 'fdba:17c8:6c94::1011')]),
        ]),
      ]),
      leaf('domainname', ''),
      leaf('registries', {}),
      leaf('tmpfs_size', 100),
      leaf('container_pid_limit', 512),
      branch('installer_limits', [leaf('memory', 1024), leaf('cpu', 100)]),
      leaf('cpu_period', 100000),
      branch('cpu_burst', [leaf('enabled', true), leaf('percent', 100)]),
      leaf('cpu_shares', 0),
      branch('overhead', [leaf('override', false), leaf('default_multiplier', 1.05), leaf('multipliers', {})]),
      leaf('use_performant_inspect', true),
      leaf('userns_mode', ''),
      branch('log_config', [
        leaf('type', 'local'),
        leaf('config', { compress: 'false', 'max-file': '1', 'max-size': '5m', mode: 'non-blocking' }),
      ]),
    ]),
    branch('throttles', [leaf('enabled', true), leaf('lines', 2000), leaf('line_reset_interval', 100)]),
    leaf('remote', o.remote),
    branch('remote_query', [leaf('timeout', 30), leaf('boot_servers_per_page', 50)]),
    leaf('allowed_mounts', []),
    leaf('allowed_origins', []),
    leaf('allow_cors_private_network', false),
    leaf('ignore_panel_config_updates', false),
  ];
}

/** How Wings' YAML library writes a scalar: strings that would read as something else get quotes. */
export function formatScalar(value: Scalar): string {
  if (typeof value !== 'string') return String(value);
  if (
    value === '' ||
    /^(true|false|yes|no|on|off|y|n|null|~)$/i.test(value) ||
    /^[-+]?(\d[\d_]*(\.\d*)?|\.\d+)([eE][-+]?\d+)?$/.test(value) ||
    /^[\s\-?:,[\]{}#&*!|>'"%@`]|\s$|: | #/.test(value)
  ) {
    return JSON.stringify(value);
  }
  return value;
}

function flatten(entries: Entry[], depth = 0, parent = ''): Line[] {
  const lines: Line[] = [];
  const pad = '  '.repeat(depth);

  for (const entry of entries) {
    const path = parent ? `${parent}.${entry.key}` : entry.key;

    if ('children' in entry) {
      lines.push({ id: path, path, depth, key: entry.key, text: `${pad}${entry.key}:` });
      lines.push(...flatten(entry.children, depth + 1, path));
      continue;
    }

    const { value } = entry;
    if (Array.isArray(value)) {
      if (value.length === 0) {
        lines.push({ id: path, path, depth, key: entry.key, empty: '[]', text: `${pad}${entry.key}: []` });
        continue;
      }
      lines.push({ id: path, path, depth, key: entry.key, text: `${pad}${entry.key}:` });
      // Wings' YAML library writes list items at the same indentation as their key.
      value.forEach((item, i) => {
        lines.push({ id: `${path}[${i}]`, path, depth, value: item, item: true, comment: entry.comment, text: `${pad}- ${formatScalar(item)}` });
      });
      continue;
    }

    if (typeof value === 'object') {
      const keys = Object.keys(value).sort();
      if (keys.length === 0) {
        lines.push({ id: path, path, depth, key: entry.key, empty: '{}', text: `${pad}${entry.key}: {}` });
        continue;
      }
      lines.push({ id: path, path, depth, key: entry.key, text: `${pad}${entry.key}:` });
      for (const k of keys) {
        const v = (value as Record<string, Scalar>)[k];
        lines.push({ id: `${path}.${k}`, path, depth: depth + 1, key: k, value: v, text: `${'  '.repeat(depth + 1)}${k}: ${formatScalar(v)}` });
      }
      continue;
    }

    const shown = entry.secret ? '<secret>' : formatScalar(value as Scalar);
    lines.push({ id: path, path, depth, key: entry.key, value: value as Scalar, secret: entry.secret, text: `${pad}${entry.key}: ${shown}` });
  }

  return lines;
}

export function buildConfig(options: ConfigOptions): Line[] {
  return flatten(tree(options));
}

/* ------------------------------------------------------------------------ *
 * Notes for each key. `def` is the default from Wings' struct tags, or who
 * sets the value. Text may use `code spans`.
 * ------------------------------------------------------------------------ */

export interface KeyDoc {
  what: string;
  def?: string;
  change?: string;
  breaks?: string;
  /** The Panel's Configuration tab and auto-deploy command include this key. */
  panel?: boolean;
  secret?: boolean;
}

const BY_PANEL = '由面板设置';

export const DOCS: Record<string, KeyDoc> = {
  debug: {
    what: '开启调试日志。',
    def: '`false`',
    change: '在排查问题时开启。`wings --debug` 可对单次运行实现相同效果，且不会写入该文件。',
    breaks: '不会造成故障，但日志增长速度会快得多。',
    panel: true,
  },
  app_name: {
    what: 'Wings 自身控制台消息前面的名称，例如 `[Pterodactyl Daemon]: Updating process configuration files...`。',
    def: '`Pterodactyl`',
    change: '要在控制台中显示你自己的名称时。更改后请重启 Wings。',
  },
  uuid: {
    what: '该节点在面板中的唯一 ID。',
    def: BY_PANEL,
    change: '不要更改。它由面板连同令牌一起下发。',
    panel: true,
  },
  token_id: {
    what: '向面板表明是哪个节点在调用。Wings 向面板的每个请求都会带上它，以及 `token`。',
    def: BY_PANEL,
    change: '仅通过运行新的自动部署命令，或再次从节点的 Configuration 选项卡复制文件来更改。环境变量 `WINGS_TOKEN_ID` 会覆盖该值。',
    breaks: '面板会以 403 返回 `You are not authorized to access this resource.`，并且 Wings 会在启动时以 `failed to load server configurations` 停止。',
    panel: true,
    secret: true,
  },
  token: {
    what: 'Wings 与面板共享的机密。面板调用 Wings 时会发送它，Wings 调用面板时也会发送它，面板还用它为控制台的登录令牌签名。',
    def: BY_PANEL,
    change: '与 `token_id` 相同。要避免把它写入该文件，请填写 `file:///path/to/file` 以从文件读取，或填写 `${NAME}` 以读取环境变量。`WINGS_TOKEN` 会覆盖它。',
    breaks: '双方的请求都会因 403 失败，控制台会显示 “Server connection rejected”。',
    panel: true,
    secret: true,
  },
  api: {
    what: 'Wings 的 HTTP API。面板调用它来管理服务器，浏览器则直接连接它，用于控制台以及文件上传和下载。',
  },
  'api.host': {
    what: 'API 监听的地址。`0.0.0.0` 表示节点上的所有 IPv4 地址。',
    def: '`0.0.0.0`',
    change: '仅需在一个地址上监听时。',
    breaks: '设置为 `127.0.0.1` 后，节点之外的任何对象都无法访问 Wings：面板无法管理它，控制台也无法连接。',
    panel: true,
  },
  'api.port': {
    what: 'API 监听的端口。面板通过节点的 FQDN 和该端口调用 Wings，控制台也连接到同一位置。',
    def: '`8080`',
    change: '在面板中更改节点的 Daemon Port。面板会把新端口发送给 Wings，Wings 重启后开始使用它。请在防火墙中放行该端口。',
    breaks: '如果与面板中的 Daemon Port 不一致，面板会显示 “Could not establish a connection to the machine running this server.”。如果该端口被其他程序占用，Wings 会以 `address already in use` 停止。',
    panel: true,
  },
  'api.ssl': {
    what: 'API 的 HTTPS。证书必须对节点的 FQDN 有效。',
    panel: true,
  },
  'api.ssl.enabled': {
    what: '使用 `cert` 和 `key` 通过 HTTPS 提供 API。',
    def: '`false`。当节点开启 Communicate Over SSL 且关闭 Behind Proxy 时，面板会写入 `true`。',
    change: '通过面板中的节点设置更改，以确保双方使用相同的协议。',
    breaks: '如果面板使用 HTTPS 而该项为 `false`，浏览器会阻止控制台。如果该项为 `true` 但证书文件缺失，Wings 会以 `failed to configure HTTPS server` 停止。',
    panel: true,
  },
  'api.ssl.cert': {
    what: 'Wings 提供的证书及其证书链。',
    def: '由面板设置为 `/etc/letsencrypt/live/<FQDN>/fullchain.pem`',
    change: '证书存储在其他位置时。当面板发送新配置时，Wings 会保留已有的路径，即使你更改了节点的 FQDN，因此需要在此手动更新。',
    breaks: '文件缺失会导致 Wings 在启动时停止。证书过期会使面板因 cURL 错误 60 而失败。Wings 在启动时读取该文件，因此续期后需要重启。',
    panel: true,
  },
  'api.ssl.key': {
    what: '与 `cert` 对应的私钥。',
    def: '由面板设置为 `/etc/letsencrypt/live/<FQDN>/privkey.pem`',
    change: '与 `cert` 一同更改。',
    breaks: '密钥缺失或与证书不匹配会导致 Wings 以 `failed to configure HTTPS server` 停止。',
    panel: true,
  },
  'api.disable_remote_download': {
    what: '关闭文件管理器中从 URL 直接将文件下载到服务器的功能。',
    def: '`false`',
    change: '服务器不应通过 Wings 从互联网获取文件时。',
    breaks: '设置为 `true` 后，此类下载会失败并提示 “This functionality is not currently enabled on this instance.”。',
  },
  'api.upload_limit': {
    what: '用户可通过面板的文件管理器上传的最大文件大小，单位为 MB。',
    def: '`100`，或面板中节点的 Upload Size Limit',
    change: '在面板的节点设置中更改，保存时面板会把新值发送给 Wings。',
    breaks: '更大的上传会被拒绝。',
    panel: true,
  },
  'api.trusted_proxies': {
    what: '可通过 `X-Forwarded-For` 头向 Wings 传递真实客户端地址的代理。对于控制台命令和文件上传，Wings 会在活动日志中记录该地址。',
    def: '`[]`（无）',
    change: 'Wings 位于反向代理之后时。面板从不写入该键，因此需要自行添加。',
    breaks: '不设置时，活动日志对所有人都会显示代理的地址。条目不是有效的 IP 地址或范围会导致 Wings 在启动时停止。',
  },
  system: {
    what: 'Wings 存放其文件的位置，以及它如何对待所运行的服务器。',
  },
  'system.root_directory': {
    what: 'Wings 自身的数据，例如其 `wings.db` 数据库以及每个服务器的最后已知状态。',
    def: '`/var/lib/pterodactyl`',
  },
  'system.log_directory': {
    what: 'Wings 写入 `wings.log` 的位置，以及 `install/` 下服务器安装日志的位置。',
    def: '`/var/log/pterodactyl`',
  },
  'system.data': {
    what: '服务器文件的存放位置，每个服务器一个以其 UUID 命名的目录。Wings 的 SFTP 主机密钥也保存在这里，位于 `.sftp/` 下。',
    def: '`/var/lib/pterodactyl/volumes`，或面板中节点的 Daemon Base Path',
    change: '`wings configure` 不会从面板复制该值。如果你设置了不同的 Daemon Base Path，请在此手动设置。更改之前请先移动现有的服务器目录。',
    breaks: '文件仍在旧路径的服务器会显示为空。',
    panel: true,
  },
  'system.archive_directory': {
    what: '用于节点之间迁移服务器的临时归档文件。',
    def: '`/var/lib/pterodactyl/archives`',
  },
  'system.backup_directory': {
    what: '当面板使用 `wings` 备份驱动（即默认驱动）时，备份的存放位置。',
    def: '`/var/lib/pterodactyl/backups`',
    change: '需要把备份存放在其他磁盘时。',
  },
  'system.tmp_directory': {
    what: '服务器安装脚本的临时空间。',
    def: '`/tmp/pterodactyl`',
  },
  'system.username': {
    what: '拥有服务器文件的系统用户。容器以该用户的 ID 运行。如果该用户不存在，Wings 会创建它。',
    def: '`pterodactyl`',
  },
  'system.timezone': {
    what: 'Wings 传递给每个容器的时区。Wings 会从 `TZ` 变量、`/etc/timezone` 或 `timedatectl` 检测该值，检测不到时使用 `UTC`。',
    def: '在 Wings 启动时检测',
    change: '服务器显示的时间不正确时。请使用诸如 `Europe/Berlin` 的名称。',
    breaks: '未知的名称会导致 Wings 在启动时以 `the supplied timezone ... is invalid` 停止。',
  },
  'system.user': {
    what: '`username` 的用户 ID 和组 ID。Wings 每次启动时都会填入这些值，因此修改它们不会生效。',
  },
  'system.user.rootless': {
    what: '用于以 rootless 模式运行的 Docker。此时 Wings 会跳过创建 `username`，使用其自身运行所用的用户，并以 `container_uid:container_gid` 运行容器。',
    def: '`enabled: false`, `container_uid: 0`, `container_gid: 0`',
  },
  'system.passwd': {
    what: '把生成的 `/etc/passwd` 和 `/etc/group` 文件挂载到容器中，使容器运行所用的用户在其中拥有对应条目。',
    def: '`enabled: false`, `directory: /run/wings/etc`',
  },
  'system.machine_id': {
    what: '为每个服务器的容器挂载单独的 `/etc/machine-id` 文件。某些游戏（例如 Hytale）需要它。',
    def: '`enabled: true`, `directory: /run/wings/machine-id`',
  },
  'system.disk_check_interval': {
    what: 'Wings 在再次测量服务器磁盘用量之前，复用上次测量结果的时长，单位为秒。',
    def: '`150`',
    change: '`0` 会关闭磁盘检查，此后每个服务器都会报告已用 0 字节。',
    breaks: '取值过小会让 Wings 频繁重新扫描每个服务器的文件，从而消耗大量磁盘 I/O 和 CPU。',
  },
  'system.activity_send_interval': {
    what: 'Wings 把收集到的活动（例如 SFTP 操作和控制台命令）发送到面板活动日志的间隔秒数。',
    def: '`60`',
  },
  'system.activity_send_count': {
    what: 'Wings 单批发送的活动条目上限。',
    def: '`100`',
  },
  'system.check_permissions_on_boot': {
    what: '服务器启动前，Wings 会确保其所有文件都归 `username` 所有。',
    def: '`true`',
    change: '如果文件较多的服务器在 “Ensuring file permissions are set correctly” 阶段启动缓慢，请将其关闭。',
    breaks: '设置为 `false` 后，被其他工具更改的文件可能仍归服务器无法写入的用户所有。',
  },
  'system.enable_log_rotate': {
    what: '启动时如果 `/etc/logrotate.d/wings` 不存在则写入它，以免 `wings.log` 无限增长。',
    def: '`true`',
  },
  'system.websocket_log_count': {
    what: '浏览器打开控制台时会收到多少行较早的控制台输出。',
    def: '`150`',
  },
  'system.sftp': {
    what: 'Wings 内置的 SFTP 服务器。用户使用其面板账户登录。',
  },
  'system.sftp.bind_address': {
    what: 'SFTP 服务器监听的地址。',
    def: '`0.0.0.0`',
  },
  'system.sftp.bind_port': {
    what: 'SFTP 服务器监听的端口。面板会在 SFTP Details 下向用户显示该端口。',
    def: '`2022`',
    change: '在面板中更改节点的 Daemon SFTP Port，并在防火墙中放行该端口。',
    breaks: '如果与面板不一致，会告知用户错误的端口。如果端口已被占用，Wings 会以 `failed to initialize the sftp server` 停止。',
    panel: true,
  },
  'system.sftp.read_only': {
    what: '拒绝通过 SFTP 进行的所有更改：上传、编辑、重命名和删除。',
    def: '`false`',
  },
  'system.crash_detection': {
    what: '服务器在无人点击 Stop 的情况下停止时，Wings 采取的操作。',
  },
  'system.crash_detection.enabled': {
    what: '崩溃后自动重启服务器。',
    def: '`true`',
    change: '如果希望崩溃的服务器保持停止状态，请将其设置为 `false`。',
  },
  'system.crash_detection.detect_clean_exit_as_crash': {
    what: '也把退出码为 0 的退出视为崩溃。',
    def: '`true`',
    change: '如果服务器会自行正常停止（例如通过游戏内命令）并应保持停止状态，请将其设置为 `false`。',
  },
  'system.crash_detection.timeout': {
    what: '如果服务器在该秒数内再次崩溃，Wings 不会重启它，以免故障服务器无限循环。',
    def: '`60`',
    change: '`0` 表示总是重启服务器，这可能导致它陷入重启循环。',
  },
  'system.backups': {
    what: 'Wings 写入备份的方式。',
  },
  'system.backups.write_limit': {
    what: 'Wings 将备份写入磁盘的最大速度，单位为 MiB/s。所有备份都会先写入本地，因此该限制同样适用于 S3 备份。`0` 表示不限制。',
    def: '`0`',
  },
  'system.backups.compression_level': {
    what: '`none`、`best_speed`（gzip 等级 1）或 `best_compression`（gzip 等级 9）。',
    def: '`best_speed`',
    change: '`best_compression` 可节省磁盘空间，但会消耗 CPU 时间。',
  },
  'system.backups.restore_host_allowlist': {
    what: '备份恢复时允许下载的主机名、IP 地址或范围，即使它们属于私有或内部地址。其他情况下 Wings 会阻止这些地址。',
    def: '`[]`',
  },
  'system.transfers': {
    what: '节点之间的服务器迁移。',
  },
  'system.transfers.download_limit': {
    what: '该节点下载迁移服务器归档文件的最大速度，单位为 MiB/s。`0` 表示不限制。',
    def: '`0`',
  },
  'system.openat_mode': {
    what: 'Wings 打开服务器目录中文件的方式：`openat2`、`openat`，或 `auto` 以自动检测内核支持的方式。',
    def: '`auto`',
    change: '请保持为 `auto`。',
  },
  docker: {
    what: 'Wings 运行服务器容器的方式。容器设置会在每个服务器下次启动时生效。',
  },
  'docker.network': {
    what: '服务器容器加入的 Docker 网络。如果该网络不存在，Wings 会在启动时创建它；已存在的网络则保持原样。',
  },
  'docker.network.interface': {
    what: '该网络在主机上的网关地址。Wings 会把 `127.0.0.1` 上的分配映射到该地址，并为这些服务器把 `SERVER_IP` 设置为该地址。',
    def: '`172.18.0.1`。创建网络时，Wings 会将其设置为 IPv4 网关。',
  },
  'docker.network.dns': {
    what: '每个容器使用的 DNS 服务器。',
    def: '`1.1.1.1` 和 `1.0.0.1`',
    change: '你的主机屏蔽了这些服务器时。请改为主机使用的 DNS 服务器，然后重启 Wings 和服务器。',
    breaks: '服务器无法解析域名，安装脚本将无法下载文件。',
  },
  'docker.network.name': {
    what: 'Docker 网络的名称。',
    def: '`pterodactyl_nw`',
    change: '将它和 `network_mode` 都设置为 `host`，即可让容器直接使用主机的网络。',
    breaks: '`host` 会移除 Docker 的网络隔离：任何服务器都可以绑定节点上的任意地址和端口，而不仅是它自己的分配。',
  },
  'docker.network.ispn': {
    what: 'Wings 会根据网络的驱动自行设置该项。',
    def: '`false`',
    change: '请勿修改。',
  },
  'docker.network.driver': {
    what: 'Wings 创建网络时使用的驱动。启动时，Wings 会把现有网络的驱动记录在此。',
    def: '`bridge`',
  },
  'docker.network.network_mode': {
    what: '每个容器加入的网络。',
    def: '`pterodactyl_nw`',
  },
  'docker.network.is_internal': {
    what: '创建无法访问外部世界的网络。仅在 Wings 创建网络时使用。',
    def: '`false`',
  },
  'docker.network.enable_icc': {
    what: '允许网络上的容器相互访问。',
    def: '`true`',
  },
  'docker.network.network_mtu': {
    what: '该网络网桥 `pterodactyl0` 的 MTU。',
    def: '`1500`',
    change: '如果主机的网络使用更小的 MTU，请将其调整为相同值。',
  },
  'docker.network.interfaces': {
    what: '该网络的 IPv4 和 IPv6 子网及网关。仅在 Wings 创建网络时使用。',
    def: '`172.18.0.0/16`，网关 `172.18.0.1`；`fdba:17c8:6c94::/64`，网关 `fdba:17c8:6c94::1011`',
    change: '子网与你已在使用的网络重叠时。请停止 Wings，使用 `docker network rm pterodactyl_nw` 删除该网络，然后启动 Wings 以使其重新创建。',
  },
  'docker.domainname': {
    what: '在每个容器内设置的域名。',
    def: '空',
  },
  'docker.registries': {
    what: '私有镜像仓库的登录信息，以仓库地址为键，每项包含 `username` 和 `password`。Wings 会使用与所拉取镜像匹配的条目。',
    def: '`{}`',
  },
  'docker.tmpfs_size': {
    what: '每个容器中 `/tmp` 的大小，单位为 MB。它使用主机的内存，Wings 不会将其计入服务器的限制。',
    def: '`100`',
  },
  'docker.container_pid_limit': {
    what: '容器可同时运行的最大进程数，以免单个服务器耗尽节点的进程 ID。',
    def: '`512`',
    change: '如果服务器需要更多线程，请提高该值。`0` 会移除限制，我们不建议在共享节点上这样做。',
  },
  'docker.installer_limits': {
    what: '安装容器的内存（MB）和 CPU（%）。Wings 会采用两者中较高者：这里设置的值，或服务器自身的限制。',
    def: '`memory: 1024`, `cpu: 100`',
  },
  'docker.cpu_period': {
    what: '对于设有 CPU 限制的服务器，内核 CPU 调度窗口的长度，单位为微秒。限制会随之缩放，因此实际限制保持不变。',
    def: '`100000`',
    change: '更短的周期可减少限流的突发性，但会增加一些调度器开销。Wings 会将其保持在 `1000` 到 `1000000` 之间。',
  },
  'docker.cpu_burst': {
    what: '允许服务器把未使用的 CPU 时间积攒起来，用于短时突发，最高为限制的 `percent`。需要 Linux 5.14 或更高版本，否则会跳过该项。',
    def: '`enabled: true`, `percent: 100`',
  },
  'docker.cpu_shares': {
    what: '节点完全繁忙时，设有 CPU 限制的服务器相对于其他对象可获得的 CPU 份额。`0` 使用 Docker 的默认值。',
    def: '`0`',
    change: '`1024` 可恢复旧版 Wings 的行为，即在满载时优先考虑主机自身的服务。',
  },
  'docker.overhead': {
    what: 'Docker 在服务器限制之上额外允许的内存，因为 Java 等程序使用的内存会多于其配置的堆。除非开启 `override`，Wings 会对不超过 2048 MB 的服务器增加 15%，对不超过 4096 MB 的增加 10%，更高的增加 5%。',
    def: '`override: false`, `default_multiplier: 1.05`',
    change: '设置 `override: true`，并在 `multipliers` 下列出你自己的档位，例如 `2048: 1.15`。',
  },
  'docker.use_performant_inspect': {
    what: '以更快的方式从 Docker 读取容器详情。',
    def: '`true`',
    change: '请保持开启。',
  },
  'docker.userns_mode': {
    what: 'Docker 重映射用户命名空间时，容器使用的用户命名空间模式。`host` 会为服务器容器关闭重映射。留空则使用 Docker 的设置。',
    def: '空',
  },
  'docker.log_config': {
    what: '服务器容器使用的 Docker 日志驱动。Wings 会从这些日志中读取发送给新控制台连接的控制台历史。',
    def: '`type: local`，5 MB，单个文件，不压缩',
    change: '除非你确定需要其他驱动，否则请保持不变。',
  },
  throttles: {
    what: '限制服务器向控制台输出的速度，以免失控的进程淹没 Wings 和浏览器。',
  },
  'throttles.enabled': {
    what: 'Wings 会写入该键，但当前版本不会读取它。限流始终开启，要放宽限制请提高 `lines`。',
    def: '`true`',
  },
  'throttles.lines': {
    what: '每个 `line_reset_interval` 内服务器允许输出的行数。超过后，Wings 会丢弃输出并打印 “Server is outputting console data too quickly -- throttling...”。',
    def: '`2000`',
  },
  'throttles.line_reset_interval': {
    what: '每个计数窗口的长度，单位为毫秒。',
    def: '`100`',
  },
  remote: {
    what: '面板的地址。Wings 通过它调用面板的 API，并且只接受来源与该地址完全一致的页面的控制台连接。',
    def: '由面板根据其 `APP_URL` 设置，或通过 `--panel-url` 设置',
    change: '面板迁移时。它必须与浏览器中的地址完全一致：协议相同，末尾不带斜杠。',
    breaks: '如果 Wings 无法访问它，Wings 会在启动时以 `failed to load server configurations` 停止。如果它与浏览器的地址不一致，控制台将无法连接。',
    panel: true,
  },
  remote_query: {
    what: 'Wings 与面板 API 通信的方式。',
  },
  'remote_query.timeout': {
    what: 'Wings 等待每个发往面板的请求的秒数。',
    def: '`30`',
    change: '耗时更长的请求通常说明面板较慢，最好在面板侧解决。',
  },
  'remote_query.boot_servers_per_page': {
    what: 'Wings 启动时每次请求向面板获取的服务器数量。',
    def: '`50`',
    change: '请保持不变。单次请求的数量过大可能导致面板内存不足。',
  },
  allowed_mounts: {
    what: '服务器可以挂载的主机目录。如果挂载的源不在这些目录中，Wings 会跳过该挂载。',
    def: '`[]`。面板的 Configuration 选项卡会列出节点的挂载，但 `wings configure` 不会复制它们。',
    change: '在面板中创建挂载时。请在此添加其源目录，然后重启 Wings。',
    breaks: '日志会显示 `skipping custom server mount, not in list of allowed mount points`，服务器启动时不会包含该挂载。',
    panel: true,
  },
  allowed_origins: {
    what: '除 `remote` 外，Wings 接受用于控制台和文件传输的其他浏览器来源。`*` 表示接受任何来源。',
    def: '`[]`',
    change: '你从多个地址打开面板时。请逐一准确列出。',
  },
  allow_cors_private_network: {
    what: '发送浏览器所要求的响应头，以便页面通过普通 HTTP 调用私有 IP 地址上的 Wings。',
    def: '`false`',
    change: '仅当你未使用 SSL 并在内部 IP 地址上运行 Wings 时才需要。大多数安装应保持关闭。',
  },
  ignore_panel_config_updates: {
    what: '在面板中保存节点时，面板会把新配置发送给 Wings。设置为 `true` 后，Wings 会忽略它并保持该文件不变。',
    def: '`false`',
    change: '你使用自己的工具管理该文件时。',
    breaks: '面板中的更改（例如端口或上传限制）将不再到达 Wings。',
  },
};

/** The note for a path, falling back to the nearest parent that has one. */
export function docFor(path: string): { path: string; doc: KeyDoc } | undefined {
  let current = path;
  while (current) {
    const doc = DOCS[current];
    if (doc) return { path: current, doc };
    const dot = current.lastIndexOf('.');
    current = dot === -1 ? '' : current.slice(0, dot);
  }
  return undefined;
}
