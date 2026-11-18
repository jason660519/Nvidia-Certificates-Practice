## 什麼是 InfiniBand？

AI 叢集常用的 GPU 運算網路，具備無損、低延遲、高頻寬特性。

它原生支援 RDMA、以信用額度為基礎的流量控制與網內運算（SHARP），並由 Subnet Manager（如 OpenSM、UFM）管理整個 fabric。

## 從節點到 fabric

![GPU 節點經 HCA 連到 leaf 與 spine 交換器](Nvidia_Terminology/infiniband-X-001/infiniband.svg "自製拓撲示意，依 [NVIDIA · UFM Enterprise User Manual](https://docs.nvidia.com/networking/display/ufmenterpriseum) 整理；非特定叢集的實際佈線或埠數。")

每個節點透過 HCA（網路卡）接入 fabric。Leaf 交換器連接節點、spine 交換器連接 leaf，形成可擴充的兩層 Clos 架構。

## 為什麼要「無損」

訓練時的 All-Reduce 等集合通訊對壅塞與封包遺失很敏感，一次重傳就會拖慢整個 job。InfiniBand 以信用額度式流量控制避免壅塞丟包，並可用 SHARP 把部分集合運算卸載到交換器。

頻寬與埠數隨世代不同（如 NDR、XDR），比較時要確認世代、埠數與拓撲，而不是只看單一數字。

## 學習時可以問自己

> **InfiniBand 與一般乙太網路差在哪？**
>
> 從「無損」、「低延遲」與「網內運算」三個角度說明，並指出 Subnet Manager 負責什麼。
