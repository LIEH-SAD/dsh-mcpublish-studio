# MCPublish Studio for DeepSeek Harness

把 Minecraft 模组 / 插件发布控制台做成 DeepSeek Harness 的原生插件：界面是 DSH 设置面板里的 React 组件，后端复用原项目零依赖的 Node.js 发布库，同时把同一套能力注册成 **Agent 工具（`mcpublish_*`）**，让大模型可以自己完成「看工作区 → 导入 JAR → 预检 → 发布 → 查记录」。

- 界面入口：**设置 → MCPublish 发布台**（英文界面为 `MCPublish Studio`）。
- 模型入口：六个 `mcpublish_*` 工具，随插件加载自动出现在 Agent 的工具列表里。

## 给大模型的工具

| 工具 | 作用 |
| --- | --- |
| `mcpublish_state` | 读取工作区：凭据是否就绪（只返回布尔值，绝不返回 Token）、已保存项目（含各平台项目 ID）、产物库摘要、最近发布记录 |
| `mcpublish_projects` | `list` / `save` / `delete` 项目；按 id 保存时只更新传入的字段 |
| `mcpublish_artifacts` | `list` / `inspect` / `import` / `delete` 产物；`import` 接收本机绝对路径，把 JAR/ZIP 复制进产物库、解析元数据、按 SHA-256 去重（不会执行 JAR 内代码） |
| `mcpublish_publish` | 预检或正式发布。`dryRun` 是必填参数：`true` 只做完整校验、不发任何网络请求；`false` 才真正发布到 Modrinth / CurseForge / GitHub Releases / Hangar / Webhook。逐目标结果与脱敏日志随运行记录一起返回 |
| `mcpublish_runs` | `list` / `get` / `delete` 发布记录；`get` 返回完整结果与日志 |
| `mcpublish_workflow` | 根据 release 与 targets 生成上游 `Kir-Antipov/mc-publish@v3.3` 的 GitHub Actions 工作流文本（只返回文本，不写文件、不提交） |

设计要点：

- **一次实现，两个调用方**：`lib/operations.js` 里的操作同时被浏览器界面（`lib/routes.js` 的 JSON API）和 Agent 工具（`lib/tools.js`）调用，校验、存储、副作用只有一份实现。
- **Token 不进模型上下文**：`mcpublish_publish` 的参数 schema 里没有任何 Token 字段，工具结果与运行记录也不包含 Token。宿主按「显式请求值 → DSH 凭据库记录 → 环境变量」的顺序解析每个平台的 Token。
- **发布需要明确选择**：工具强制要求 `dryRun: true/false`，描述里建议先预检；正式发布是真实的外部写操作。
- **参数严格**：所有工具 `additionalProperties: false`，发布目标的字段按平台收敛（Modrinth/CurseForge `projectId`、GitHub `repo/tag/commitish/draft/prerelease/updateExisting`、Hangar `slug/channel`、Webhook `url`）。
- **返回值有界**：`mcpublish_state` 默认只带最近 5 条记录、最多 80 个产物摘要；`mcpublish_publish` 返回的日志最多保留最后 80 行并给出 `logCount`；完整信息用 `mcpublish_runs get` 取。

对话里可以直接说，例如：

> 用 MCPublish 把 `build/libs/mymod-1.2.0.jar` 发布到 Modrinth（项目 `JcFzvVLC`），先 Dry Run 给我看结果。

模型会先调 `mcpublish_state`（或 `mcpublish_artifacts import`）拿到 `artifactId` 与项目 ID，再调 `mcpublish_publish { dryRun: true, … }`，经你确认后再 `dryRun: false`。

## 界面功能

设置分区内置六个页签：

| 页签 | 能做什么 |
| --- | --- |
| 概览 | 产物 / 项目 / 成功发布 / 已交付文件统计，平台凭据就绪状态，最近发布与新手指引 |
| 新建发布 | 拖入或选择 JAR/ZIP 上传、自动解析模组元数据、选择主产物、填写版本与兼容范围、选择发布目标、写更新日志、Dry Run 预检并发布 |
| 项目 | 新建 / 编辑 / 删除项目，保存各平台项目 ID 与默认 loader、游戏版本，一键载入发布表单 |
| 产物 | 上传、搜索、查看元数据与哈希、下载、删除产物，一键用于发布 |
| 发布记录 | 按结果筛选历史发布，查看各平台结果、文件与脱敏日志，复制日志或删除记录 |
| 凭据与工具 | 管理 Modrinth / CurseForge / GitHub / Hangar Token，同步到 DSH 凭据库，生成 mc-publish 工作流，查看服务信息与本地数据操作 |

