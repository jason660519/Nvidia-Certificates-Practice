## 什麼是 nvidia-smi？

隨 NVIDIA 驅動程式安裝的命令列工具，用於查詢與管理 GPU。

它最常用來快速查看使用率、記憶體、溫度與功耗，也能查 ECC 錯誤、時脈、MIG 設定與 GPU 拓撲。

## 一覽 GPU 狀態

![nvidia-smi 的輸出欄位示意](Nvidia_Terminology/nvidia-smi-X-091/nvidia-smi.svg "自製畫面示意，依 [NVIDIA · DGX H100 User Guide](https://docs.nvidia.com/dgx/dgxh100-user-guide/index.html) 整理；數值為示意，非任何特定系統的實測輸出。")

預設輸出把每顆 GPU 的型號、溫度、功耗、記憶體使用量、使用率、ECC 與時脈並列，讓你能一眼判斷是否有 GPU 異常或負載不均。

## 進階用法

- **`nvidia-smi -q`：** 深入細節，包含 ECC 錯誤計數、時脈、功耗限制與風扇。
- **`nvidia-smi topo -m`：** 顯示 GPU 之間的 NVLink／PCIe 連結，以及 GPU 與網路卡的拓撲距離。
- **`nvidia-smi -L`：** 列出 GPU 與 MIG 裝置，確認 MIG 切分是否生效。

## 排錯時的用途

當訓練或推論卡住、或在多 GPU 系統上負載不均時，先用 `nvidia-smi` 看是否有 GPU 掉線、記憶體被佔滿、溫度或功耗撞到上限；`topo -m` 則用來確認多 GPU 通訊是否走在預期的路徑上。

## 學習時可以問自己

> **收到「GPU 好像沒在跑」的回報時，會先用 nvidia-smi 看哪幾個欄位？**
>
> 至少說出使用率、記憶體與溫度，並說明 `topo -m` 在什麼情況下會派上用場。
