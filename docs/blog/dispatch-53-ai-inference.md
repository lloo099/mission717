# Dispatch 53 · AI 动态｜每个 token 激活 12B，为什么 4 位权重要 110 GB？

2026-12-28 · Mission717 研究通讯 · 12 月 24 至 28 日

看到“每个 token 激活 12B 参数”，你可能会算出 4 位权重只占 6 GB。拿腾讯刚开放的 Hy4.1 flash 来说，如果完整保存一套约 220B 的权重，按同一位宽算，结果是 **110 GB**。两次计算差了 104 GB，关键在于每个 token 会选中不同的专家。

## 这五天，七条值得追踪的动态

| 日期 | 进展与原始来源 | 读者可以用它做什么 |
|---|---|---|
| 12.26 | [百灵 Ling-3.3-flash](https://developer.ant-ling.com/zh-CN/docs/getting-started/changelog/) 开放权重 | 用跨页图表测试 1M 上下文，检查能否返回对应页码 |
| 12.26 | [DeepSeek Harness 候选版](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.4.0-rc.1) 支持会话全文检索 | 回查哪一次工具调用引入了错误 |
| 12.26 | [OpenMOSS ETA-RL-27B](https://huggingface.co/OpenMOSS-Team/ETA-RL-27B) 上传权重 | 换回仿真基准的原始指令，观察成功率变化 |
| 12.25 | [vLLM 0.36.0](https://github.com/vllm-project/vllm/releases/tag/v0.36.0) 增加混合精度缓存选项 | 把权重和长对话缓存分开预算 |
| 12.25 | [DeepSeek Search API](https://api-docs.deepseek.com/zh-cn/updates/) 支持图片搜索 | 截取芯片框图的一角，尝试找回原始文档 |
| 12.24 | [腾讯 Hy4.1 flash](https://github.com/Tencent-Hunyuan/Hy4.1-flash) 开放权重 | 对比每步激活量和完整权重大小 |
| 12.24 | [RSI-Galaxy 预印本](https://arxiv.org/abs/2612.41368) 研究智能体训练 | 比较固定流程反复重试与调整流程后收集的训练数据 |

日期沿用发布方公告、[权重上传](https://huggingface.co/OpenMOSS-Team/ETA-RL-27B/commits/main)或论文提交时间。GitHub 版本时间按 UTC 记录，DeepSeek Harness 的 12 月 26 日 16:14 对应香港时间 27 日 00:14。

## 每步选少数专家，完整模型要存多少？

混合专家模型（MoE）把部分计算分给许多并列的子网络。对每个 token，路由器会挑出其中一部分参与运算。下一步可能挑中另一组。部署时可以把专家拆到多张卡上，或把部分权重放到主存里，整套权重仍然需要存放空间。

[腾讯混元](https://github.com/Tencent-Hunyuan/Hy4.1-flash) 披露 Hy4.1 flash 的总参数约 220B，其中包含约 64B 的 Engram 查表参数。每步约激活 12B 参数。在路由专家层，每个 token 从 512 个候选中选出 16 个，另有一个共享专家。16 除以 512 只描述这一层的选择比例，不能用它推算整个模型的激活量。

![两个 token 选择了不同的专家，未选中的专家权重仍然保留](reads/img/dispatch-53-ai-inference/routing.svg)

[蚂蚁百灵的模型卡](https://huggingface.co/inclusionAI/Ling-3.3-flash) 列出 Ling-3.3-flash 共 560B 参数，每步激活 25B。它和混元都支持最长 1M token 的上下文。实际接入还有一个区别。百灵开放权重支持视频理解，[百灵托管平台](https://developer.ant-ling.com/zh-CN/docs/models/ling/) 目前只接收文字和图片。

### 换一种位宽，算一次完整权重

假设所有参数都采用同一位宽。**理论存储量（GB）＝总参数量（十亿）× 位宽 ÷ 8**，这里 1 GB 等于十亿字节。

| 每个参数 | Hy4.1 flash · 220B | Ling-3.3-flash · 560B |
|---|---|---|
| 4 位 | 110 GB | 280 GB |
| 8 位 | 220 GB | 560 GB |
| 16 位 | 440 GB | 1,120 GB |

这是统一位宽的算术估计。[混元已有 INT4 权重](https://huggingface.co/tencent/Hy4.1-flash-INT4)，表中其他组合仅用来比较容量。量化文件还可能保存缩放因子和高精度层。真正部署前，还要为缓存、激活值、通信缓冲区和运行时留出空间。

## vLLM 改的是哪一块显存？

生成下一个 token 时，模型会复用前文的键和值，避免把整段上下文重新计算一遍。这些数据保存在 KV 缓存里。即使权重完全相同，把一个短问题换成几十份技术文档，也可能让原本够用的显存变得紧张。

[12 月 25 日发布的 vLLM 0.36.0](https://github.com/vllm-project/vllm/releases/tag/v0.36.0) 为部分混合注意力模型增加了按层选择缓存精度的组合。全注意力层可以用 NVFP4，滑动窗口层用 FP8。全注意力覆盖更长的历史，压缩这里的缓存更有机会节省容量。滑动窗口只保留附近一段历史。

![全注意力层保留完整历史，滑动窗口层仅保留最近一段，二者可采用不同缓存精度](reads/img/dispatch-53-ai-inference/cache.svg)

**在昇腾上复现实验要先核对版本。** 上游还列出了 NVIDIA、AMD ROCm 与 Intel XPU 对 Qwen4 MoE 的支持。[vLLM Ascend 0.35.0rc1](https://github.com/vllm-project/vllm-ascend/releases/tag/v0.35.0rc1) 在 12 月 22 日单独列出 Qwen4-35B-A3B 的适配范围。测试报告要写清设备型号、后端、模型版本和量化方式。

可以先固定硬件、权重、输出长度与并发数，只把输入从 8K 调到 32K 和 128K。在后端支持的前提下，逐档比较缓存设置。记录峰值显存、首 token 等待时间和图表问答准确率，才能看出节省显存的代价。

## 找到原图，还要能查回搜索过程

假设一份演示文稿只剩半张芯片架构图。先截出包含模块名的部分，交给 [DeepSeek 图片搜索](https://api-docs.deepseek.com/zh-cn/guides/search/)。再加上图中的总线名重试。把返回结果分成原厂文档、二次转载和相似图片。**只有找回原文并核对图号，才算定位成功。**

另一次更新发生在智能体工具上。[DeepSeek Harness v0.4.0-rc.1](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.4.0-rc.1) 可以检索会话正文和工具调用，也能为翻译、自动审查等工作选择辅助模型。查错时，先看搜索结果里有没有原图，再看助手是否选对了引用。它仍是候选版。

## 换回原始指令，机器人少做对了多少？

[OpenMOSS 的 ETA-RL-27B](https://huggingface.co/OpenMOSS-Team/ETA-RL-27B) 用可验证奖励训练具身智能体。团队在 6 套仿真基准里选了 438 项任务，配合 5 种智能体运行环境，共 2,190 次尝试，主实验成功 1,736 次。下面三组使用相同任务和配对的随机种子。

![仿真主实验为 79.27%，去掉验收标准为 79.73%，再换回基准原始指令为 68.24%](reads/img/dispatch-53-ai-inference/simulation.svg)

主实验的 **79.27%** 与原始指令组的 **68.24%** 相差 11.03 个百分点。这两组同时改变了指令和验收信息。要单看指令影响，应比较都没有提供验收标准的两组。改写指令得到 79.73%，换回原始指令后为 68.24%，相差 **11.49 个百分点**。这些结果限于作者的仿真实验，真实机器人的表现还需要实机测试。

另一项研究把这个问题推到了训练阶段。[RSI-Galaxy 预印本](https://arxiv.org/abs/2612.41368) 固定执行主循环，按任务调整提示、规划、工具、记忆和上下文压缩，再将成功轨迹用于监督微调。作者报告，在 Qwen3.6-27B 上，三项基准的平均成绩从固定流程重试组的 56.55 提升到 64.93。这里比较的是两种训练数据生成方式，不能将结果换算为上面机器人的成功率。

下次读到“模型进步了”，可以先做两次对照。固定模型，只换提示和工具流程。再固定流程，只换模型。把两组变化拆开，才能判断下一轮实验该花时间改哪里。
