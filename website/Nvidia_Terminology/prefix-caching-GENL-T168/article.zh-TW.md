## 什麼是 Prefix Caching？

把多個請求共用的 System Prompt 或長文檔前綴所算出的 KV Cache 分頁區塊，雜湊保留並跨請求重用。

如此一來，後續請求可直接跳過重複的前綴 Prefill 計算，大幅縮短首字生成時間（TTFT）。

## 重複的前綴不用再算一次

![共享前綴的 KV Cache 區塊被多個請求重用](Nvidia_Terminology/prefix-caching-GENL-T168/prefix-caching.svg "自製機制示意，依 [NVIDIA · TensorRT-LLM](https://nvidia.github.io/TensorRT-LLM/) 整理；區塊與流程為概念表示，非實際實作細節。")

在自迴歸推論中，Prefill 階段要為輸入的每個 token 算出 Key 與 Value。若多個請求共享同一段前綴（系統提示、規則、長文件），這段計算結果其實完全相同。Prefix Caching 以雜湊辨識出相同的前綴區塊並保留在記憶體中，讓後續請求直接重用，只計算真正新增的內容。

## 什麼情境最有感

- **多輪對話：** 每一輪都帶著相同的系統提示與歷史，前綴重用省下大量重複計算。
- **共享長系統提示：** 例如固定規則或長篇指示被所有請求共用時，效益最明顯。
- **搭配 PagedAttention：** KV Cache 以分頁區塊管理，才方便做區塊層級的重用與共享。

## 與 KV Cache 的關係

Prefix Caching 是 KV Cache 的一種跨請求重用策略：KV Cache 讓「同一段生成的後續步驟」不必重算，Prefix Caching 則讓「不同請求之間相同的輸入前綴」不必重算。兩者都靠保留已算過的 Key 與 Value 來省時間。

## 學習時可以問自己

> **Prefix Caching 省下的是推論中的哪一段計算？**
>
> 用 Prefill／Decode 兩個階段說明，並舉一個前綴重用效益最大的服務情境。
