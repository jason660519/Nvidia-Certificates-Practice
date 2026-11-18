## 什麼是 Adaptive Routing 與 SHARP？

NVIDIA Quantum InfiniBand 交換器的兩項硬體加速。

Adaptive Routing（AR）即時避開壅塞鏈路；SHARP 把集合運算卸載到交換器晶片內執行。

## Adaptive Routing：即時避開壅塞

![壅塞時改走其他鏈路，以及 SHARP 在交換器內加總](Nvidia_Terminology/adaptive-routing-sharp-AII-T238/adaptive-routing-sharp.svg "自製示意，依 [NVIDIA · UFM Enterprise User Manual](https://docs.nvidia.com/networking/display/ufmenterpriseum) 整理；路徑與樹狀結構為概念表示。")

交換器依各埠佇列負載，把封包改送到較順暢的鏈路，而不是固定走同一條路。多條路徑的負載得以分散，減少熱點造成的等待。

## SHARP：把 All-Reduce 搬進交換器

傳統 All-Reduce 要在節點之間多次收發；SHARP 讓交換器直接對資料做加總，再把結果廣播。這能讓網路流量大幅下降（例如減半），並降低大規模叢集的集合通訊延遲。

兩項功能都需要在 fabric（含 Subnet Manager）中啟用與設定，效果取決於拓撲與工作負載。

## 學習時可以問自己

> **AR 與 SHARP 各解決什麼問題？**
>
> 一個處理壅塞、一個處理集合運算；說明它們分別在資料路徑的哪個位置發揮作用。
