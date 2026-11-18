## 什麼是 BlueField DPU 與 DOCA？

BlueField 是資料中心級的「單晶片資料中心」（data-center-on-a-chip），把 ConnectX 網路、獨立 Arm 核心與硬體加速引擎整合在一起；DOCA 則是運行其上的軟體框架。

透過 DOCA，虛擬網路、NVMe-oF 儲存、零信任安全隔離與裸機佈建可以從主機 CPU 卸載到 DPU 上執行。

## 晶片上同時有網路、CPU 與加速器

![BlueField DPU 的 ConnectX、Arm 核心與加速器與 DOCA 服務](Nvidia_Terminology/bluefield-dpu-doca-AII-T212/bluefield-dpu-doca.svg "自製方塊示意，依 [NVIDIA · DOCA SDK](https://docs.nvidia.com/doca/sdk/index.html) 整理；區塊為概念表示，非實際晶片配置。")

DPU 的一側是高速 ConnectX 網路，另一側是獨立的 Arm 運算與硬體加速引擎。這種組合讓 DPU 能在不占用主機 CPU 的情況下，獨立執行作業系統與服務，形成與主機平行的基礎設施層。

## 卸載了哪些工作

- **軟體定義網路：** 虛擬交換、Overlay 與租戶網路由 DPU 處理。
- **儲存：** NVMe-oF 等分散式儲存協定在 DPU 上執行，降低主機負擔。
- **安全：** 加密、零信任隔離與租戶邊界由 DPU 硬體加速。
- **佈建：** 裸機可透過 DPU 上的服務完成網路與啟動配置。

## 維運要留意的部分

DPU 的韌體與系統狀態，通常透過 BFB（BlueField Bundle）映像檔更新，並可用 `bfrec` 或 Redfish 介面管理。升級前要先確認對應的主機驅動與 DOCA 版本相容。

## 學習時可以問自己

> **DPU 與一般網卡最大的差別在哪裡？**
>
> 從「有獨立 Arm 核心與加速器」說明它為何能卸載網路、儲存與安全工作，並舉一個適合放到 DPU 上的服務。