支持的发布目标：**Modrinth、CurseForge、GitHub Releases、Hangar、自定义 Webhook**。

语言、浅色/深色主题与字号跟随 DeepSeek Harness 自身的设置。原「设置」页整体搬进设置面板并改名为「凭据与工具」，以免与 DSH 的设置混淆。

几个行为细节：

- **载入项目是按项目替换目标**：项目里没有配置的平台会被关闭并清空项目 ID / slug / 仓库，避免把 B 项目的版本误发到 A 项目的目标；Token 与自定义 Webhook 不受影响，loader 与游戏版本替换为项目默认值。
- **自定义 Webhook 的 Bearer Token 是可选的**：不填也能直接发布，其他四个平台在非 Dry Run 时仍要求 Token。
- 客户端预检失败时，摘要卡会滚动到视野内并在底部发布条给出错误提示；部分平台失败会显示「部分成功」警告而不是成功提示。
- 项目编辑表单有未保存修改时，关闭、Esc 或点击遮罩会先询问是否放弃；批量上传结束会汇总成功 / 失败 / 重复数量。

## 凭据与数据

Token 有两个存放位置：

1. **当前浏览器（DSH 桌面端渲染进程）的 localStorage**：输入时默认保存在这里，不会写入 `store.json`，不会出现在发布历史，日志中的 Token 会被脱敏。
2. **本机 DSH 凭据库（`ctx.credentials` 的 `api-key` 记录）**：在「凭据与工具」里点击 **保存凭据** 会把当前填写的 Token 同步写入 DSH 凭据库，键名为 `dsh-mcpublish-studio/<platform>-token`；点击 **清除** 会同时删除浏览器与凭据库里的记录。只有存进凭据库（或设置为环境变量）的 Token，Agent 助手的 `mcpublish_publish` 才能使用。

环境变量同样生效，并会优先于空白的界面输入：`MODRINTH_TOKEN`、`CURSEFORGE_TOKEN`、`GITHUB_TOKEN`、`HANGAR_TOKEN`。界面会以徽标显示已就绪，但绝不回显值。

运行时数据默认写入 `~/.dsh/mcpublish-studio/`（即 `$DSH_HOME/mcpublish-studio`）：`store.json`、`artifacts/<id>/<文件名>`。可用 `MCP_DATA_DIR` 改到别处；单文件上限默认 200 MiB，可用 `MCP_MAX_UPLOAD` 调整。想沿用原独立版的数据，把原来的 `store.json` 与 `artifacts/` 复制到该目录后刷新即可。

可选 API 基地址：`MCP_MODRINTH_API`、`MCP_CURSEFORGE_API`、`MCP_GITHUB_API`、`MCP_HANGAR_API`。

## 架构

```
mcpublish-studio-plugin/
├── package.json            # dsh.bundle.patch + dsh.client + exports（./client、./locale、./icon）
├── cordis.patch.yml        # 插入 Host 行 id: mcpublish-studio
├── icon.svg                # 插件图标
├── locale/                 # 插件管理器的标题与描述（en / zh）
├── lib/
│   ├── index.js            # Host 入口：初始化存储，注册 webServer 路由与 Agent 工具
│   ├── routes.js           # /mcpublish-studio/api/* JSON API（含 /tokens 凭据同步）
│   ├── operations.js       # 界面与工具共用的操作：项目、产物导入、发布、记录、工作流
│   ├── tools.js            # 六个 mcpublish_* Agent 工具定义（参数 schema + 结果汇总）
│   ├── tokens.js           # DSH 凭据库读写与 Token 解析辅助
│   ├── config.js           # 数据目录默认 $DSH_HOME/mcpublish-studio
│   ├── store.js / publisher.js / metadata.js / zip.js / workflow.js / util.js / errors.js
│   ├── platforms/          # Modrinth / CurseForge / GitHub / Hangar / Webhook 适配器
│   └── client.js           # 构建产物：单个浏览器模块，注册 settings.section 与 settings.section.icon
├── client-src/             # 客户端源码（React JSX）
│   ├── index.jsx           # 槽位注册
│   ├── app.jsx             # 分区外壳、页签、状态与操作
│   ├── api.js / store.js / i18n.js / styles.js / ui.jsx / shared.jsx
│   ├── locales/            # 原项目 zh-CN / en 字典
│   └── views/              # overview / release / projects / artifacts / runs / settings
├── scripts/build-client.mjs
└── test/                   # Host API、Agent 工具、草稿规则与客户端渲染测试
```

