# Study Loop Panel（Obsidian 侧边栏）

把插件市场面板挂进 Obsidian 右侧栏：看插件状态、到期复习卡、快捷入口。

## 安装位置

```
E:/学习/笔记/Anything/.obsidian/plugins/study-loop-panel/
├── main.js
├── manifest.json
└── styles.css
```

已加入 `community-plugins.json` 启用列表。

## 启用

1. Obsidian 里按 `Ctrl+P` → 输入 "Reload app without saving"（或直接重启 Obsidian）。
2. 左侧/右侧栏会出现 **毕业帽图标**，点击打开面板。
3. 没看到的话：设置 → 第三方插件 → 找到 "Study Loop Panel" → 启用。

## 面板内容

| 区域 | 内容 |
|---|---|
| 顶部 | 面板服务在线/离线状态、刷新按钮 |
| 统计 | 插件数（启用/总数）、工具数、今日到期数 |
| 今日到期 | 卡片列表，点击直接打开 `20_Notes/<card-id>.md` |
| 插件 | 名称、版本、启用状态、工具标签、启用/禁用按钮 |
| 底部 | 打开 DeepTutor、打开完整面板 |

## 自动启动面板服务

第一次打开时如果面板没运行，插件会尝试用项目里的 Python **自动拉起** `src/plugin-panel/server.py`（端口 3783），2.5 秒后重试。无需手动开。

依赖：项目路径写死在 `main.js` 的 `PROJECT_ROOT`（当前 `D:/SP/Desktop/项目`）。项目搬家时改这一行。

## 数据链路

```
Obsidian 侧边栏
   └─ HTTP → 127.0.0.1:3783（plugin-panel）
        ├─ data/user/settings/plugins.json（插件状态）
        ├─ ~/.study-loop/config.json（vault/证据/账本路径）
        └─ review.sqlite3（到期卡）
```

## 已知限制

- 面板服务没起来时显示"离线"和手动启动提示；自动拉起依赖 `child_process`，所以 `isDesktopOnly: true`（移动端不可用）。
- 到期卡点击依赖笔记在 `20_Notes/` 下；换了目录要同步改 `server.py` 的 `note_dir()`。
- 只读 + 启停；"禁用"会真的停掉 DeepTutor 里的插件工具。
