/**
 * Known problems for <TroubleshootingMatcher />. Each entry is matched against
 * whatever the reader pastes. To add one, copy an entry and keep to what the
 * Panel or Wings code (or the docs) can back up.
 *
 * Signals are scored: 3 for an exact error string from the code, 2 for a
 * distinctive word, 1 for a hint that only counts alongside others. An entry
 * shows once its score reaches 2. `unless` hides an entry when another, more
 * specific error is present.
 *
 * Text fields may use `code spans`. Commands may use {path} (the Panel's
 * directory), {php} (the PHP version) and {panel} (the Panel's address); the
 * matcher fills them in from the reader's setup.
 */
export interface Signal {
  pattern: RegExp;
  weight: 1 | 2 | 3;
}

export interface Problem {
  id: string;
  title: string;
  /** Where the error shows up. */
  where: string;
  signals: Signal[];
  unless?: RegExp;
  why: string;
  fix: string[];
  commands?: string[];
  link: { href: string; label: string };
}

export interface Example {
  label: string;
  text: string;
}

/** Real messages from the Panel and Wings, for the "Try one" buttons. */
export const EXAMPLES: Example[] = [
  {
    label: 'Panel 无法连接 Wings',
    text: 'Could not establish a connection to the machine running this server. Please try again.',
  },
  {
    label: 'Wings 启动时停止（HTTPS）',
    text: 'FATAL: [Oct  6 10:15:02.481] failed to configure HTTPS server auto_tls=false error=open /etc/letsencrypt/live/node.example.com/fullchain.pem: no such file or directory',
  },
  {
    label: 'Wings 收到 403',
    text: 'FATAL: [Oct  6 10:15:02.481] failed to load server configurations error=manager: failed to retrieve server configurations: Error response from Panel: AccessDeniedHttpException: You are not authorized to access this resource. (HTTP/403)',
  },
  {
    label: '登录失败',
    text: 'CSRF token mismatch.',
  },
  {
    label: '502 Bad Gateway',
    text: '502 Bad Gateway',
  },
  {
    label: 'SFTP 登录被拒绝',
    text: ' WARN: [Oct  6 10:15:02.481] failed to validate user credentials (invalid format) ip=203.0.113.7:51234 method=password subsystem=sftp username=admin',
  },
];

