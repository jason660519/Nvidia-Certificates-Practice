## 什麼是 KV Cache？

把已處理 token 的 Key 與 Value 留下來，供後續生成步驟重用。

Prefill 處理輸入 token；decode 逐步生成後續 token。快取歷史 K/V 可減少重複計算，但也會占用記憶體。

## 一邊生成，一邊累積快取

![Prefill 建立歷史 K/V，decode 重用快取並加入新 token 的 K/V](Nvidia_Terminology/kv-cache-GENL-T099/kv-cache.svg "自製流程示意，依 [NVIDIA · Inference Optimization](https://developer.nvidia.com/blog/mastering-llm-techniques-inference-optimization/) 整理；以概念流程說明，非特定引擎的記憶體配置。")

## 速度與記憶體的取捨

較長的序列與較大的 batch 會增加 KV Cache 的記憶體需求。因此推論最佳化除了看運算速度，也要考慮可容納的上下文與請求數。

KV Cache 與跨請求重用前綴的 Prefix Caching 是相關但不同的概念。

## 學習時可以問自己

> **快取省下什麼，又付出什麼？**
>
> 說明重用歷史 K/V 的目的，並解釋為什麼上下文變長會影響記憶體需求。
