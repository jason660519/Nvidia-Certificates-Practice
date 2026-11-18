## 什麼是 Quantum-2？

NVIDIA 的 NDR 400 Gb/s InfiniBand 交換器系列，例如 QM9700。

它以 32 個 OSFP 插槽提供 64 埠，並支援 SHARPv3 網內運算，是 AI 叢集運算網路的核心元件之一。

## 埠數與連接器

![Quantum-2 QM9700 的 OSFP 插槽與埠數](Nvidia_Terminology/quantum-2-X-042/quantum-2.svg "自製示意，依 [NVIDIA · UFM Enterprise User Manual](https://docs.nvidia.com/networking/display/ufmenterpriseum) 整理；插槽與埠數為概念表示，非實際面板排列。")

QM9700 前面板的 32 個 OSFP 插槽，每個可拆成兩個 400 Gb/s 埠，合計 64 埠。這種「一個插槽兩個埠」的設計，讓同一台交換器能用較少實體插槽提供更高埠密度。

## SHARPv3 網內運算

SHARP 把 All-Reduce 這類集體運算的加總動作卸載到交換器晶片內執行，資料不必先全部送到某顆 GPU 再廣播回去，可降低集體通訊的延遲與主機負擔。Quantum-2 支援的 SHARPv3 是這個機制的第三代實作。

## 學習時可以問自己

> **為什麼 NDR 交換器要用「一個插槽兩個埠」的設計？**
>
> 從埠密度與佈線兩個角度說明，並說出 SHARP 在集體通訊中省下了哪一步。
