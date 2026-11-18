## 什麼是 Transformer？

大型語言模型背後的神經網路架構，由自注意力與前饋區塊堆疊而成。

每個區塊搭配殘差連接與正規化；decoder-only 變體逐個 token 生成文字。

## 一層裡有什麼

![Transformer 區塊：自注意力、Add & Norm 與前饋網路](Nvidia_Terminology/transformer-X-055/transformer.svg "自製區塊示意，依 [NVIDIA · RAG Documentation](https://docs.nvidia.com/rag/index.html) 整理；省略位置編碼與多頭等細節。")

- **Self-Attention：** 讓每個 token 依相關性彙整其他 token 的資訊。
- **Add & Norm：** 殘差連接與正規化，穩定訓練。
- **Feed-Forward（MLP）：** 對每個位置做非線性轉換。
- 這組區塊重複 N 層，逐層更新表示後才輸出。

## 為什麼對 GPU 友善

運算幾乎都是矩陣乘法，且訓練時可對大量 token 平行處理，剛好對應 GPU 的大量平行算力與 Tensor Core。

## 學習時可以問自己

> **注意力在做什麼？**
>
> 用一句話說明自注意力如何讓 token 之間交換資訊，並指出殘差連接的作用。
