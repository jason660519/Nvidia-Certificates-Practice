## 什麼是 GB300 NVL72？

將 GPU、CPU 與高速互連整合到機櫃尺度，為大型 AI 工作負載提供運算平台。

這個液冷系統結合 72 顆 Blackwell Ultra GPU 與 36 顆 Grace CPU。閱讀硬體圖時，先區分「整座機櫃」與其中的「compute tray」。

| 規格 | 內容 |
| --- | --- |
| GPU | 72 顆 Blackwell Ultra |
| CPU | 36 顆 Grace |
| GPU 互連 | NVLink 5 |

## 從系統到 compute tray

![GB300 NVL72：機櫃、compute tray 與 GPU 的層級示意](Nvidia_Terminology/gb300-nvl72-X-222/gb300.svg "自製層級示意，依 NVIDIA 參考架構整理；非實體位置、佈線或尺寸圖。")

下圖是官方 compute tray 的邏輯設計。CPU、GPU、網路與儲存連接都在同一張圖呈現；它描述連接關係，不代表元件在主機板上的實際位置。

![NVIDIA 官方 GB300 compute tray 邏輯圖：GPU、CPU、ConnectX-8、DPU 與儲存的連接](Nvidia_Terminology/gb300-nvl72-X-222/compute-tray-official.png "來源：[NVIDIA · System Hardware & Components](https://docs.nvidia.com/enterprise-reference-architectures/nvl72-ai-factory/latest/components.html)。官方原圖，適用該文件的參考配置；檢視日期 2026-11-18。")

## 閱讀圖解時，先分清層級

- **Rack：** 整座機櫃的系統範圍。
- **Compute tray：** 參考架構中的單個運算 tray 含 4 顆 GPU 與 2 顆 CPU。
- **Logical diagram：** 用來理解連接；實際拆裝或佈線應查對應 OEM 文件。

正式內容將再補特定型號的機櫃正面配置與 tray 俯視圖，各自標示來源與版本。

## 學習時可以問自己

> **先看系統，再看元件**
>
> 你看到的圖是在描述機櫃、tray，還是元件之間的邏輯連接？圖上的線代表哪一種介面？
>
> 本詞目前尚未設定考試科目標籤；待考綱與內容關聯核對後再決定。
