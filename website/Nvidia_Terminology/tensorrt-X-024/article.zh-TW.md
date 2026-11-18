## 什麼是 TensorRT？

將訓練好的模型編譯為最佳化推論引擎的 SDK。

它運用層融合、kernel 自動調校與低精度（FP16／INT8／FP8）降低延遲並提高吞吐量；TensorRT-LLM 是針對大型語言模型的延伸版本。

## 從模型到引擎

![模型經 builder 產生引擎，再由 runtime 在 GPU 上執行](Nvidia_Terminology/tensorrt-X-024/tensorrt.svg "自製流程示意，依 [NVIDIA · TensorRT-LLM](https://nvidia.github.io/TensorRT-LLM/) 整理；非特定模型的建置流程。")

Builder 讀入模型，在目標 GPU 上搜尋並調校最佳 kernel 組合，產出可序列化的 engine（plan）。部署時由 runtime 載入 engine 執行推論。

## 精度與取捨

- 降低精度可提升吞吐量，但可能影響準確度，需以驗證資料集檢查。
- engine 與 GPU 架構、TensorRT 版本相關，換卡或升版常需重新建置。
- 動態 shape、batch 大小與記憶體額度會影響可用的最佳化選項。

## 學習時可以問自己

> **為什麼要「先編譯再推論」？**
>
> 說明 builder 階段做了哪些最佳化，以及為什麼換 GPU 或版本後常需要重新建置 engine。