export const PROBLEMS: Problem[] = [
  {
    id: 'panel-cannot-reach-wings',
    title: '面板无法连接 Wings',
    where: '面板',
    signals: [
      { pattern: /Could not establish a connection to the machine running this server/i, weight: 3 },
      { pattern: /error encountered while attempting to automatically update the configuration file on the Daemon/i, weight: 3 },
      { pattern: /There was an error while communicating with the machine running this server/i, weight: 2 },
      { pattern: /cURL error (6|7|28)\b/i, weight: 3 },
      { pattern: /Failed to connect to \S+ port \d+/i, weight: 3 },
      { pattern: /DaemonConnectionException/, weight: 3 },
      { pattern: /Couldn'?t connect to server/i, weight: 2 },
      { pattern: /(Connection|Operation) timed out after/i, weight: 2 },
      { pattern: /Could not resolve host/i, weight: 1 },
    ],
    why: '面板会使用节点的 FQDN 与守护进程端口访问 Wings，节点启用 SSL 时使用 HTTPS。cURL 错误 7 表示该端口没有任何响应：Wings 未运行，或防火墙拒绝了连接。错误 28 表示连接超时，通常是防火墙丢包。错误 6 表示 FQDN 无法解析。如果提示 “error while communicating”，说明 Wings 有响应但处理失败；请在 Wings 日志中根据消息里的 `request_id` 查找。',
    fix: [
      '确认节点上的 Wings 正在运行。',
      '在面板所在服务器上，使用节点的 FQDN 和端口连接 Wings。只要返回任意 HTTP 响应（即使是错误），就说明网络路径是通的。',
      '在节点防火墙上放行守护进程端口（默认 `8080`）和 SFTP 端口（默认 `2022`）。',
      '如果面板保存了节点设置却无法连接 Wings，面板会保留修改，而 Wings 仍使用旧文件。等 Wings 可访问后，从节点的“配置”标签页重新复制配置。',
    ],
    commands: ['systemctl status wings', 'curl -v https://node.example.com:8080', 'journalctl -u wings -n 50 --no-pager'],
    link: { href: '/v2/panel/troubleshooting#无法连接到服务器', label: '无法连接到服务器' },
  },
  {
    id: 'wings-certificate',
    title: 'Wings 的 SSL 证书缺失或已过期',
    where: 'Wings',
    signals: [
      { pattern: /failed to configure HTTPS server/i, weight: 3 },
      { pattern: /cURL error 60\b/i, weight: 3 },
      { pattern: /SSL certificate problem/i, weight: 3 },
      { pattern: /certificate (has )?expired/i, weight: 3 },
      { pattern: /NET::ERR_CERT_\w+|ERR_CERT_\w+/, weight: 3 },
      { pattern: /letsencrypt\/live\/\S+\.pem/i, weight: 2 },
      { pattern: /cURL error 35\b/i, weight: 2 },
      { pattern: /certificate/i, weight: 1 },
    ],
    why: '当 `api.ssl.enabled` 为 `true` 时，Wings 会在启动时加载 `api.ssl.cert` 与 `api.ssl.key` 指定的文件。面板会把它们填为 `/etc/letsencrypt/live/<FQDN>/fullchain.pem` 和 `privkey.pem`。文件不存在时，Wings 会以 `failed to configure HTTPS server` 退出。证书过期时 Wings 仍会启动，但面板（cURL 错误 60）和浏览器都会拒绝它。Wings 只在启动时读取证书，因此续期后需要重启。',
    fix: [
      '如果节点还没有证书，请为其 FQDN 创建证书。',
      '如果证书已过期，请续期并重启 Wings。',
      '如果证书位于其他位置，请让 `api.ssl.cert` 与 `api.ssl.key` 指向它。面板下发配置更新时，Wings 会保留自定义路径。',
      '如果面板本身使用纯 HTTP，也可以关闭该节点的 SSL。',
    ],
    commands: [
      'certbot certonly --standalone -d node.example.com --deploy-hook "systemctl restart wings"',
      'certbot renew && systemctl restart wings',
    ],
    link: { href: '/v2/guides/tutorials/ssl-certificates', label: '创建 SSL 证书' },
  },
  {
    id: 'port-in-use',
    title: '端口已被占用',
    where: 'Wings',
    signals: [
      { pattern: /address already in use/i, weight: 3 },
      { pattern: /port is already allocated/i, weight: 3 },
      { pattern: /driver failed programming external connectivity/i, weight: 3 },
      { pattern: /Bind for \S+ failed/i, weight: 3 },
      { pattern: /failed to initialize the sftp server/i, weight: 2 },
      { pattern: /failed to configure HTTP server/i, weight: 2 },
    ],
    why: '两个不同的端口可能发生冲突。Wings 监听 `api.port`（默认 8080）和 `system.sftp.bind_port`（2022）；如果端口已被其他程序占用，Wings 会在启动时退出。游戏服务器会通过 Docker 把每个分配作为宿主机的 IP 和端口发布；如果该端口已被其他进程或容器占用，Docker 将拒绝启动服务器。',
    fix: [
      '找出占用该端口的进程。请把端口号替换为你报错中的端口。',
      '停止该进程，或改用其他端口。',
      '如果是 Wings 自身的端口，请同时在面板的节点设置中修改，确保两边一致。',
      '如果是游戏服务器，请为它分配其他端口（allocation）。',
    ],
    commands: ['ss -tulpn | grep :8080'],
    link: { href: '/v2/wings/configuration#api-与-ssl', label: 'Wings 配置：API 与 SSL' },
  },
  {
    id: 'docker-not-running',
    title: 'Wings 无法连接 Docker',
    where: 'Wings',
    signals: [
      { pattern: /Cannot connect to the Docker daemon/i, weight: 3 },
      { pattern: /Is the docker daemon running/i, weight: 3 },
      { pattern: /docker: (command )?not found/i, weight: 3 },
      { pattern: /command not found: docker/i, weight: 3 },
      { pattern: /failed to configure docker environment/i, weight: 2 },
      { pattern: /docker\.sock/i, weight: 2 },
      { pattern: /\bdocker\b/i, weight: 1 },
    ],
    why: 'Wings 用 Docker 容器运行每个服务器，并在启动时检查 `pterodactyl_nw` 网络。如果 Docker 未安装或未运行，Wings 会在启动时退出，通常报 `failed to configure docker environment`。',
    fix: [
      '启动 Docker，并设置为开机自启。',
      '确认 Docker 能正常响应后，再启动 Wings。',
    ],
    commands: ['systemctl enable --now docker', 'docker info', 'systemctl restart wings'],
    link: { href: '/v2/wings/installing#安装-docker', label: '安装 Docker' },
  },
  {
    id: 'node-token-mismatch',
    title: 'Wings 与面板的节点令牌不一致',
    where: 'Wings 和面板',
    signals: [
      { pattern: /Error response from Panel:.*\(HTTP\/40[13]\)/i, weight: 3 },
      { pattern: /You are not authorized to access this (resource|endpoint)/i, weight: 3 },
      { pattern: /The authentication token provided is not valid/i, weight: 3 },
      { pattern: /Server connection rejected/i, weight: 3 },
      { pattern: /error validating the credentials provided for the websocket/i, weight: 3 },
      { pattern: /AccessDeniedHttpException/, weight: 2 },
      { pattern: /\bjwt\b/i, weight: 1 },
    ],
    why: 'Wings 与面板共享 Wings `config.yml` 中的两个密钥：`token_id` 和 `token`。Wings 向面板的每个请求都会带上它们，面板向 Wings 的每个请求也会带上 `token`，控制台的登录令牌也由它签名。重置令牌时，面板会把新令牌发送给 Wings。如果当时 Wings 无法访问，或者你从其他节点复制了文件，双方就会以 403 互相拒绝，控制台会显示 “Server connection rejected”。',
    fix: [
      '在面板中打开节点的“配置”标签页，生成新的自动部署命令。',
      '在节点上使用 `--override` 运行它，覆盖旧文件，然后重启 Wings。',
    ],
    commands: ['cd /etc/pterodactyl && sudo wings configure --panel-url {panel} --token <token> --node <id> --override', 'systemctl restart wings'],
    link: { href: '/v2/wings/installing#使用自动部署命令', label: '使用自动部署命令' },
  },
  {
    id: 'wings-cannot-reach-panel',
    title: 'Wings 无法连接面板',
    where: 'Wings',
    unless: /\(HTTP\/40[13]\)|not authorized to access/i,
    signals: [
      { pattern: /failed to load server configurations/i, weight: 2 },
      { pattern: /\/api\/remote\//i, weight: 2 },
      { pattern: /dial tcp/i, weight: 2 },
      { pattern: /no such host/i, weight: 2 },
      { pattern: /x509:|tls: failed to verify certificate/i, weight: 2 },
      { pattern: /Client\.Timeout exceeded/i, weight: 2 },
      { pattern: /connect: connection refused/i, weight: 1 },
    ],
    why: 'Wings 启动时会向面板的 `remote` 加上 `/api/remote/servers` 请求服务器列表。如果无法连接，它会以 `failed to load server configurations` 退出。常见原因包括 `remote` 配置错误、节点无法解析该域名、防火墙拦截，或节点不信任面板证书（`x509`）。',
    fix: [
      '检查 `/etc/pterodactyl/config.yml` 中的 `remote` 是否为你打开面板时使用的地址。',
      '在节点上连接该地址进行验证。',
      '如果是证书错误，请修复面板证书。可用 `wings --ignore-certificate-errors` 跳过校验，但仅用于测试。',
    ],
    commands: ['grep remote /etc/pterodactyl/config.yml', 'curl -I {panel}'],
    link: { href: '/v2/wings/configuration#panel-connection', label: 'Wings 配置：Panel 连接' },
  },
  {
    id: 'wings-config-missing',
    title: 'Wings 无法读取其配置文件',
    where: 'Wings',
    signals: [
      { pattern: /Configuration File Not Found/i, weight: 3 },
      { pattern: /error while reading configuration file/i, weight: 3 },
      { pattern: /yaml: (line \d+|unmarshal errors)/i, weight: 2 },
      { pattern: /\/etc\/pterodactyl\/config\.yml/i, weight: 1 },
    ],
    why: 'Wings 会最先读取 `/etc/pterodactyl/config.yml`。文件缺失时会输出 “Configuration File Not Found” 并退出。如果 YAML 无效（例如手工编辑后使用了制表符或缩进不一致），它会以 `error while reading configuration file` 退出。',
    fix: [
      '如果文件缺失，请从节点的“配置”标签页运行自动部署命令，或从该标签页复制文件。',
      '如果你编辑过该文件，请查看报错中的行号。YAML 必须使用空格而不是制表符，并保持缩进一致。',
    ],
    commands: ['ls -l /etc/pterodactyl/config.yml'],
    link: { href: '/v2/wings/installing#configuring-wings', label: '配置 Wings' },
  },
  {
    id: 'console-not-connecting',
    title: '控制台无法连接 Wings',
    where: '浏览器',
    signals: [
      { pattern: /Server connection failed/i, weight: 3 },
      { pattern: /Failed to connect to the websocket/i, weight: 3 },
      { pattern: /request origin not allowed/i, weight: 3 },
      { pattern: /WebSocket connection to .+ failed/i, weight: 3 },
      { pattern: /Mixed Content/i, weight: 2 },
      { pattern: /websocket/i, weight: 2 },
      { pattern: /\bwss?:\/\//i, weight: 1 },
      { pattern: /\bconsole\b/i, weight: 1 },
    ],
    why: '控制台不经过面板。浏览器会直接连接到 Wings 的 `wss://<节点 FQDN>:<守护进程端口>`。以下情况会导致失败：面板使用 HTTPS 而节点未启用，浏览器会拦截安全页面发起的不安全连接；Wings 证书无效；防火墙或代理拦截了端口；Wings 拒绝了请求来源。Wings 只接受与 `remote` 完全一致的来源，或 `allowed_origins` 中列出的来源。',
    fix: [
      '如果面板使用 HTTPS，请为节点启用 SSL，并为 Wings 配置证书。',
      '确保 `remote` 与浏览器地址栏中的地址完全一致，包括 `https://`，且末尾没有斜杠。',
      '如果你通过多个地址访问面板，请把其他地址加入 `allowed_origins`。',
      '打开浏览器的开发者控制台。通常第一条红色错误就指明了原因。',
    ],
    commands: ['curl -v https://node.example.com:8080'],
    link: { href: '/v2/panel/troubleshooting#控制台无法连接', label: '控制台无法连接' },
  },
  {
    id: 'sftp-login',
    title: 'SFTP 拒绝登录',
    where: 'SFTP',
    signals: [
      { pattern: /failed to validate user credentials/i, weight: 3 },
      { pattern: /Authorization credentials were not correct/i, weight: 3 },
      { pattern: /the credentials provided were invalid/i, weight: 3 },
      { pattern: /You do not have permission to access SFTP/i, weight: 3 },
      { pattern: /Too many login attempts/i, weight: 2 },
      { pattern: /\bsftp\b/i, weight: 2 },
      { pattern: /\b2022\b/, weight: 1 },
      { pattern: /Authentication failed/i, weight: 1 },
    ],
    why: 'SFTP 登录的用户名格式固定：面板用户名、一个句点，以及服务器的 8 位 ID，例如 `admin.1a2b3c4d`。其他格式会在询问面板之前就被 Wings 以 `invalid format` 拒绝。密码是你的面板账户密码，或添加到账户中的密钥。子用户还需要 SFTP 权限，重复失败会触发速率限制。',
    fix: [
      '从服务器“设置”页面的 SFTP 详情中复制用户名和地址。',
      '连接 SFTP 端口（默认 `2022`），而不是 22 端口。',
      '如果你是子用户，请让服务器所有者为你授予 SFTP 权限。',
    ],
    commands: ['sftp -P 2022 admin.1a2b3c4d@node.example.com'],
    link: { href: '/v2/panel/troubleshooting#sftp-登录失败', label: 'SFTP 登录失败' },
  },
  {
    id: 'csrf-page-expired',
    title: '登录失败并出现 CSRF 或 419 错误',
    where: '面板',
    signals: [
      { pattern: /CSRF token mismatch/i, weight: 3 },
      { pattern: /TokenMismatchException/, weight: 3 },
      { pattern: /Page Expired/i, weight: 3 },
      { pattern: /\b419\b/, weight: 2 },
      { pattern: /SESSION_SECURE_COOKIE/, weight: 2 },
      { pattern: /\bAPP_URL\b/, weight: 1 },
      { pattern: /Unauthenticated\./, weight: 1 },
    ],
    why: '面板使用会话 Cookie 保持登录状态，并在每个表单上校验 CSRF 令牌。如果浏览器没有回传该 Cookie，所有登录都会失败。这通常发生在 `APP_URL` 与你打开的地址不一致时：`https://` 地址会让 `p:environment:setup` 设置 `SESSION_SECURE_COOKIE=true`，从而在纯 HTTP 下不会发送该 Cookie；并且面板只把来自 `APP_URL` 主机的请求视为已登录浏览器的请求。在反向代理后，面板还需要 `TRUSTED_PROXIES` 才能知道请求是 HTTPS。',
    fix: [
      '在 `.env` 中把 `APP_URL` 设置为你实际打开的精确地址，包含 `https://` 或 `http://`。',
      '如果你使用反向代理或 Cloudflare，请设置 `TRUSTED_PROXIES`。',
      '清除配置缓存，然后在新的隐私窗口中重新登录。',
    ],
    commands: ['grep -E "APP_URL|SESSION_SECURE_COOKIE|TRUSTED_PROXIES" {path}/.env', 'php {path}/artisan config:clear'],
    link: { href: '/v2/panel/troubleshooting#登录失败出现-csrf-或-419-错误', label: '登录失败并出现 CSRF 或 419 错误' },
  },
  {
    id: 'bad-gateway',
    title: 'Web 服务器无法连接 PHP-FPM（502）',
    where: 'Web 服务器',
    signals: [
      { pattern: /502 Bad Gateway/i, weight: 3 },
      { pattern: /fpm\.sock/i, weight: 3 },
      { pattern: /connect\(\) to unix:\S+ failed/i, weight: 3 },
      { pattern: /\b502\b/, weight: 2 },
      { pattern: /Bad Gateway/i, weight: 2 },
      { pattern: /php[\d.]*-fpm/i, weight: 2 },
      { pattern: /upstream/i, weight: 1 },
    ],
    why: 'NGINX 和 Caddy 通过套接字把 PHP 请求交给 PHP-FPM；在我们的配置中是 `/run/php/php{php}-fpm.sock`。出现 502 说明该套接字不存在：PHP-FPM 未运行，或配置指定的 PHP 版本未安装（升级 PHP 后常见）。',
    fix: [
      '确认 PHP-FPM 正在运行。',
      '列出实际存在的套接字，并确认 Web 服务器配置中使用的那一个在其中。',
      '修改 Web 服务器配置后，重新加载 Web 服务器。',
    ],
    commands: ['systemctl status php{php}-fpm', 'ls /run/php/', 'systemctl reload nginx'],
    link: { href: '/v2/panel/troubleshooting#502-bad-gateway', label: '502 Bad Gateway' },
  },
  {
    id: 'app-key-missing',
    title: '面板没有应用密钥',
    where: '面板',
    signals: [
      { pattern: /No application encryption key has been specified/i, weight: 3 },
      { pattern: /MissingAppKeyException/, weight: 3 },
      { pattern: /\bAPP_KEY\b/, weight: 1 },
    ],
    why: '`.env` 中的 `APP_KEY` 为空。面板用它加密会话、API 密钥和节点令牌，没有它就无法提供页面。全新安装时，该密钥会在安装过程中生成。',
    fix: [
      '如果是全新安装，请生成密钥。',
      '如果是已有面板，请不要生成新密钥。请从备份中恢复原来的 `APP_KEY`，否则已加密的数据将无法读取。',
    ],
    commands: ['php {path}/artisan key:generate --force'],
    link: { href: '/v2/panel/getting-started#安装-php-依赖', label: '安装 PHP 依赖' },
  },
  {
    id: 'invalid-mac',
    title: '面板的加密密钥已更改',
    where: '面板',
    signals: [
      { pattern: /The MAC is invalid/i, weight: 3 },
      { pattern: /DecryptException/, weight: 3 },
      { pattern: /invalid MAC/i, weight: 3 },
      { pattern: /\bAPP_KEY\b/, weight: 1 },
    ],
    why: '数据库中的数据是用与 `.env` 中不同的 `APP_KEY` 加密的。这几乎总是因为把数据库备份恢复到了新安装中，却没有带上原来的 `.env` 文件。',
    fix: [
      '把原来的 `APP_KEY` 恢复到 `.env`，然后清除配置缓存。',
      '如果原密钥已丢失，加密数据将无法恢复。',
    ],
    commands: ['php {path}/artisan config:clear'],
    link: { href: '/v2/panel/troubleshooting#invalid-mac-异常', label: 'Invalid MAC 异常' },
  },
  {
    id: 'storage-permissions',
    title: '面板无法写入其存储目录',
    where: '面板',
    signals: [
      { pattern: /could not be opened in append mode/i, weight: 3 },
      { pattern: /Failed to open stream: Permission denied/i, weight: 3 },
      { pattern: /Writing to the log file failed/i, weight: 3 },
      { pattern: /file_put_contents\(/i, weight: 2 },
      { pattern: /storage\/(logs|framework)/i, weight: 2 },
      { pattern: /Permission denied/i, weight: 1 },
    ],
    why: 'PHP 以 Web 服务器用户身份运行（Ubuntu 上是 `www-data`），并把日志和缓存的视图写入 `storage/` 下。你以 root 运行的命令（例如 Artisan）可能会在那里创建 `www-data` 无法写入的文件。',
    fix: [
      '重新把面板文件的所有权交给 Web 服务器用户。',
    ],
    commands: ['chown -R www-data:www-data {path}/*'],
    link: { href: '/v2/panel/getting-started#设置权限', label: '设置权限' },
  },
  {
    id: 'database-connection',
    title: '面板无法连接数据库',
    where: '面板',
    signals: [
      { pattern: /SQLSTATE\[HY000\] \[2002\]/, weight: 3 },
      { pattern: /SQLSTATE\[HY000\] \[1045\]/, weight: 3 },
      { pattern: /Access denied for user/i, weight: 3 },
      { pattern: /SQLSTATE/, weight: 1 },
      { pattern: /\b(mariadb|mysql)\b/i, weight: 1 },
    ],
    why: '错误 `2002` 表示面板完全无法连接数据库：MariaDB 未运行，或 `DB_HOST`/`DB_PORT` 有误。错误 `1045` 表示已连接数据库，但用户名或密码被拒绝。MariaDB 用户与主机绑定，因此为 `127.0.0.1` 创建的用户无法匹配到 `localhost` 的连接。',
    fix: [
      '确认 MariaDB 正在运行。',
      '检查 `.env` 中的 `DB_` 配置，或使用安装命令重新输入。',
    ],
    commands: ['systemctl status mariadb', 'php {path}/artisan p:environment:database'],
    link: { href: '/v2/guides/tutorials/mysql-setup', label: '设置 MySQL' },
  },
  {
    id: 'redis-connection',
    title: '面板无法连接 Redis',
    where: '面板',
    signals: [
      { pattern: /\[tcp:\/\/[^\]\s]+:6379\]/, weight: 3 },
      { pattern: /Predis\\Connection/, weight: 3 },
      { pattern: /\bredis\b/i, weight: 2 },
      { pattern: /\b6379\b/, weight: 2 },
    ],
    why: '在推荐配置中，面板把缓存、会话和队列都放在 Redis 中。Redis 停止时，页面会报 `Connection refused [tcp://127.0.0.1:6379]`，队列工作进程也会停止处理任务。',
    fix: [
      '启动 Redis 并设置为开机自启。',
      '之后重启队列工作进程。',
    ],
    commands: ['systemctl enable --now redis-server', 'systemctl restart pteroq'],
    link: { href: '/v2/panel/getting-started#队列工作进程', label: '队列工作进程' },
  },
  {
    id: 'queue-and-schedules',
    title: '后台任务不运行',
    where: '面板',
    signals: [
      { pattern: /pteroq/i, weight: 3 },
      { pattern: /exception was encountered while executing a scheduled task/i, weight: 3 },
      { pattern: /queue:work/i, weight: 2 },
      { pattern: /schedules?\b.*\b(not|never|n't)\b.*\b(run|running|work|fire)/i, weight: 2 },
      { pattern: /e-?mails?\b.*\b(not|never|n't)\b.*\b(sen[dt]|arriv)/i, weight: 2 },
      { pattern: /\bqueue\b/i, weight: 1 },
      { pattern: /\bcron(tab)?\b/i, weight: 1 },
    ],
    why: '计划任务、邮件和其他后台工作依赖两项内容：运行队列工作进程的 `pteroq` 服务，以及每分钟运行面板调度器的 cron 条目。缺少任意一项，任务都会一直等待，页面上也不会报错。',
    fix: [
      '确认 `pteroq` 正在运行，并查看其日志。',
      '确认 root 的 crontab 中包含 `schedule:run` 那一行。',
      '每次更新面板后，重启队列工作进程，以便加载新代码。',
    ],
    commands: ['systemctl status pteroq', 'journalctl -u pteroq -n 50 --no-pager', 'crontab -l'],
    link: { href: '/v2/panel/troubleshooting#计划任务未运行', label: '计划任务不运行' },
  },
  {
    id: 'frontend-not-built',
    title: '面板的前端尚未构建',
    where: '面板',
    signals: [
      { pattern: /Vite manifest has not been generated/i, weight: 3 },
      { pattern: /ManifestDoesNotExistException/, weight: 3 },
      { pattern: /build:production/i, weight: 2 },
      { pattern: /manifest\.json/i, weight: 2 },
    ],
    why: '面板的页面由构建后的 JavaScript 和 CSS 提供。发行包下载和 Docker 镜像已包含这些文件，但从分支或源码检出的面板不包含，因此在构建完成前首次加载页面会失败。',
    fix: [
      '在面板目录中构建前端。需要 Node.js 22.12 或更高版本。',
    ],
    commands: ['cd {path} && npm ci && npm run build:production'],
    link: { href: '/v2/panel/requirements#building-from-source', label: '从源代码构建' },
  },
  {
    id: 'container-dns',
    title: '服务器无法解析域名',
    where: '游戏服务器',
    signals: [
      { pattern: /Temporary failure in name resolution/i, weight: 2 },
      { pattern: /Could not resolve host/i, weight: 2 },
      { pattern: /\bno internet\b/i, weight: 2 },
      { pattern: /\bdns\b/i, weight: 2 },
      { pattern: /\b1\.1\.1\.1\b/, weight: 2 },
      { pattern: /\b(resolve|resolution)\b/i, weight: 1 },
    ],
    why: 'Wings 会为每个容器配置 `docker.network.dns` 中的 DNS 服务器，默认是 `1.1.1.1` 和 `1.0.0.1`。部分主机屏蔽了它们，导致安装脚本无法下载文件，服务器也无法按域名访问任何服务。',
    fix: [
      '找出你的主机实际使用的 DNS 服务器。',
      '替换 `/etc/pterodactyl/config.yml` 中 `docker.network.dns` 下的两个默认值，然后重启 Wings 和服务器。',
    ],
    commands: ['resolvectl status', 'systemctl restart wings'],
    link: { href: '/v2/panel/troubleshooting#servers-have-no-internet-access', label: '服务器无法访问互联网' },
  },
  {
    id: 'crash-loop',
    title: 'Wings 停止重启崩溃的服务器',
    where: '游戏服务器',
    signals: [
      { pattern: /Aborting automatic restart/i, weight: 3 },
      { pattern: /Detected server process in a crashed state/i, weight: 3 },
      { pattern: /Out of memory: true/i, weight: 3 },
      { pattern: /\bcrash(ed|es|ing)?\b/i, weight: 1 },
      { pattern: /exit code/i, weight: 1 },
    ],
    why: '当服务器在没有手动停止的情况下退出时，Wings 会打印退出码以及是否内存不足，然后重新启动它。如果在 `system.crash_detection.timeout` 秒内（默认 60 秒）再次崩溃，Wings 会放弃重启，以免无限循环。`Out of memory: true` 表示服务器需要的内存超过了限制。',
    fix: [
      '查看崩溃信息上方的控制台输出。服务器通常会在这里说明停止原因。',
      '如果内存不足，请提高服务器的内存限制，或降低游戏的设定值。',
    ],
    link: { href: '/v2/wings/configuration#崩溃检测', label: 'Wings 配置：崩溃检测' },
  },
];

export interface Match {
  problem: Problem;
  score: number;
  /** The text that triggered each matching signal, in the order found. */
  hits: string[];
}

/** The way people actually say it, mapped to the way the entries are written. */
const PHRASES: [RegExp, string][] = [
  [/连不上|连不了|连接不了|连接不上|接不上/g, '无法连接'],
  [/起不来|起不了|启动不了|启动不起来|跑不起来/g, '无法启动'],
  [/打不开|进不去|访问不了|访问不到/g, '无法访问'],
  [/登不上|登不进去|登录不了|登不了/g, '无法登录'],
  [/用不了|不能用|不可用/g, '无法使用'],
  [/写不进去|写入不了/g, '无法写入'],
  [/报错|出错|异常/g, '错误'],
];

/** Bigrams of every Chinese run, so a Chinese question can find Chinese copy. */
function cjkTerms(text: string): string[] {
  const terms = new Set<string>();

  for (const run of text.match(/[\u4e00-\u9fff]+/g) ?? []) {
    if (run.length === 1) {
      terms.add(run);
      continue;
    }

    for (let i = 0; i < run.length - 1; i++) terms.add(run.slice(i, i + 2));
  }

  return [...terms];
}

/** A question written the way a reader would ask it, not the way the page states it. */
function normalized(text: string): string {
  return PHRASES.reduce((value, [pattern, replacement]) => value.replace(pattern, replacement), text);
}

/**
 * What a Chinese question is read against: the entry's own copy, with the
 * product written both ways, so 面板 and Panel find the same entry.
 */
function readable(problem: Problem): string {
  return [problem.title, problem.where, problem.why, ...problem.fix]
    .join(' ')
    .toLowerCase()
    .replace(/panel/g, 'panel 面板')
    .replace(/wings/g, 'wings 守护进程 节点');
}

/** Score every problem against the input, best first. */
export function matchProblems(input: string): Match[] {
  const text = input.trim();
  if (text.length < 2) return [];

  const chinese = /[\u4e00-\u9fff]/.test(text);
  const query = chinese ? normalized(text) : text;
  const terms = chinese ? cjkTerms(query) : [];
  const latin = [...new Set(text.toLowerCase().match(/[a-z][a-z0-9_.-]{2,}/g) ?? [])];

  const matches: Match[] = [];
  for (const problem of PROBLEMS) {
    if (problem.unless?.test(text)) continue;

    let score = 0;
    const hits: string[] = [];
    for (const signal of problem.signals) {
      const found = text.match(signal.pattern);
      if (!found) continue;
      score += signal.weight;
      const hit = found[0].trim();
      if (hit && !hits.some((h) => h.toLowerCase() === hit.toLowerCase())) hits.push(hit.length > 60 ? `${hit.slice(0, 57)}...` : hit);
    }

    // Chinese has no error string to match: score it against the entry's own
    // copy instead, and let two matched phrases count as a hit. A product named
    // in the question (wings, docker, redis) has to be in the entry too, or
    // "面板无法连接" would pick up every problem that starts the same way.
    if (score < 2 && chinese) {
      const body = readable(problem);
      const found = terms.filter((term) => body.includes(term));
      const named = latin.every((word) => body.includes(word));

      if (named && found.length >= 2) {
        score += found.length + latin.length * 2;
        // The hit is the question itself: a list of two-character fragments
        // reads like a bug, not like an explanation.
        hits.push(text.length > 60 ? `${text.slice(0, 57)}...` : text);
      }
    }

    if (score >= 2) matches.push({ problem, score, hits });
  }

  return matches.sort((a, b) => b.score - a.score);
}