- Host 半使用 `webServer.register({ kind: 'prefix', path: '/mcpublish-studio/api', auth: 'required' })`，只接受本机、已认证的 DSH owner 页面（回环地址检查 + `peer.principal.kind === 'owner'`）。Agent 工具走 DSH 自己的工具注册表、权限与审批链路。
- 工具在 `ctx.inject(['tools'], …)` 中通过 `ctx.tools.register(definition)` 注册；`tools` 或 `credentials` 服务缺席时界面与发布 API 仍可工作，只是工具不出现 / 无法写入凭据库。
- Client 半通过 `ctx.slots.inject('settings.section', …)` 注册分区（id `mcpublish-studio`，order 36），并用 `settings.section.icon` 提供导航图标；界面样式只使用 DSH 的主题 token（`--dsw-alias-*`），自动适配浅色/深色主题。
- 发布草稿与 Token 使用 `mcpublish.*` 前缀的 localStorage 键；草稿自动保存。

## 开发

```powershell
# 在插件目录内
npm install --no-save esbuild       # 仅构建客户端时需要（若工作区 ../.tools 已有 esbuild 可跳过）
node scripts/build-client.mjs       # 重新生成 lib/client.js
node --test test/host.test.mjs      # Host API 集成测试（真实 HTTP + 临时数据目录）
node --test test/tools.test.mjs     # Agent 工具：schema、导入、预检、凭据解析、记录
node --test test/client.test.mjs    # 打包产物契约 + 中英文服务端渲染冒烟测试
node --test test/store.test.mjs     # 草稿规则：项目切换替换目标、Webhook 可选 Token 等
# 或一次跑完（在插件目录内）
node --test test/host.test.mjs test/tools.test.mjs test/client.test.mjs test/store.test.mjs
```

修改 `lib/client.js` 后，运行中的 DSH 桌面端会通过 client-hmr 的 bundle 轮询自动重载该客户端入口；Host 侧代码（含工具）改动需要一次插件重载（在插件管理里重新启用该行，或重启 DeepSeek Harness）。

## 已知限制

- Agent 工具只读取 **DSH 凭据库或环境变量** 里的 Token；仅在浏览器里输入、未点「保存凭据」的 Token 对工具不可见。
- 工具不读取浏览器里尚未发布的表单草稿；模型会从 `mcpublish_projects`、`mcpublish_artifacts` 与产物元数据自行拼装发布参数。
- `mcpublish_artifacts import` 会读取模型给出的本机绝对路径（上限 200 MiB），请只在你信任的会话里使用；它只解析 ZIP 元数据，不执行其中内容。
- `mcpublish_publish` 的逐目标失败会以 `results` 里的失败状态返回，而不是让整个工具报错；`partial` 表示部分平台失败，成功平台不受影响，重试前先看明细。
- 自定义 Webhook 载荷里的 `downloadUrl` 指向本机 DSH 源，接收方需要能带着 DSH 会话访问，或改用其他方式取文件。
- 发布是同步请求，界面在等待期间显示进行中状态，不支持取消或队列；Hangar 为实验性支持。
- 界面尚未经过真人截图验收（开发环境的桌面授权超时）；Host API、Agent 工具与客户端渲染有自动化测试覆盖。

## 来源与许可

后端发布库与界面中英文文案来自用户提供的 `MCPublishWeb-main`（MIT，受 [Kir-Antipov/mc-publish](https://github.com/Kira-NT/mc-publish) 启发）。本插件以 [MIT](LICENSE) 许可发布。
