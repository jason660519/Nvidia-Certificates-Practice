## 什麼是 ConnectX-8？

第八代 ConnectX SuperNIC，在 GB300 NVL72 中為每顆 GPU 提供 800 Gb/s。

它同時支援 InfiniBand 與乙太網路並具 RDMA，速率是 ConnectX-7 的兩倍。

## SuperNIC 的角色

![GPU 經 ConnectX-8 SuperNIC 連上 InfiniBand 與乙太網路](Nvidia_Terminology/connectx-8-X-224/connectx-8.svg "自製示意，依 [NVIDIA · GB300 NVL72 AI Factory](https://docs.nvidia.com/enterprise-reference-architectures/nvl72-ai-factory/latest/overview.html) 整理；速率為該參考架構數據，非通用規格。")

GPU 產生的流量不必經過主機 CPU，SuperNIC 直接以 RDMA 送往 fabric。GB300 NVL72 的每個 compute tray 配置多張 ConnectX-8，對應多條 rail。

## 世代與速率

- **ConnectX-7：** 每顆 GPU 400 Gb/s。
- **ConnectX-8：** 每顆 GPU 800 Gb/s。
- 速率與埠數隨世代與系統配置不同，比較時要對照官方參考架構。

## 學習時可以問自己

> **為什麼網卡速率要跟著 GPU 成長？**
>
> 說明 GPU 運算變快後，若網路跟不上會發生什麼事，並指出 SuperNIC 在資料路徑中的位置。
