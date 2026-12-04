---
title: douyin-obsidian 笔记专题 · 索引
date: 2026-12-04
source: GitHub
author: zzybrim
url: https://github.com/zzybrim/douyin-obsidian
type: index
tags: [douyin, obsidian, 归档, skill]
---

# douyin-obsidian 笔记专题 · 索引

> 来源项目：[zzybrim/douyin-obsidian](https://github.com/zzybrim/douyin-obsidian) —— 抖音内容提取与归档工具（视频 + 图文），专为 Obsidian 知识库设计。
> 本专题笔记整理自该项目的 README 与 SKILL.md（2026-12-04 读取，当前 commit 9f8a25a，15 commits，85 stars）。只做整理与归档，不运行、不安装项目代码。

## 本专题包含什么

| # | 笔记 | 一句话 |
|---|------|--------|
| 01 | [[douyin-obsidian-项目总览-20261204]] | 这是什么、能做什么、两条管线怎么分工 |
| 02 | [[douyin-obsidian-安装与配置-20261204]] | 环境要求、安装、硅基流动 API Key 配置 |
| 03 | [[douyin-obsidian-使用流程-20261204]] | 先解析再提取：视频管线 / 图文管线 / 降级机制 |
| 04 | [[douyin-obsidian-笔记规范与模板-20261204]] | 三档结构、frontmatter、输出位置、附件引用规则 |
| 05 | [[douyin-obsidian-命令速查与常见问题-20261204]] | CLI / Python API 速查、FAQ、安全与免责 |

## 30 秒速览

- **一句话定位**：发一个抖音分享链接给 Agent，自动识别是视频还是图文，提取成结构化 Markdown，存进 Obsidian。
- **视频**：无水印下载 → 提取音频 → 语音识别 → 文案提取。需要硅基流动 API Key + FFmpeg。
- **图文**：提取正文 + 批量下载图片。不需要 API Key。
- **输出**：笔记在项目根，命名 `<主题>-<YYYYMMDD>.md`；附件统一进 `assets/<笔记名>/`，笔记末尾用 wikilink 全部列出。
- **分档**：按原文量分轻量档（<500字）、标准档（500–2000字）、深度档（>2000字），不要对简单内容过度结构化。

## 怎么用这套笔记

1. 第一次用：先读 01 总览，再按 02 装好环境、配好 Key。
2. 平时用：直接看 03 流程 + 05 速查，复制命令即可。
3. 写笔记时：按 04 的模板和三档规则来，提炼层 + 原文折叠块，两层都要有。
4. 出问题：先查 05 的 FAQ，再看降级机制那一节。

## 原始素材与附件

- 项目地址：https://github.com/zzybrim/douyin-obsidian
- 上游基础：yzfly/douyin-mcp-server（README 注明本项目基于其二次开发）
- 本专题笔记均为整理稿，原始 README / SKILL.md 以仓库为准。
