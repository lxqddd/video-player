<div align="center">

<img src="docs/logo.png" alt="Nocturne — A Private Screening Room" width="760" />

# Nocturne

**一间只属于你的私人放映室。**

用 Electron + Vite + React 打造的本地视频播放器，为你的本地影像建立一份优雅的「胶片目录」。

[![Build & Package](https://github.com/lxqddd/video-player/actions/workflows/build.yml/badge.svg)](https://github.com/lxqddd/video-player/actions/workflows/build.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-e7a13c.svg)](LICENSE)

</div>

![Nocturne 播放界面](docs/preview.png)

## 功能

- **导入目录**：一次可选择多个文件夹，递归扫描视频文件；导入后自动展开完整目录树，左侧列表可逐个文件夹展开 / 收起，也可一键折叠为窄轨道，或通过搜索框过滤片目。支持直接把文件夹拖进窗口，也支持移除单个索引根目录（不会删除磁盘文件）。
- **倍速播放**：0.25× – 3× 共十档放映速率，提供弹出式速率菜单，`Rate` 按钮与 `,` / `.` 快捷键随时微调；倍速会被记住，并作用于下一部影片。
- **完整的播放控制**：播放 / 暂停、前后 10 秒、上一部 / 下一部、可拖拽的进度条（带缓冲显示与悬停时间预览）、音量、静音、画中画、全屏（全屏下控制台自动隐藏）。
- **续播与自动连播**：每 4 秒记录一次播放位置，切换影片或暂停时立即保存；重新打开应用会自动恢复上次的片库与影片，并从上次的位置继续。默认开启自动连播：一部播完自动切到片库中的下一部，播到最后一部后回到第一部循环播放；控制台右侧的 `AUTO / 连播` 按钮可随时开关（开关状态会被记住），关闭后影片播完停在片尾，再次播放从头开始。
- **中英文切换**：界面右上角的 `EN / 中文` 分段开关可在英文与简体中文之间即时切换，无需重启。侧栏、控制台、空状态、拖放提示、快捷键手册、错误提示、Toast 以及 macOS 应用菜单、托盘菜单和文件选择对话框都会跟随语言；首次启动按系统语言自动选择，手动选择后会被记住。
- **菜单栏托盘**：macOS 菜单栏常驻适配深浅色模式的模板图标，可快速显示主窗口、导入文件夹、展开 / 收起索引或退出应用。
- **检查更新**：顶栏 `更新 / Updates` 按钮、应用菜单与托盘菜单都可触发检查更新。只在你主动点击时向 GitHub Releases 查询最新版本；有新版本时展示当前 / 最新版本号、发布日期、整理后的更新说明，并推荐匹配当前 Mac 芯片（Apple Silicon / Intel）的 DMG 安装包，同时提供 ZIP 与 Release 链接（通过系统浏览器下载，不静默安装）。
- **本地与隐私**：播放不发起任何网络请求。渲染进程通过自定义 `vid://` 协议流式读取视频（支持 HTTP Range 请求），主进程只放行已导入目录内的视频文件，其余请求一律 `403`；只有主动检查更新时会访问 GitHub API。
- **键盘手册**：按 `?` 打开内置快捷键手册。
- **响应式 + PWA**：同一套界面既跑在 Electron 里，也能构建为可安装到 iOS 主屏幕的 Web 应用。

## macOS 与 iOS

| 平台 | 方案 | 产物 |
| --- | --- | --- |
| **macOS** | Electron 原生桌面应用（Apple Silicon 与 Intel 分别打包） | `Nocturne-<version>-arm64.dmg` / `.zip`、`Nocturne-<version>-x64.dmg` / `.zip` |
| **iOS / iPadOS** | 同一套 React 界面的 Web / PWA 构建，Safari「添加到主屏幕」后以独立应用方式运行 | `nocturne-web-pwa`（即 `dist-web/` 静态站点） |

> **说明**：Electron 只能打包桌面端（macOS / Windows / Linux），**无法生成 iOS 应用**。因此 iOS 端采用 PWA 方案：
> 将 `dist-web/` 部署到任意 HTTPS 静态站点（GitHub Pages、Cloudflare Pages、Vercel 等），在 iPhone / iPad 的 Safari 中打开并选择「分享 → 添加到主屏幕」。
> 在 iOS 上，点击 **导入文件夹 / Import folder** 会调用系统「文件」选择器一次导入多个视频（iOS 的文件选择器不支持选择整个文件夹，因此列在一个根目录下）；倍速、展开 / 收起、进度条、全屏、续播、自动连播与中英文切换等均可用。受浏览器安全限制，Web 端的片库与播放进度不会跨会话持久化。
> 如果目标是上架 App Store 的原生 iOS 应用，需要另用 Swift 或 Capacitor / React Native 单独封装，这超出了 Electron 的能力范围。

## 下载与安装

- **GitHub Releases**：每次推送到 `main`，工作流会自动构建并把 arm64 / x64 的 DMG 与 ZIP，以及 Web / iOS 用的 `nocturne-web-pwa.zip` 发布到 GitHub Release（标签取自 `package.json` 版本号，如 `v1.0.0`；同版本重复构建会覆盖刷新产物）。
- **Actions Artifacts**：产物发布到 Release 后，工作流会自动删除本次运行产生的 Artifacts，不再在 Actions 页面保留下载副本（见[打包与发布](#打包与发布)）。

当前 macOS 安装包**未签名、未公证**。首次打开时请右键点击 `Nocturne.app` →「打开」，或执行：

```bash
xattr -dr com.apple.quarantine /Applications/Nocturne.app
```

## 本地开发

需要 Node.js ≥ 22.12。

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run dev:web
```

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 启动 Electron 桌面应用（热更新） |
| `npm run dev:web` | 在浏览器中调试 Web / PWA 版 |
| `npm run build` | 类型检查并构建 Electron 主进程、预加载脚本与渲染进程到 `out/` |
| `npm run build:web` | 类型检查并构建静态 Web 应用到 `dist-web/` |
| `npm run test:ui` | Electron 端到端检查（先执行 `npm run build`） |
| `npm run icons` | 由 `build/icon.svg` 重新生成应用图标、PWA 图标、托盘图标与 `build/icon.icns` |

> 如果首次启动停在 `Downloading Electron binary...`（GitHub Releases 访问不畅），可以先通过镜像预下载 Electron 二进制，再正常启动：

```bash
ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/ npx electron --version
```

### 端到端检查

`scripts/ui-check.mjs` 使用 Playwright 驱动真实的 Electron 应用，隔离用户数据目录，覆盖：空状态 → 导入目录（真实 IPC 路径）→ 目录树展开 / 收起 → 侧栏折叠与 `⌘B` → 播放 / 暂停 → 倍速菜单与 `,` `.` 快捷键 → 自动连播（真实播完切到下一部、关闭开关后停在片尾、最后一部回到第一部循环）→ 进度条跳转 → 中英文切换（含手册与更新弹窗翻译、重启后语言记忆）→ `vid://` Range 206 流式响应 → 越权文件 403 → 快捷键手册 → 检查更新（本地模拟 GitHub Release feed：发现新版本、已是最新、尚无 Release、外链白名单）→ 退出重启后的片库恢复、连播偏好恢复与断点续播。

```bash
npm run build
```

```bash
npm run test:ui
```

## 打包与发布

GitHub Actions 工作流位于 [`.github/workflows/build.yml`](.github/workflows/build.yml)：

1. **verify**（Ubuntu）：`npm ci` → 类型检查 → 构建 `dist-web`（iOS 可用的 PWA）并上传为 `nocturne-web-pwa`；Pull Request 只运行到此为止。
2. **package-macos**（`macos-latest`）：在同一个作业里依次构建应用并用 electron-builder 生成 arm64 与 x64 的未签名 DMG / ZIP（顺序执行可避开 macOS 并发 runner 排队超时），分别上传为 `Nocturne-macOS-arm64`、`Nocturne-macOS-x64`。
3. **release**（推送到 `main` 或手动触发）：汇总两个架构的安装包并把 Web PWA 压缩为 `nocturne-web-pwa.zip`，创建或更新 `v<version>` 的 GitHub Release（含 `Nocturne-<version>-arm64/x64.dmg/.zip` 与 `nocturne-web-pwa.zip`），随后通过 GitHub API 删除本次运行的全部 Artifacts。

本地打包与 CI 等价：

```bash
npm run package:mac:arm64
```

```bash
npm run package:mac:x64
```

产物输出到 `release/<version>/`。如需正式签名与公证，请移除 `electron-builder.yml` 中的 `identity: null`，并在仓库 Secrets 中配置 `CSC_LINK`、`CSC_KEY_PASSWORD` 及 Apple 公证凭据。

发布一个新版本：将 `package.json` 中的 `version` 递增后推送到 `main`（例如 `1.1.0` 会创建 `v1.1.0` 的 Release）；同一版本重复推送会覆盖更新该 Release 的安装包。

## 快捷键

| 按键 | 作用 |
| --- | --- |
| `Space` / `K` | 播放 / 暂停 |
| `←` / `→` | 后退 / 前进 5 秒（按住 `Shift` 为 30 秒） |
| `J` / `L` | 后退 / 前进 10 秒 |
| `Home` / `End` | 回到片头 / 跳到片尾 |
| `N` / `P` | 下一部 / 上一部 |
| `M` | 静音 |
| `F` | 全屏 / 退出全屏 |
| `,` / `.` | 减速 / 加速（按档位调整倍速） |
| `/` | 聚焦片目过滤框 |
| `⌘ O` | 导入文件夹 |
| `⌘ B` | 展开 / 收起左侧索引 |
| `?` | 快捷键手册 |

## 支持的视频格式

索引扫描会识别 `mp4`、`m4v`、`mov`、`webm`、`mkv`、`avi`、`ogv`、`wmv`、`flv`、`mpg`、`mpeg`、`ts`、`m2ts`、`mts`、`3gp`。

实际能否播放取决于 Electron 内置 Chromium 的解码能力：H.264 / AAC 编码的 MP4、M4V，VP8 / VP9 / AV1 的 WebM，以及多数 MOV 可以流畅播放；HEVC、部分 MKV、AVI、WMV 等可能因缺少解码器而无法播放。遇到这种情况，放映区会给出明确的错误提示与「重试」按钮，而不是静默失败。

## 技术栈与结构

- **Electron 45** + **electron-vite 6** + **Vite 8** + **React 19** + **TypeScript**
- 自定义 `vid://` 协议：主进程校验允许目录后以 Range 方式流式读取本地视频
- 片库持久化于 `userData/library.json`；倍速、音量、自动连播、语言、侧栏状态与断点续播保存在 `localStorage`
- 轻量自研 i18n：类型安全的 `MessageKey` 词条表（`en` / `zh`），语言状态同步到 `<html lang>`（驱动中文排版覆写）与主进程菜单
- 字体通过 Fontsource 离线打包：**Fraunces**（标题与速率）与 **IBM Plex Mono**（界面与元数据）；中文回退到宋体 / 苹方等系统字体
- 打包：**electron-builder 26**（DMG + ZIP，arm64 / x64）
- 测试：**playwright-core** 驱动 Electron

```text
src/
├── shared/types.ts          # 主进程 / 渲染进程共享类型
├── main/
│   ├── index.ts             # 窗口、菜单、菜单栏托盘、IPC、生命周期
│   ├── library.ts           # 目录递归扫描与自然排序
│   ├── media.ts             # vid:// 协议、Range 流与路径白名单
│   ├── store.ts             # library.json 读写
│   └── updater.ts           # 检查 GitHub Releases 更新与版本比较
├── preload/index.ts         # contextBridge 暴露的最小 API
└── renderer/
    ├── index.html           # PWA 元数据
    ├── public/              # 图标与 manifest
    └── src/
        ├── App.tsx          # 片库、播放引擎、拖放、快捷键
        ├── styles.css       # Nocturne 视觉系统
        ├── components/      # Sidebar / Deck / Stage 相关组件
        └── lib/             # 目录树、Web 导入、存储、i18n 词条表、格式化
```

## 设计说明

界面以「午夜私人放映室」为概念：近黑的暖炭底色、纸白文字与放映机琥珀色；Fraunces 斜体衬线字用于片名与速率，IBM Plex Mono 用于场记式的元数据标签；屏幕四角有胶片定位框，进度条上的滑块是一枚菱形定位标记，播放时播放键外圈的虚线环像片盘一样缓慢转动。

Logo 名为「月轮放映」：一轮琥珀色新月由左侧弧面上的五枚胶片齿孔定义成胶片卷盘，弯月怀抱中嵌着纸白色的播放三角，右上角的四芒星呼应 Nocturne 的夜色。应用图标、macOS 菜单栏托盘图标、DMG 安装界面（含背景与卷宗图标）、PWA 图标与侧栏品牌标记均使用这一图形。

## 许可

[MIT](LICENSE) © lxqddd

字体 Fraunces 与 IBM Plex Mono 依据 SIL Open Font License 授权。
