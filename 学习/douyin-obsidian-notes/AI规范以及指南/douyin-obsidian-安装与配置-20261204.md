---
title: douyin-obsidian 安装与配置
date: 2026-12-04
source: 抖音
author: zzybrim
url: https://github.com/zzybrim/douyin-obsidian
type: raw-data
category: knowledge
tags: [douyin, obsidian, 安装, 配置, siliconflow, ffmpeg]
---

# douyin-obsidian 安装与配置

## 核心观点

- 环境门槛不高：**Python 3.8+、FFmpeg、硅基流动 API Key（仅视频需要）**。
- 安装分两条路：推荐 **uv 环境**，通用路是一键安装脚本 `setup.py`，失败了再手动装。
- **Key 只配一次**：优先读环境变量，其次读本地持久化配置，都没有才走首次配置流程。配好后全程静默，不再打扰。

## 环境要求

| 要求 | 说明 |
|------|------|
| Python | 3.8+ |
| FFmpeg | 视频帖子语音识别必需，一键安装脚本会自动配置 |
| 硅基流动 API Key | 仅视频帖子需要，免费获取：https://cloud.siliconflow.cn/ |
| Chrome | 浏览器降级方案需要本机已安装 Chrome（Playwright 驱动系统 Chrome，非内置浏览器） |
| 联网 | 需联网访问抖音 |

## 安装步骤

### 1. 克隆到 Agent Skills 目录

```bash
# Claude Code
git clone https://github.com/zzybrim/douyin-obsidian.git ~/.claude/skills/douyin-obsidian

# Codex CLI（项目级）
git clone https://github.com/zzybrim/douyin-obsidian.git .codex/skills/douyin-obsidian
```

### 2. 安装依赖

**推荐：uv 环境**

```bash
uv run python .claude/skills/douyin-obsidian/scripts/setup.py
```

要点：
- 本项目用 uv 管理 Python 环境，所有命令从项目根目录（`douyin-obsidian/`）运行。
- 运行时统一用 `uv run python <脚本路径>`。
- FFmpeg / FFprobe 二进制位于 `.venv/Scripts/`，`uv run` 会自动加入 PATH。
- 若在其它项目目录运行 `uv run`，会解析到该项目的环境而找不到本 skill 依赖，务必从本项目根目录运行。
- 浏览器降级方案依赖 `playwright` 包，由 setup.py 自动安装。

**通用：一键安装**

```bash
python scripts/setup.py
```

该脚本自动完成：Python 版本检查 → 安装 pip 依赖（requests, ffmpeg-python）→ 安装 FFmpeg → 验证结果。

### 3. 手动安装（仅一键脚本失败时）

1. 安装 Python 依赖：`pip install requests ffmpeg-python`（可用清华源 `https://pypi.tuna.tsinghua.edu.cn/simple`）
2. 安装 FFmpeg 二进制：Windows 上 `ffmpeg-python` 包不包含 FFmpeg 可执行文件，需要单独安装。做法是装 `imageio-ffmpeg`，找到其自带的 `ffmpeg*.exe` 拷贝到 Python Scripts 目录，再卸载 `imageio-ffmpeg`。
3. 配置 API Key：按下方首次配置流程。

> 各平台 FFmpeg 速记：Windows 确认 `ffmpeg.exe` 已存在于 Python Scripts 目录；macOS `brew install ffmpeg`；Linux `apt install ffmpeg`。

## API Key 配置（仅视频帖子需要）

### 优先级

```
环境变量 API_KEY / DOUYIN_API_KEY  →  有就用（最高优先级）
            ↓ 没有
~/.douyin-video/config.json        →  读持久化配置
            ↓ 也没有
→ 触发首次配置流程
```

### 首次配置流程（对话交互）

向 Agent 发送抖音视频链接时，如果检测到未配置 API Key，会引导你完成首次配置：

1. 打开 https://cloud.siliconflow.cn/ 注册账号（支持手机号 / 微信）
2. 登录后进入「API 密钥」页面
3. 点击「新建密钥」，复制以 `sk-` 开头的字符串
4. 把密钥粘贴给 Agent，自动保存到 `~/.douyin-video/config.json`

用户发送 Key 后，执行持久化命令，成功后返回：

> ✅ API Key 已保存，以后转录视频时不会再提醒你。

此后所有使用，Agent 先读取 `~/.douyin-video/config.json`，有 Key 直接走流程，全程静默。

### 持久化命令

```bash
python scripts/douyin_downloader.py --setup-key "你的硅基流动密钥"
```

## Obsidian 用户怎么接

在 Obsidian 中使用此 skill，推荐通过 **Obsidian 的 AI 插件**（如 claudian、Copilot、Smart Connections 等支持 skill 规范的插件）来调用，将本 skill 安装到对应插件的 skill 目录即可。

## 要点提炼

- 图文不需要 Key、不需要 FFmpeg，先做图文可以零配置跑通。
- 视频必须先有 Key + FFmpeg，否则文案提取会失败。
- Key 只存在本机 `~/.douyin-video/config.json`，不会上传；传输仅通过 HTTPS `Authorization: Bearer` 头发给硅基流动 API，不写入任何日志。
- 外发域名只有两个：`api.siliconflow.cn`（语音识别）和 `www.iesdouyin.com`（视频/图文解析）。

## 原始素材与附件

- 项目地址：https://github.com/zzybrim/douyin-obsidian
- 硅基流动：https://cloud.siliconflow.cn/
