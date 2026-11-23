# 開發環境與啟動

## 首次設定

使用 Python 3.12、Node.js 22.12 以上版本，以及 MySQL 相容資料庫。從儲存庫根目錄在 Windows PowerShell 執行以下指令。

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r evms_v2/requirements.txt
npm.cmd --prefix front ci
npm.cmd --prefix front run build
Copy-Item evms_v2/.env.example evms_v2/.env
```

Linux 可用 `python3.12 -m venv .venv`、`.venv/bin/python -m pip install -r evms_v2/requirements.txt`、`npm --prefix front ci` 及 `npm --prefix front run build`。將 `evms_v2/.env.example` 複製到 `evms_v2/.env`。

將 `EVMS_DB_HOST`、`EVMS_DB_PORT`、`EVMS_DB_USER`、`EVMS_DB_PASSWORD`、`EVMS_DB_NAME` 填成開發資料庫設定。`EVMS_JWT_SECRET` 可用 `python -c "import secrets; print(secrets.token_hex(32))"` 產生，將輸出填入 `.env`。

建立空的開發資料庫，由該資料庫執行 [`db/schema.sql`](../evms_v2/db/schema.sql)。這份 SQL 包含 Modbus 對帳稽核表。用下列指令建立開發管理帳號、範例 TOU 與站點設定，執行時輸入開發用密碼。

```powershell
Set-Location evms_v2
..\.venv\Scripts\python.exe -m evms.seed_dev_db --username dev-admin
..\.venv\Scripts\python.exe -m unittest discover -s tests -v
..\.venv\Scripts\python.exe -m uvicorn evms.main:app --host 127.0.0.1 --port 8000
```

在瀏覽器開啟 `http://127.0.0.1:8000/`。API 文件位於 `/docs`。Windows 可從根目錄執行 `evms_v2\evms_v2.bat`，Linux 可執行 `bash evms_v2/run-v2.sh`。開發前端時，在另一個終端執行 `npm --prefix front run dev` 後開啟 Vite 顯示的本機網址。Vite 將 API 與 WebSocket 轉發至 `http://127.0.0.1:8000`，可用 `EVMS_BACKEND_URL` 指定另一個開發後端。

## 計費整合測試

一般 `unittest` 會執行費率與 Modbus 單元測試。要加跑資料庫測試，請啟動獨立的本機測試 MySQL／MariaDB，設定 `EVMS_TEST_DB_PORT`、`EVMS_TEST_DB_USER`、`EVMS_TEST_DB_PASSWORD` 後，在 `evms_v2/` 執行 `python -m unittest discover -s tests -v`。測試帳號需能建立、移除測試資料庫與建立觸發器。測試只連到 `127.0.0.1`，每項測試建立並移除一個隨機命名的 `evms_test_*` 資料庫。

整合測試包含跨時段費用、重送、同一交易的併發扣款、同一會員的不同交易、會員缺失、歷史重複資料及資料庫寫入失敗後重試。Modbus 重啟測試涵蓋三個中斷點：停充日誌落盤後、SQLite 快照寫入前的強制結束，MySQL 提交前寫入失敗，以及 MySQL 已提交但佇列尚未清除。測試使用新的 Python 程序執行 FastAPI 啟動流程，也驗證缺少日誌或停充證據時會標記人工對帳。未指定 `EVMS_TEST_DB_PORT` 時會跳過資料庫整合測試。

## Modbus 人工對帳

登入後在側欄開啟 **Modbus 對帳**（`/modbus-reconciliation`）。**待對帳**顯示未結交易、樁號及原因。開啟一筆交易可查看最近 100 筆可讀的採樣、起始電表讀值和已保存快照。日誌截斷時仍會顯示前面可讀的紀錄。日誌身分與資料庫不符時，紀錄僅供查核。交易編號重複時須先釐清資料身分。

只有 `Admin.permission >= 9` 可提交結案。輸入核定電量、費用及對帳備註，選擇處理方式後勾選確認。可帶入身分相符的採樣或快照時間。未採用已保存的時間時，交易停止欄位以結案時間記帳。

