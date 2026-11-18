# 專案檔案命名與歸檔規範

本文件是 NVIDIA 認證練習與複習網站的檔案管理準則。新增、搬移或重新命名檔案前，先確認它屬於哪一類資料，以及是否會被網站、資料轉換工具或 Google Drive 同步流程引用。

## 設計原則

1. **依用途歸檔，不依建立日期或建立者歸檔。** 同一功能的原始資料、產生工具、測試與說明應容易互相定位。
2. **區分來源、人工維護資料、產生資料與工作草稿。** 不可把產生結果當成來源，也不可讓同步工具覆寫人工維護內容。
3. **網站發布目錄只放網站執行所需內容。** 稽核報告、參考 PDF、題目改寫批次及暫存輸出不應放在 `website/` 下。
4. **穩定識別碼優先於檔名。** 詞彙 ID、題目 ID 一旦發布便不重用；可讀名稱可以調整，但需同步更新 metadata 與引用路徑。
5. **搬移不等於單純改名。** 搬移前需搜尋程式、JSON、Markdown、工作流程與服務工作者中的引用，搬移後執行相應測試。

## 建議的目標目錄

以下是新增檔案應遵循的目標結構。這是歸檔藍圖，不代表所有現有檔案已搬遷。

```text
project-root/
  README.md
  PROJECT-STRUCTURE.md
  docs/
    product/
      prd.md
    plans/
      glossary-redesign.md
    qa/
      2026-11-17-question-bank-qa.md
    references/
      nvidia/
        <vendor-document-name>.pdf
    audits/
      question-bank/
        2026-11-18-exam-coverage-map.csv
        2026-11-18-question-audit.csv
  sources/
    google-drive/
      README.md
      <source-shortcut-files>
  workbench/
    question-rewrite/
      ncp-aii/
        batch-001.json
        batch-002.json
  website/
    index.html
    assets/
    css/
    js/
    data/
      questions/
      index.json
      terminology.json
      glossary-meta.json
      official-glossary.json
      version.json
    Nvidia_Terminology/
      README.md
      <slug>-<ID>/
        article.zh-TW.md
        article.en.md
        <meaningful-figure-name>.svg
    preview/
    tools/
```

`website/Nvidia_Terminology/` 保留既有名稱，以免未經盤點就破壞網站 URL、Markdown 圖片路徑或 metadata。其他新目錄使用小寫 kebab-case。

## 命名規則

### 通用檔案與資料夾

- 新增目錄及一般檔名使用小寫 kebab-case，例如 `question-rewrite/`、`question-audit.csv`。
- 檔名使用能說明內容的名稱；禁止使用 `new`、`temp`、`final2`、`latest` 等無法辨識版本或用途的字。
- 不為排序而任意加入日期。稽核、快照等不可變紀錄使用 `YYYY-MM-DD-<subject>.<ext>`，日期採 ISO `YYYY-MM-DD`。
- 批次檔使用固定補零序號，例如 `batch-001.json`。批次名稱需能從父目錄辨識認證類別或專案。
- `README.md`、`PROJECT-STRUCTURE.md`、網站必要入口檔名，以及 NVIDIA 認證代碼等既有專用名稱可保留慣例大小寫。
- 不將空格、`(1)`、`copy` 或電腦自動產生的重複序號納入新檔名。

### 詞彙與圖文文章

- 詞條資料夾格式：`<英文詞名 slug>-<永久ID>/`，例如 `hbm-X-018/`、`prefix-caching-GENL-T168/`。
- slug 使用小寫英文及連字號；ID 必須與詞彙資料來源及 `website/tools/id-registry.json` 一致，不自行建立或重用 ID。
- 語言檔名固定為 `article.zh-TW.md` 與 `article.en.md`。英文版必須是完整文章，不可以英文短定義取代。
- 圖片與該詞條文章放在同一資料夾。使用描述內容的名稱，例如 `hbm-stack.svg`，避免 `image1.svg`。
- `website/data/glossary-meta.json` 的 `slug`、`figure`、文章設定與實際路徑必須相符。
- Markdown 內圖片文字、替代文字、圖說與來源連結需依文章語言維護；官方圖表另記錄來源與版本資訊。

### 題目與題庫資料

