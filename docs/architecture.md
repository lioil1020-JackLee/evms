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

啟動腳本使用 `evms.main:app`。`evms.main2:app` 沿用相同應用程式，供仍使用舊模組名稱的呼叫端匯入。

## 交易與計費

1. OCPP 設備接入 `/ocpp/{charger_id}`。後端查詢設備和使用者，依授權與餘額狀態處理交易開始。Modbus 分支由輪詢取得設備數值和開關狀態。
2. 交易啟動後保存起始讀數、計費模式與帳號。費率設定來自 `LiveSettings` 選定的 `Tou` 設定。時間電價以台灣時間判定季節、日別及時段。
3. 充電中記錄電表及費用。OCPP 電度路徑以相鄰電表讀數的差額乘時段電價及會員倍率，將各筆金額累加。Modbus 目前以相鄰讀數差額計算該筆費用，會覆蓋上一筆。時間計費的分鐘取整及倍率處理，在兩條路徑也不同。
4. 交易結束時更新 `Transaction` 的停止時間、總電量及費用，再扣 `User.Balance`。兩次寫入目前各自提交。程式也另外寫出逐行 JSON 交易紀錄供查詢及恢復使用。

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
