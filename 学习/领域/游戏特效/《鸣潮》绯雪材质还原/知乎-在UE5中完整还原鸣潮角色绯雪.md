---
type: source
source_key: "zhihu:article:2043901182503019512"
title: "在UE5中完整还原鸣潮角色绯雪"
author: "折翼的枫叶"
url: "https://zhuanlan.zhihu.com/p/2043901182503019512"
source_type: article
date: 2026-06-11
created: 2026-12-05
last_used: 2026-12-05
status: seed
confidence: unverified
topics: [UE5, 材质, 二次元渲染]
---

# 在UE5中完整还原鸣潮角色绯雪

## 覆盖范围

- 取证方法：知乎导出器扩展（`locense/zhihu-exporter-extension` v2.0.1）导出 Markdown + 图片 ZIP
- 实际读到：全文 —— 154 段 / 14,240 字，6 个小节（M_Hair / M_Face / M_Eyes / M_Cloth / M_Outline / M_Weapon）
- 没读到：无（正文完整）
- 画面核对：43 张图已本地化到 `assets/`；OCR 命中 38 张，但多为 UE 材质节点截图，**OCR 噪声大，不能作为依据**
- 证据文件：`research/证据/zhihu-ue5-feixue/evidence.json`（库外）

## 作者主张（作者的，不是我的）

1. 还原二次元角色的**前提是贴图通道有约定**：`D / Skin / Matcap / Color` 用 RGB 与 sRGB，`Noise / SDF / RGID` 必须关 sRGB 并改压缩格式（向量置换 / 灰度图），有 A 通道的可改 BC7。
2. 材质**必须先改 Masked**、勾「使用变形目标」，M_Hair/M_Cloth 再勾 **Dither Opacity Mask**，才能做出半透明刘海与衣袖；M_Cloth 还要双面，M_Outline 用无光照 + 双面。
3. 头发与布料用 **Lambert 光照模型**，Smooth / Offset 控明暗边缘，并把 Offset 与 Fresnel 相乘，让阴影随视角变化。
4. **FTM 贴图是"打包通道表"**：R=OpacityMask，G=金属度，B=粗糙度，A=细节高光；头发不需要金属度与细节高光，所以 G、B 为黑。
5. 随视角移动的各向异性高光基于 **Kajiya_Kay 改进**，需要先搭六个材质函数（球面法线/切线、ShiftTangent、前后发视图高度钳制等）。
6. **描边靠反面网格 + LeaderPose**：在角色蓝图里给描边模型 `SK_FeiXue_Outline` 设 LeaderPose（Mesh=主模型）。
7. 武器贴图少、没有 FTM，于是**用 N 贴图的 B/A 通道**存金属度与粗糙度。

## 关键定位

| 位置 | 内容 | 触发类型 |
| --- | --- | --- |
| 开篇「贴图和材质需要改的设置」 | sRGB 开关 + 压缩格式的对照清单 | 可行动 |
| 材质设置段 | 不先改 Masked 就勾不了 Dither Opacity Mask | 反常识 |
| M_Hair / D 贴图 | RGB=BaseColor，A=EmissiveMask，相乘控暗部自发光 | 可行动 |
| M_Hair / FTM 贴图 | R=OpacityMask（SmoothStep 控过渡），G/B/A=金属度/粗糙度/细节高光 | 可行动 |
| M_Hair / 光照模型 | Lambert + Offset×Fresnel 让阴影随视角变化 | 可连接 |
| M_Hair / 各向异性高光 | 六个材质函数的分工（法线切线、ShiftTangent、视图高度钳制） | 可行动 |
| M_Outline 段 | LeaderPose 绑定描边模型 | 可行动 |
| M_Weapon 段 | N 贴图 B/A 通道存金属度/粗糙度 | 可行动 |

## 我的判断

> （AI 初判，待你改）

- 同意：把「通道约定」写在最前面是对的，这类工程最大的坑不是节点，是贴图导入设置不一致。
- 存疑：文中「三周多尝试」的结果依赖具体角色贴图集，换角色（尤其非鸣潮/非同类管线）是否同样适用，未给出验证方法。
- 不同意/待补：没有给出可复现的对照（同一材质换贴图设置前后的差异图），只能采信作者的描述。

## 由此产生的命题卡

- [[二次元角色还原的成本大头在贴图通道约定，不在材质节点]]
- [[Masked + Dither Opacity Mask 是半透明布料/刘海的通用解]]
- [[通道打包（FTM）本质是把多张灰度图塞进一张的工程约定]]

---

<!--
来源卡只做三件事：保留锚点、记作者主张、列派生卡。
不要把来源卡写成一篇读后感；判断与推论放到命题卡。
-->
