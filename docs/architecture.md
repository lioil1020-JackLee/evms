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
| Modbus 停充恢復 | [`modbus_recovery.py`](../evms_v2/evms/modbus_recovery.py)、[`modbus_settlement.py`](../evms_v2/evms/modbus_settlement.py) | 驗證交易日誌、保存停充快照、重試結算及標記人工對帳 |
| Modbus 人工對帳 | [`modbus_reconciliation.py`](../evms_v2/evms/modbus_reconciliation.py)、[`ModbusReconciliationPage.tsx`](../front/src/pages/main_page_children/ModbusReconciliationPage.tsx) | 待對帳及電表證據查閱、授權結案與操作紀錄 |

啟動腳本使用 `evms.main:app`。`evms.main2:app` 沿用相同應用程式，供仍使用舊模組名稱的呼叫端匯入。

## 交易與計費

1. OCPP 設備接入 `/ocpp/{charger_id}`。後端查詢設備和使用者，依授權與餘額狀態處理交易開始。Modbus 分支由輪詢取得設備數值和開關狀態。
2. 交易啟動後保存起始讀數、計費模式與帳號。費率設定來自 `LiveSettings` 選定的 `Tou` 設定。時間電價以台灣時間判定季節、日別及時段。
3. 採樣期間以相鄰有效讀數的正向差額計算增量。Modbus 的 `charged_energy` 表示本次交易的累計 kWh，電量費用逐段乘以固定費率或採樣時刻的時間電價，再乘會員倍率並累加。重複讀值與倒退讀值的增量為零。低功率停充用每段增量判斷。按時及按次計費仍按各自費率規則計算，並記錄累計電量。
4. 開單會鎖定 `LiveSettings.Default`，在同一次提交內更新計數器與建立交易。同一充電樁的同一槍口有未結算交易時會拒絕另開一筆。OCPP 可依開單日誌確認重連後的未結算開單請求。
5. 結算以 `ChargerId` 和 `TransactionId` 找到唯一 `Transaction` 記錄、鎖定記錄及會員列，將停止時間、總電量、費用及會員扣款一次提交。已填寫 `StopTime` 的交易視為已結算。OCPP 等提交成功才確認停止，重送時直接確認既有交易。遇到寫入失敗，OCPP 回傳 `InternalError` 供設備重送。
6. Modbus 停充時先將標記為 `modbus_stop` 的最終電表讀值與累計費用寫入交易日誌並同步至磁碟，再將停充快照提交至本機 SQLite，最後嘗試 MySQL 結算。同一筆交易保留第一份快照。服務啟動及其後每 5 秒嘗試排空佇列，直接使用原停充數值。MySQL 完成結算或確認已有 `StopTime` 後，才移除待結記錄。
7. 啟動時掃描槍口 `ConnectorId = 0` 的未結交易。已有 SQLite 快照的交易走原重試流程。其餘交易需有完整停充紀錄，且日誌的樁號、交易編號、帳號、卡號、開始時間、模式、累計電量及費用皆可核對，才重建快照並排入佇列。核對使用保存的會員倍率與分段費率，電表離線時也能重建。缺少停充證據、日誌截斷、欄位矛盾或交易身分不唯一時，會保留未結狀態並列入人工對帳。
8. 人工結案驗證登入者仍有管理權限 9、交易已列入對帳、身分唯一，且會員帳號與查閱時一致。結案後端沿用交易列鎖，將結案欄位、選擇的餘額扣款及 `ModbusReconciliationAudit` 操作紀錄一次提交。重送會取得首次提交的操作紀錄。其他流程已結算的交易須另行核對。

Modbus 停止時使用當時取得的最後一筆電表讀數，高字沿用既有格式中的低 8 位、低字使用 16 位，電度解析度為 0.01 kWh。若讀數下降，會記錄告警並保留先前最高讀數，等新讀數超過後再繼續累計。跨時段的單段電量以當次採樣時刻的費率計價。現場仍需確認實際電表字序、復歸及溢位行為。

逐行 JSON 日誌也供畫面查詢與 OCPP 恢復進行中交易。MySQL 判定結算是否完成，本機 SQLite 保存 Modbus 待結資料與人工對帳原因。只有一般採樣的舊日誌可供人工核對，其最後一筆讀值可能早於實際停充。

OCPP 監控頁面透過 WebSocket 取得程序內的設備和交易狀態。部署時使用單一後端 worker，讓排隊及進行中的交易由同一個程序管理。

## 主要 HTTP／WebSocket 路由

| 路徑 | 用途 |
| --- | --- |
| `/`、`/front_assets` | 管理頁面與前端資源 |
| `POST /login` | OAuth2 表單登入，成功回傳 JWT |
| `/administration/*` | 以登入權杖存取管理 API |
| `GET /administration/modbusReconciliation` | 以登入權杖查詢仍未結算的 Modbus 人工對帳項目 |
| `GET /administration/modbusReconciliation/{transaction_id}?charger_id=...` | 查閱交易、可讀的電表及費用紀錄與實際結案結果 |
| `POST /administration/modbusReconciliation/{transaction_id}/resolve?charger_id=...` | 管理權限 9 確認結案，可選餘額扣款或只結案 |
| `GET /administration/modbusReconciliation/history` | 查閱結案操作紀錄，每頁 30 筆，可傳入 `offset` |
| `/ocpp/{charger_id}` | OCPP 1.6 設備 WebSocket |
| `/liveStatus/*` | 即時狀態查詢及訂閱 |
| `/manual/*` | 管理員登入後遠端啟停、重置或設定功率限制 |
| `POST /uploadStatic` | 登入後上傳樓層底圖，接受 PNG、JPEG，上限 10 MiB |
| `/lineBot/event` | 查詢外部 LINE 事件服務 |

完整路由可在開發環境查看 `/docs` 與 `/openapi.json`。WebSocket 路由需另參照上表及程式。
