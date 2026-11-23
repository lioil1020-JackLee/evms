# 系統架構與計費流程

## 程式入口與責任

| 部分 | 入口 | 責任 |
| --- | --- | --- |
| Web 服務 | [`evms_v2/evms/main.py`](../evms_v2/evms/main.py) | 登入、路由、靜態檔、啟停紀錄、每小時 SQL 備份 |
| 管理介面 | [`front/src/AppRouter.tsx`](../front/src/AppRouter.tsx) | React 管理與監控頁面，Vite 產出由 FastAPI 提供的靜態檔 |
| 管理 API | [`administration.py`](../evms_v2/evms/administration.py) | 使用者、儲值、充電樁、交易、TOU、樓層圖與稽核紀錄 |
| OCPP | [`chargers.py`](../evms_v2/evms/chargers.py)、[`handler.py`](../evms_v2/evms/charger_handler/handler.py) | WebSocket、設備狀態、卡片授權、交易、充電排隊與均流 |
| Modbus | [`no_ocpp.py`](../evms_v2/evms/no_ocpp.py) | 讀取電表及控制非 OCPP 設備，原本的週期控制迴圈只處理第一台設備 |
| 資料存取 | [`public.py`](../evms_v2/evms/public.py) | MySQL 查詢、寫入與 TOU 資料轉換 |
| 開單與結算 | [`transactions.py`](../evms_v2/evms/transactions.py) | 分配交易編號，依充電樁與交易編號鎖定並結算單筆交易 |

啟動腳本使用 `evms.main:app`。`evms.main2:app` 沿用相同應用程式，供仍使用舊模組名稱的呼叫端匯入。

## 交易與計費

1. OCPP 設備接入 `/ocpp/{charger_id}`。後端查詢設備和使用者，依授權與餘額狀態處理交易開始。Modbus 分支由輪詢取得設備數值和開關狀態。
2. 交易啟動後保存起始讀數、計費模式與帳號。費率設定來自 `LiveSettings` 選定的 `Tou` 設定。時間電價以台灣時間判定季節、日別及時段。
3. 採樣期間以相鄰有效讀數的正向差額計算增量。Modbus 的 `charged_energy` 表示本次交易的累計 kWh，電量費用逐段乘以固定費率或採樣時刻的時間電價，再乘會員倍率並累加。重複讀值與倒退讀值的增量為零。低功率停充用每段增量判斷。按時及按次計費仍按各自費率規則計算，並記錄累計電量。
4. 開單會鎖定 `LiveSettings.Default`，在同一次提交內更新計數器與建立交易。同一充電樁的同一槍口有未結算交易時會拒絕另開一筆。OCPP 可依開單日誌確認重連後的未結算開單請求。
5. 結算以 `ChargerId` 和 `TransactionId` 找到唯一 `Transaction` 記錄、鎖定記錄及會員列，將停止時間、總電量、費用及會員扣款一次提交。已填寫 `StopTime` 的交易視為已結算。OCPP 等提交成功才確認停止，重送時直接確認既有交易。遇到寫入失敗，OCPP 回傳 `InternalError` 供設備重送，Modbus 在目前程序保留首次停止快照供下次輪詢重試。

Modbus 停止時使用當時取得的最後一筆電表讀數，高字沿用既有格式中的低 8 位、低字使用 16 位，電度解析度為 0.01 kWh。若讀數下降，會記錄告警並保留先前最高讀數，等新讀數超過後再繼續累計。跨時段的單段電量以當次採樣時刻的費率計價。現場仍需確認實際電表字序、復歸及溢位行為。

逐行 JSON 日誌供畫面查詢與 OCPP 恢復進行中交易。結算是否完成由資料庫判定。Modbus 若在停止重試期間重啟，未結算資料須用日誌及電表核對後處理。

OCPP 監控頁面透過 WebSocket 取得程序內的設備和交易狀態。部署時使用單一後端 worker，讓排隊及進行中的交易由同一個程序管理。

## 主要 HTTP／WebSocket 路由

| 路徑 | 用途 |
| --- | --- |
| `/`、`/front_assets` | 管理頁面與前端資源 |
| `POST /login` | OAuth2 表單登入，成功回傳 JWT |
| `/administration/*` | 以登入權杖存取管理 API |
| `/ocpp/{charger_id}` | OCPP 1.6 設備 WebSocket |
| `/liveStatus/*` | 即時狀態查詢及訂閱 |
| `/manual/*` | 管理員登入後遠端啟停、重置或設定功率限制 |
| `POST /uploadStatic` | 登入後上傳樓層底圖，接受 PNG、JPEG，上限 10 MiB |
| `/lineBot/event` | 查詢外部 LINE 事件服務 |

完整路由可在開發環境查看 `/docs` 與 `/openapi.json`。WebSocket 路由需另參照上表及程式。
