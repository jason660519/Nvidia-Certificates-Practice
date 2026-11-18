## 什麼是直接液冷？

以冷卻液流經 GPU 與 CPU 上的冷板帶走熱量，並由 CDU 分配冷卻液。

高密度機櫃（如 GB300 NVL72）單櫃功耗很高，空冷已無法負荷，必須採用液冷。

## 冷板迴路怎麼走

![機櫃冷板經 manifold 與 CDU 串接機房水路](Nvidia_Terminology/liquid-cooling-X-088/liquid-cooling.svg "自製迴路示意，依 [NVIDIA · DGX SuperPOD Data Center Design](https://docs.nvidia.com/dgx-superpod/design-guides/dgx-superpod-data-center-design-h100/latest/cooling.html) 整理；管線拓撲因部署而異。")

冷卻液由 CDU 供給，經 manifold 分配到各 tray 的冷板，吸收 GPU 與 CPU 的熱後回流，再由 CDU 與機房水路交換熱量。

## 為什麼高密度機櫃需要液冷

- 單櫃功耗與熱密度上升，空冷需要極大風量且效率下降。
- 液體攜熱能力遠高於空氣，可在相同空間帶走更多熱。
- 部署要一併規劃 CDU、管路、洩漏偵測與機房水路容量。

## 學習時可以問自己

> **液冷在資料中心裡多了哪些環節？**
>
> 從 tray 上的冷板一路說明到機房水路，並指出 CDU 與 manifold 各自負責什麼。
