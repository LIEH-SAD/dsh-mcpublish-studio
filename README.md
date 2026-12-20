# MCPublish Studio for DeepSeek Harness

把 Minecraft 模组 / 插件发布控制台做成 DeepSeek Harness 的原生插件：所有页面都是 DSH 设置面板里的 React 组件，后端复用原项目零依赖的 Node.js 发布库。

打开 **设置 → MCPublish 发布台**（英文界面为 `MCPublish Studio`）即可使用。

## 功能

插件设置分区内置六个页签：

| 页签 | 能做什么 |
| --- | --- |
| 概览 | 查看产物 / 项目 / 成功发布 / 已交付文件统计，平台凭据就绪状态，最近发布与新手指引 |
| 新建发布 | 拖入或选择 JAR/ZIP 上传、自动解析模组元数据、选择主产物、填写版本与兼容范围、选择发布目标、写更新日志、Dry Run 预检并发布 |
| 项目 | 新建 / 编辑 / 删除项目，保存各平台项目 ID 与默认 loader、游戏版本，一键载入发布表单 |
| 产物 | 上传、搜索、查看元数据与哈希、下载、删除产物，一键用于发布 |
| 发布记录 | 按结果筛选历史发布，查看各平台结果、文件与脱敏日志，复制日志或删除记录 |
| 凭据与工具 | 管理 Modrinth / CurseForge / GitHub / Hangar Token，生成 mc-publish GitHub Actions 工作流，查看服务信息与本地数据操作 |

支持的发布目标：**Modrinth、CurseForge、GitHub Releases、Hangar、自定义 Webhook**。

> 语言、浅色/深色主题与字号跟随 DeepSeek Harness 自身的设置，插件不再单独保存外观偏好。原来的「设置」页整体搬进了 DSH 设置面板的这个分区，页签改名为「凭据与工具」以免与 DSH 的设置混淆。

几个行为细节：

- **载入项目是按项目替换目标**：项目里没有配置的平台会被关闭并清空项目 ID / slug / 仓库，避免把 B 项目的版本误发到 A 项目的目标；Token 与自定义 Webhook 不受影响，loader 与游戏版本替换为项目默认值。
- **自定义 Webhook 的 Bearer Token 是可选的**：不填也能直接发布，其他四个平台在非 Dry Run 时仍要求 Token。
- 客户端预检失败时，摘要卡会滚动到视野内并在底部发布条给出错误提示；部分平台失败会显示「部分成功」警告而不是成功提示。
- 项目编辑表单有未保存修改时，关闭、Esc 或点击遮罩会先询问是否放弃；批量上传结束会汇总成功 / 失败 / 重复数量。

## 凭据与数据

- 在设置页填写的 Token 保存在**当前浏览器（DSH 桌面端渲染进程）的 localStorage**，不会写入插件的 `store.json`，也不会出现在发布历史里；日志中的 Token 会被脱敏。
- 也可以改用环境变量：`MODRINTH_TOKEN`、`CURSEFORGE_TOKEN`、`GITHUB_TOKEN`、`HANGAR_TOKEN`。已设置的环境变量会在界面上以「已就绪」标出，但不会回显值。
- 运行时数据默认写入 `~/.dsh/mcpublish-studio/`（即 `$DSH_HOME/mcpublish-studio`）：`store.json`、`artifacts/<id>/<文件名>`。可用 `MCP_DATA_DIR` 改到别处；单文件上限默认 200 MiB，可用 `MCP_MAX_UPLOAD` 调整。
- 想沿用原独立版的数据，把原来的 `store.json` 与 `artifacts/` 复制到上述数据目录后点刷新即可。
- 可选 API 基地址：`MCP_MODRINTH_API`、`MCP_CURSEFORGE_API`、`MCP_GITHUB_API`、`MCP_HANGAR_API`。

## 架构

