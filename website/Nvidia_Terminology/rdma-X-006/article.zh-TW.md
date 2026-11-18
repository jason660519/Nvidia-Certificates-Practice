## 什麼是 RDMA？

讓一台機器透過網卡直接讀寫另一台機器的記憶體，繞過遠端 CPU 與作業系統核心。

延遲極低、吞吐量高，InfiniBand 與 RoCE 都承載 RDMA，是 AI 叢集集合通訊的基礎。

## 繞過核心的資料路徑

![兩台主機的網卡直接存取彼此記憶體](Nvidia_Terminology/rdma-X-006/rdma.svg "自製資料路徑示意，依 [NVIDIA · UFM Enterprise User Manual](https://docs.nvidia.com/networking/display/ufmenterpriseum) 整理；省略協定細節與佇列配對流程。")

傳統網路收發要經過核心與多次記憶體複製；RDMA 讓網卡直接與應用程式（或 GPU 記憶體）交換資料，省下這些開銷。搭配 GPUDirect RDMA 時，網卡可直接存取 GPU 記憶體，不必先複製到主機記憶體。

## 相關但不同的概念

- **RoCE：** 在乙太網路上承載 RDMA。
- **GPUDirect RDMA：** 讓網卡直接存取 GPU 記憶體。
- **SHARP：** 在交換器內完成部分集合運算，減少往返。

## 學習時可以問自己

> **RDMA 省下哪些步驟？**
>
> 對照一般網路路徑，說明「繞過核心」與「減少記憶體複製」帶來的好處，以及它為什麼對分散式訓練重要。
