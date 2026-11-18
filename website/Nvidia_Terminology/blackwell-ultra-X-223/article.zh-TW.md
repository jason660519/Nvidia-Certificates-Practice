## 什麼是 Blackwell Ultra？

Blackwell 世代的加強版（B300、GB300），每顆 GPU 約 288 GB HBM3e，稠密 FP4 運算量高於 B200。

它仍是 Blackwell 的雙晶粒設計，重點在把更多記憶體與更快的低精度算力帶進同一封裝，讓更大的模型與更長的上下文能放進單一 GPU。

## 雙晶粒與更大的記憶體

![Blackwell Ultra 雙晶粒與 HBM3e 配置](Nvidia_Terminology/blackwell-ultra-X-223/blackwell-ultra.svg "自製結構示意，依 [NVIDIA · GB300 NVL72 AI Factory](https://docs.nvidia.com/enterprise-reference-architectures/nvl72-ai-factory/latest/overview.html) 整理；容量與晶粒排列為概念表示，非實際封裝尺寸。")

Blackwell Ultra 由兩顆晶粒以高速互連串起，兩側配置 HBM3e 堆疊。記憶體容量提升到約 288 GB 之後，最大的差別是「同一顆 GPU 能承載的模型與 KV Cache」變大，推論時可容納更長的上下文或更大的 batch。

## 為什麼低精度算力重要

- **FP4 推論：** 稠密 FP4 運算量高於 B200，讓低精度推論吞吐量再往上。
- **記憶體與算力配比：** 容量變大也代表同樣的模型可用更少的 GPU 分片，通訊與部署複雜度一起下降。
- **系統層面：** 在 GB300 NVL72 這類機櫃級系統中，Blackwell Ultra GPU 與 Grace CPU、NVLink 交換一起構成整櫃運算單元。

## 學習時可以問自己

> **Blackwell Ultra 相對 B200 的主要變化是什麼？**
>
> 從「記憶體容量」與「FP4 算力」兩個方向說明，並舉一個會因為容量變大而受益的推論情境。