```
mcpublish-studio-plugin/
├── package.json            # dsh.bundle.patch + dsh.client + exports（./client、./locale、./icon）
├── cordis.patch.yml        # 插入 Host 行 id: mcpublish-studio
├── icon.svg                # 插件图标
├── locale/                 # 插件管理器的标题与描述（en / zh）
├── lib/
│   ├── index.js            # Host 入口：初始化存储，在 DSH webServer 上注册受保护的前缀路由
│   ├── routes.js           # /mcpublish-studio/api/* JSON API（源自原 server/app.js）
│   ├── config.js           # 数据目录改为 $DSH_HOME/mcpublish-studio
│   ├── store.js / publisher.js / metadata.js / zip.js / workflow.js / util.js / errors.js
│   ├── platforms/          # Modrinth / CurseForge / GitHub / Hangar / Webhook 适配器
│   └── client.js           # 构建产物：单个浏览器模块，注册 settings.section 与 settings.section.icon
├── client-src/             # 客户端源码（React JSX，无 JSX 以外的框架依赖）
│   ├── index.jsx           # 槽位注册
│   ├── app.jsx             # 分区外壳、页签、状态与操作
│   ├── api.js / store.js / i18n.js / styles.js / ui.jsx / shared.jsx
│   ├── locales/            # 复用原项目 zh-CN / en 字典
│   └── views/              # overview / release / projects / artifacts / runs / settings
├── scripts/build-client.mjs
└── test/                   # Host API 集成测试 + 客户端渲染冒烟测试
```

- Host 半使用 `webServer.register({ kind: 'prefix', path: '/mcpublish-studio/api', auth: 'required' })`，只接受本机、已认证的 DSH owner 页面（回环地址检查 + `peer.principal.kind === 'owner'`）。
- Client 半通过 `ctx.slots.inject('settings.section', …)` 注册分区（id `mcpublish-studio`，order 36），并用 `settings.section.icon` 提供导航图标；界面样式只使用 DSH 的主题 token（`--dsw-alias-*`），因此自动适配浅色/深色主题。
- 发布草稿与 Token 使用 `mcpublish.*` 前缀的 localStorage 键；草稿自动保存。

## 开发

```powershell
# 在插件目录内
npm install --no-save esbuild       # 仅构建客户端时需要（若工作区 ../.tools 已有 esbuild 可跳过）
node scripts/build-client.mjs       # 重新生成 lib/client.js
node --test test/host.test.mjs      # Host API 集成测试（真实 HTTP + 临时数据目录）
node --test test/client.test.mjs    # 打包产物契约 + 中英文服务端渲染冒烟测试
node --test test/store.test.mjs     # 草稿规则：项目切换替换目标、Webhook 可选 Token 等
# 或一次跑完（在插件目录内）
node --test test/host.test.mjs test/client.test.mjs test/store.test.mjs
```

修改 `lib/client.js` 后，运行中的 DSH 桌面端会通过 client-hmr 的 bundle 轮询自动重载该客户端入口；如果当前会话里没有生效，重新打开一次 DeepSeek Harness 即可。

## 已知限制

- 界面与发布数据仅在本机；API 依赖 DSH 的登录态。自定义 Webhook 载荷里的 `downloadUrl` 指向本机 DSH 源，接收方需要能带着 DSH 会话访问，或改用其他方式取文件。
- 原独立版的「语言 / 主题」外观设置不再出现（由 DSH 接管）；原 `.env` 仍可从插件根目录读取，但推荐直接用环境变量或界面。
- 发布是同步请求，界面在等待期间显示进行中状态，不支持取消或队列；Hangar 为实验性支持。
- 没有单独的账号体系；不要在共享的 DSH 管理员会话里保存敏感 Token。

## 来源与许可

后端发布库与界面中英文文案来自用户提供的 `MCPublishWeb-main`（MIT，受 [Kir-Antipov/mc-publish](https://github.com/Kira-NT/mc-publish) 启发）。字体与上游许可说明见原项目；本插件不打包字体资源。本插件同样以 [MIT](LICENSE) 许可发布。
