## 什麼是 NDR？

InfiniBand 的速度世代之一，每埠 400 Gb/s（HDR 為 200 Gb/s、XDR 為 800 Gb/s）。

NDR 常見於 Quantum-2 交換器與 ConnectX-7 網卡，使用 OSFP 連接器；選購或排錯時，世代與連接器型式必須對得上。

## 世代與每埠頻寬

![InfiniBand HDR／NDR／XDR 每埠頻寬階梯](Nvidia_Terminology/ndr-X-002/ndr.svg "自製示意，依 [NVIDIA · UFM Enterprise User Manual](https://docs.nvidia.com/networking/display/ufmenterpriseum) 整理；頻寬為各世代單埠數值，非實際線材長度或訊號規格。")

同一個 fabric 內，交換器、HBA 與線材的世代要一致，才能跑在該世代的速率；混插時通常會降速到較低的一邊。

## 與交換器、網卡的搭配

- **交換器：** NDR 對應 Quantum-2 系列（如 QM9700）。
- **網卡：** NDR 常見於 ConnectX-7；較新的平台可能搭配更高世代。
- **連接器：** NDR 埠常採 OSFP；規劃線材時要確認連接器與速率同時相符。

## 學習時可以問自己

> **NDR、HDR、XDR 的差別怎麼用一句話說清楚？**
>
> 用「每埠頻寬」說明三者的關係，並指出規劃網路時最容易忽略的一致性問題。
