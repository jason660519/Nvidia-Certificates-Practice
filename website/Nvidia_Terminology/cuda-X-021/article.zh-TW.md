## 什麼是 CUDA？

NVIDIA 的 GPU 平行運算平台與程式模型。

它包含程式語言延伸、函式庫與工具鏈；應用程式使用的 CUDA Toolkit 版本，必須被已安裝的 NVIDIA 驅動程式支援。

## 驅動、Toolkit 與執行環境

![從應用程式到 GPU 的軟體堆疊](Nvidia_Terminology/cuda-X-021/cuda.svg "自製堆疊示意，依 [NVIDIA · CUDA Toolkit Documentation](https://docs.nvidia.com/cuda/) 整理；僅表達分層關係，非完整元件清單。")

應用程式呼叫 CUDA runtime 與函式庫；runtime 經 CUDA driver API（libcuda）與核心模式驅動溝通，再由驅動操作 GPU。

## 版本相容要注意什麼

- 驅動程式版本必須至少達到 Toolkit 要求的最低版本。
- CUDA 提供相容性機制，讓較新的驅動可執行以較舊 Toolkit 建置的程式，但反向不成立。
- 容器環境通常由映像檔一併帶入驅動與 Toolkit，升級時要整體檢查。

## 學習時可以問自己

> **Toolkit 與驅動程式各是什麼角色？**
>
> 說明兩者分屬使用者空間與核心空間的差異，以及為什麼升級其中一個時，要確認另一個是否支援。