- 題目 ID 是永久識別碼；修訂題目內容時保留原 ID，確定退役時標記狀態，不將 ID 分配給另一題。
- 正式題庫檔名延續現有結構：`<TRACK>-<GROUP>-<SET>.json`，例如 `AII-core-1.json`、`ARI-core-5.json`。`TRACK` 使用官方認證代碼，`GROUP` 使用已登錄的組別名稱。
- 新增或待審批的改寫批次不放在正式題庫目錄；使用 `workbench/question-rewrite/<track>/batch-001.json`，通過審核後才由資料建置流程併入正式資料。
- 文件與 CSV 稽核結果存放於 `docs/audits/question-bank/`，檔名帶日期與用途；不得把稽核草稿命名成正式題庫。

## 依資料生命週期歸檔

| 類別 | 正式位置 | 維護方式 |
| --- | --- | --- |
| 產品需求、設計計劃、QA 報告 | `docs/product/`、`docs/plans/`、`docs/qa/` | 人工維護；文件開頭記錄日期與狀態 |
| 官方 NVIDIA PDF 與外部參考資料 | `docs/references/nvidia/` | 保留原始文件名稱；稽核表另存 `docs/audits/` |
| Google Drive 原始來源與捷徑 | `sources/google-drive/` | 保留原始來源，不在網站輸出目錄內 |
| 題目改寫、待審批批次 | `workbench/question-rewrite/` | 工作資料；審核完成後再進正式來源 |
| 網站程式、樣式與靜態素材 | `website/js/`、`website/css/`、`website/assets/` | 網站原始碼，依功能拆檔 |
| Google Sheet 轉換輸出 | `website/data/` | 由 `website/tools/build-data.py` 產生；不可手動修正輸出 JSON |
| 官方 Glossary 同步輸出 | `website/data/official-glossary.json` | 由 `fetch-official-glossary.py` 產生；與自建資料分離 |
| 詞彙人工 metadata | `website/data/glossary-meta.json` | 人工維護；官方同步不可覆寫或刪除 |
| 詞彙中英文長文與圖 | `website/Nvidia_Terminology/<slug>-<ID>/` | 人工維護；ID 與 slug 對應 metadata |
| 可公開瀏覽的設計預覽 | `website/preview/` | 僅放可公開的靜態預覽，不作為正式 app 模組 |
| 建置、同步與維護工具 | `website/tools/` | 腳本名稱說明動作；測試檔標示被測工具 |

## 來源與產生資料的界線

- Google Sheet 是自建題目與詞彙的來源；網站使用的 `index.json`、`terminology.json` 與 `questions/*.json` 是建置產物。修改內容應回到來源資料或轉換工具，不直接修正產物。
- `official-glossary.json` 僅由官方同步工具更新。官方詞彙被下架時標記狀態，不刪除使用者自建詞彙。
- `glossary-meta.json` 與 `Nvidia_Terminology/` 是自建內容，不得由官方同步流程清空或覆寫。
- `website/data/questions-rewrite/` 目前承載改寫工作批次；新批次改放在專案根目錄的 `workbench/`，完成搬遷前不要直接刪除舊資料。
- `website/content/` 若沒有被程式引用，不再新增內容；先確認程式與部署設定沒有引用後，才安排清理。

## 暫存與版本控制

- 不提交 `.DS_Store`、`__pycache__/`、`.pyc`、瀏覽器快取、臨時截圖、個人憑證、API token 或本機路徑設定。
- 不把外部服務憑證或私人資料放進 `website/data/`、Markdown、程式碼或文件附件。
- `.gdoc`、`.gsheet` 等來源捷徑重新歸檔前，先確認 rclone、建置工具與自動化是否依賴其檔名或所在路徑。
- JSON 使用 UTF-8；保持既有 schema，變更 schema 時同步更新產生器、消費端與測試。

## 既有檔案的搬遷方式

現有根目錄文件、`Nvidia Documents/`、`website/data/questions-rewrite/` 與工具測試仍有歷史位置。搬遷按類別分批進行，不與一般內容修改混在同一批：

1. 先搜尋路徑引用，記錄會受影響的程式、文件、部署設定與同步工具。
2. 搬移一個類別，保留檔案內容與永久 ID；只調整必要的引用路徑。
3. 執行資料建置測試、網站載入測試與連結檢查。
4. 確認舊路徑無引用且新版可用後，才移除空目錄。
5. 在版本控制中以單一、可審查的變更提交該類搬遷。

除非有對應的路徑更新與回歸驗證，不要一次搬動整個 `website/` 或重新命名大量 JSON 檔案。
