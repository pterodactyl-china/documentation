<p align="center">
  <a href="https://pterodactyl.top">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/assets/logo-dark.svg">
      <img alt="Pterodactyl-China" src=".github/assets/logo-light.svg" height="72">
    </picture>
  </a>
</p>

![GitHub Workflow Status](https://img.shields.io/github/actions/workflow/status/pterodactyl-china/documentation/pages.yml?label=Deploy&style=for-the-badge&branch=master)
![GitHub contributors](https://img.shields.io/github/contributors/pterodactyl-china/documentation?style=for-the-badge)

# Pterodactyl-China 文档

本仓库是 [pterodactyl.top](https://pterodactyl.top) 的源码：Panel 与 Wings 的安装、运行和扩展，涵盖 2.0 与 1.x。

Pterodactyl® 是一个使用 PHP、React 和 Go 构建的免费开源游戏服务器管理面板。它在设计上注重安全，
把每个游戏服务器运行在独立的 Docker 容器中，同时给用户一个美观、直观的界面。

## 文档

* [安装 Panel](https://pterodactyl.top/v2/panel/getting-started)
* [安装 Wings](https://pterodactyl.top/v2/wings/installing)
* [从 1.x 升级](https://pterodactyl.top/v2/upgrading/upgrading-from-v1)
* [扩展](https://pterodactyl.top/v2/extensions)
* [API 参考](https://pterodactyl.top/v2/api)
* [1.x 文档](https://pterodactyl.top/v1)
* 或者到 [翼龙中国社区](https://pterodactyl.top/community) 寻求帮助

要让 AI 助手读文档，在任意页面地址后加上 `.md` 即可得到该页的 Markdown 版本，
[`/llms.txt`](https://pterodactyl.top/llms.txt) 列出了所有页面。

## 编辑页面

每一页底部都有一个 **在 GitHub 上编辑** 链接。页面是 MDX 文件：

| 目录              | 内容            |
| ----------------- | --------------- |
| `content/docs/v2` | Pterodactyl 2.0 |
| `content/docs/v1` | Pterodactyl 1.x |

每个目录下的 `meta.json` 决定页面在侧边栏中的顺序。每一页都以标题和一句话描述开头：

```mdx
---
title: 升级 Wings
description: 将 Wings 更新到较新的版本。
---
```

句子要短、要直白，新增的每条命令都要自己跑一遍再提交。此外，页面还可以使用：

* `<Callout type="warn">` 提示读者不能忽略的内容。
* 以 `[step]` 结尾的标题。同一层级上连续出现的这类标题会变成编号步骤。
* 能填入读者配置的代码块。在命令里写 `<domain>`、`php8.3` 和 `/var/www/pterodactyl`，
  页面上的 `<SetupPanel />` 让读者把它们换成自己的值。
* `<ShowFor webserver="nginx">`，只向使用该配置的读者显示一段内容。

## 本地运行

需要 Node.js 24。

```bash
npm ci
npm run dev
```

然后打开 http://localhost:3000。提交 PR 前先确认站点仍能构建：

```bash
npm run types:check
npm run build
```

### API 参考

2.0 的 API 参考由 `openapi-v2.json` 生成，该文件来自 Panel。要更新它，先在 Panel 仓库里运行
`composer docs:openapi`，再让 `api:sync` 指向那个仓库：

```bash
npm run api:sync -- ../panel
```

## 部署

每次推送 `master` 都会部署两次：

* **GitHub Pages**（`.github/workflows/pages.yml`）带着 `PAGES_BUILD=1` 执行 `npm run build` 做静态导出
  （即 `next.config.mjs` 中的 `output: 'export'`），发布在 <https://pterodactyl.top>。
  `scripts/pages-postbuild.mjs` 随后写入重定向桩页和 Markdown 副本，并删掉 RSC 预取产物。
  Pages 只能提供文件，所以搜索在浏览器里针对构建期导出的索引运行。
* **Docker**（`.github/workflows/docker-release.yml`）用不带环境变量的 `npm run build` 打包并推送
  `ghcr.io/pterodactyl-china/documentation`，标签为 `latest` 和 `sha-<commit>`。fork 里没有配置部署仓库的
  secret 时，它的通知步骤会被跳过。
