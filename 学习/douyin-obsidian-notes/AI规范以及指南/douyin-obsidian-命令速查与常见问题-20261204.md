---
title: douyin-obsidian 命令速查与常见问题
date: 2026-12-04
source: 抖音
author: zzybrim
url: https://github.com/zzybrim/douyin-obsidian
type: raw-data
category: knowledge
tags: [douyin, obsidian, 速查, FAQ, 安全]
---

# douyin-obsidian 命令速查与常见问题

## 命令行速查

```bash
# 查看帖子信息（无需 API Key）
python scripts/douyin_downloader.py --link "https://v.douyin.com/xxxxx/" --action info

# 下载视频
python scripts/douyin_downloader.py --link "https://v.douyin.com/xxxxx/" --action download --output ./videos

# 提取文案（需要 API Key）
python scripts/douyin_downloader.py --link "https://v.douyin.com/xxxxx/" --action extract --output ./output

# 图文帖子提取（无需 API Key）
python scripts/douyin_downloader.py --link "https://v.douyin.com/xxxxx/" --action extract --output ./output --quiet

# 提取文案并同时保存视频
python scripts/douyin_downloader.py --link "https://v.douyin.com/xxxxx/" --action extract --output ./output --save-video

# 持久化 API Key（首次配置）
python scripts/douyin_downloader.py --setup-key "你的硅基流动密钥"
```

uv 环境下，统一用 `uv run python <脚本路径>`，并从项目根目录运行。管线推荐入口是 `douyin_pipeline.py`，见 [[douyin-obsidian-使用流程-20261204]] 步骤 2。

## Python API 速查

```python
from douyin_downloader import get_video_info, download_video, extract_text

info = get_video_info("抖音分享链接")

if info.get("type") == "video":
    video_path = download_video("抖音分享链接", output_dir="./videos")
    result = extract_text("抖音分享链接", output_dir="./output")
else:
    result = extract_text("抖音分享链接", output_dir="./output")
```

## 常见问题

### 无法解析链接

- 确保链接是有效的抖音分享链接。
- 链接格式通常为 `https://v.douyin.com/xxxxx/` 或完整的抖音视频 URL。
- 标准解析失败（抖音反爬 JSVM 壳）时，`douyin_pipeline.py` 会自动降级浏览器方案，**无需手动处理**。
- 若浏览器方案也失败（连续风控 403），脚本会提示“标准解析与浏览器方案均失败”，等待几分钟后重试即可。
- 浏览器方案需要本机安装 Chrome（Playwright 驱动系统 Chrome，非内置浏览器）。

### 提取文案失败

- 确认 API Key 已配置（仅视频帖子需要）。
- 运行 `python douyin_downloader.py --setup-key "你的密钥"`。
- 确保 API 密钥有效且有足够的配额。
- 确保 FFmpeg 已正确安装（运行 `python scripts/setup.py` 验证）。

### 图文帖子提取失败

- 确认链接指向的是图文帖子（多图帖子）。
- 图文帖子依赖抖音页面数据，如果页面结构变更可能失效。
- 检查输出目录是否有写入权限。

### FFmpeg 相关错误

- Windows：确认 `ffmpeg.exe` 已存在于 Python Scripts 目录。
- macOS：`brew install ffmpeg`
- Linux：`apt install ffmpeg`

### 下载速度慢

- 这取决于网络条件和视频大小。
- 脚本会显示下载进度。

## 安全说明

- **API Key 存储**：仅保存在用户本地 `~/.douyin-video/config.json`，不会被上传或同步。
- **密钥传输**：仅通过 HTTPS `Authorization: Bearer` 头发送给硅基流动 API，不写入任何日志。
- **外发域名**：仅 `api.siliconflow.cn`（语音识别）和 `www.iesdouyin.com`（视频 / 图文解析）。
- **无危险调用**：脚本不包含 `subprocess` / `socket` / `pickle` / `eval` / `exec` 等调用（README 原文说法）。
- **图文帖子**：不涉及任何 API 调用，仅从抖音页面提取公开数据。

> 提醒：以上是项目 README / SKILL.md 的自述安全说明，整理时未做独立代码审计。Key 不要发给他人、不要提交到公开仓库。

## 免责声明（原文要点）

- 本项目仅供学习和研究使用，不构成任何商业用途。
- 使用者需遵守相关法律法规，包括但不限于著作权法、网络安全法等相关规定。
- 禁止用于侵犯知识产权的行为，包括但不限于未经授权下载、传播受版权保护的内容。
- 作者不对使用本项目产生的损失承担责任，使用者应自行承担使用风险。
- 使用时请尊重原创作者的合法权益，仅将提取的内容用于个人学习、研究等合法用途。
- License：MIT

## 原始素材与附件

- 项目地址：https://github.com/zzybrim/douyin-obsidian
- 硅基流动：https://cloud.siliconflow.cn/
