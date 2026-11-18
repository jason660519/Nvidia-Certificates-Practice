## 什麼是 MIG 與 MPS？

兩種在單張 GPU 上同時服務多個工作負載的方式。

MIG 從硬體切分，提供隔離的實例；MPS 讓多個程序邏輯共享同一張 GPU。

## MIG：硬體隔離

![MIG 切成多個隔離實例，MPS 讓多程序共享同一 GPU](Nvidia_Terminology/mig-vs-mps-GENL-T181/mig-vs-mps.svg "自製示意，依 [NVIDIA · MIG User Guide](https://docs.nvidia.com/datacenter/tesla/mig-user-guide/index.html) 整理；實例數與切分方式依 GPU 型號與設定而異。")

MIG（Multi-Instance GPU）把 GPU 切成最多 7 個實例，每個實例擁有專屬的 SM、HBM 與快取。不同實例之間互不干擾，適合多租戶或需要嚴格 QoS 隔離的情境。

## MPS：邏輯共享

MPS（Multi-Process Service）讓多個 CUDA 程序共用同一組運算引擎，減少 context 切換的開銷。它沒有硬體記憶體邊界保護，程序之間仍可能互相影響。

## 什麼時候用哪一個

- 需要硬體故障與頻寬隔離 → MIG。
- 同一應用的多程序輕量併發 → MPS。
- 兩者目的不同，可依隔離需求與 GPU 型號選擇。

## 學習時可以問自己

> **隔離與共享怎麼取捨？**
>
> 舉例說明什麼情境該用 MIG、什麼情境用 MPS 即可。
