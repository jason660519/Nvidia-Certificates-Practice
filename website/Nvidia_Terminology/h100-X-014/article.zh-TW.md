## 什麼是 H100？

Hopper 架構的資料中心 GPU，是 DGX H100 與 HGX H100 的核心運算元件。

它具第四代 Tensor Core 與支援 FP8 的 Transformer Engine，搭載 80 GB HBM3 與第四代 NVLink。

## 幾個關鍵區塊

![H100 的 Tensor Core、Transformer Engine、HBM3 與 NVLink](Nvidia_Terminology/h100-X-014/h100.svg "自製示意，依 [NVIDIA · DGX H100 User Guide](https://docs.nvidia.com/dgx/dgxh100-user-guide/index.html) 整理；僅標示重點區塊，非晶片實際佈局。")

- **Tensor Core：** 加速矩陣乘加運算。
- **Transformer Engine：** 動態選擇 FP8 或更高精度，兼顧速度與準確度。
- **HBM3：** 80 GB 高頻寬記憶體。
- **NVLink 4：** 每顆 GPU 900 GB/s，讓 8 顆 GPU 在基板上高速互連。

## 與系統的關係

H100 是 GPU，DGX H100 是以 8 顆 H100 組成的伺服器，SuperPOD 則由多台 DGX 構成。討論規格時要分清「晶片」、「伺服器」與「叢集」三個層級。

## 學習時可以問自己

> **H100 與 HGX H100、DGX H100 有什麼不同？**
>
> 說明三者的層級關係，並指出 NVLink 在基板層扮演的角色。