- **從會員餘額扣款**適用於確認尚未收取的正數費用。費用扣至原交易的會員帳號。
- **只結案，餘額不變**適用於已另行收費、免收或其他經核對的處理方式。核定費用會寫入交易，免收時填 `0`。操作紀錄會顯示實際扣款 `0` 元。

結案後交易會移出待對帳清單。**結案紀錄**可查詢操作者、結案時間、核定電量及費用、實際扣款和備註。SQLite 保留原對帳標記及可能已有的快照供查核。管理 API 也可在 `/docs` 查看。

| 原因 | 對帳線索 |
| --- | --- |
| `missing_log`、`unreadable_log` | 交易日誌缺失或無法讀取 |
| `incomplete_log`、`missing_stop_evidence` | 日誌截斷或只有一般採樣 |
| `invalid_log`、`invalid_log_path`、`unexpected_record_after_stop`、`unsupported_mode` | 日誌格式、檔案位置、停充後額外紀錄或計費模式待確認 |
| `identity_mismatch`、`ambiguous_transaction`、`missing_account` | 日誌與交易欄位不一致、交易編號不唯一或帳號缺失 |
| `inconsistent_meter_or_fee`、`inconsistent_sample_time`、`missing_recorded_tariff` | 讀值、時間、費用或原費率需要核對 |
| `settlement_conflict` | 快照與資料庫交易或會員狀態衝突，需先核對帳務 |

## 既有站點遷移

- 以站點既有的 DB、TOU、登入帳號、TLS 與設備設定為準。空庫初始化指令只適用於開發資料庫。
- 將站點專用設定填入 `evms_v2/.env` 或服務環境變數。自訂 `EVMS_ASSETS_PATH` 時，使用儲存庫外的資料目錄。TLS 證書及私鑰可用 `EVMS_TLS_CERT` 與 `EVMS_TLS_KEY` 指定給 Linux TLS 腳本，或由反向代理終止 TLS。
- 統一由 FastAPI 或同一個反向代理對外提供前端、API 與 WebSocket。React 依瀏覽器的來源選用 HTTP(S) 和 WS(S)。跨來源整合的允許清單使用 `EVMS_CORS_ORIGINS`。
- 啟用 `EVMS_SQL_BACKUP_ENABLED=true` 前，確認 MySQL 用戶端的 `mysqldump` 在服務路徑內，且站點備份可讀取。排程每小時執行一次。
- `EVMS_LINE_SERVICE=true` 時需設定 `EVMS_LINE_CHANNEL_ACCESS_TOKEN`。LINE 事件查詢另用 `EVMS_LINE_EVENT_BASE_URL` 與 `EVMS_SITE`，事件服務須可通過 TLS 憑證驗證。
- 更新後重新登入取得 JWT。手動控制與上傳 API 呼叫端也需帶 Bearer JWT。使用代理或私有網路限制設備 WebSocket 和站點介面的可達範圍。
- 既有站點上線前須在站點資料庫執行 [人工對帳稽核表遷移](../evms_v2/db/migrations/001_modbus_reconciliation.sql)。可重複執行。新版空庫結構已包含該表。請確認 `Transaction`、`User`、`Admin`、`LiveSettings` 和 `ModbusReconciliationAudit` 使用 InnoDB。既有已結算資料會視為已處理，舊版可能漏扣或同樁重複編號的資料需另行核對。
- `EVMS_ASSETS_PATH` 須指向服務可讀寫且跨重啟保留的本機磁碟或持久卷。更新或搬移服務時，請保留 `schemas/transaction_log/`、`schemas/modbus_settlement.sqlite3` 與尚在使用的 SQLite 日誌檔，並且連接對應的 MySQL 資料庫。SQLite 紀錄由程式自動建立，沿用現有 MySQL 結構。依單一後端 worker 的方式部署，並在啟動新版前停止舊版。
- 佇列尚有待結資料時，該樁須先完成結算才能再次刷卡開單。服務啟動時，已停留在感應區的卡片需移開再感應。
