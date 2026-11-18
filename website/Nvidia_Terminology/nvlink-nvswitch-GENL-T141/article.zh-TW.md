## 什麼是 NVLink 與 NVSwitch？

讓多顆 GPU 高速交換資料的互連與交換技術。

NVLink 是高速 GPU 互連技術；NVSwitch 交換晶片連接多條 NVLink，形成多 GPU 通訊 fabric。

## 從連線到交換網路

![四顆示意 GPU 經過 NVSwitch fabric 相連](Nvidia_Terminology/nvlink-nvswitch-GENL-T141/nvlink.svg "自製概念圖，依 [NVIDIA NVLink 官方說明](https://www.nvidia.com/en-us/data-center/nvlink/) 整理。線條不表示實際 link 數量；不是特定設備的佈線圖。")

## 為什麼要分清互連世代？

不同世代與平台的連線速率、規模及配置不同。閱讀規格時，要同時確認 NVLink 世代、GPU 型號，以及數字指的是單顆 GPU 還是整個系統。

GB300 NVL72 與目前官方頁面介紹的其他平台不能直接共用同一組規格。

## 學習時可以問自己

> **NVLink 與 NVSwitch 分別做什麼？**
>
> 試著用「互連」與「交換 fabric」解釋兩者的角色，再說明為什麼不能把某一代的頻寬當成通用數字。
