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

一般 `unittest` 會執行費率、Modbus 與備份單元測試。要加跑資料庫測試，請啟動獨立的本機測試 MySQL／MariaDB，並在 PATH 提供同系列的匯出與匯入工具（`mariadb-dump` 和 `mariadb`，或 `mysqldump` 和 `mysql`）。設定 `EVMS_TEST_DB_PORT`、`EVMS_TEST_DB_USER`、`EVMS_TEST_DB_PASSWORD` 後，在 `evms_v2/` 執行 `python -m unittest discover -s tests -v`。測試帳號需能建立、移除測試資料庫與建立觸發器。測試只連到 `127.0.0.1`，並建立及移除隨機命名的 `evms_test_*` 資料庫。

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
- 啟用 `EVMS_SQL_BACKUP_ENABLED=true` 前，依下節用服務的執行帳號手動匯出、驗證並試還原。排程每小時整點執行一次。
- `EVMS_LINE_SERVICE=true` 時需設定 `EVMS_LINE_CHANNEL_ACCESS_TOKEN`。LINE 事件查詢另用 `EVMS_LINE_EVENT_BASE_URL` 與 `EVMS_SITE`，事件服務須可通過 TLS 憑證驗證。
- 更新後重新登入取得 JWT。手動控制與上傳 API 呼叫端也需帶 Bearer JWT。使用代理或私有網路限制設備 WebSocket 和站點介面的可達範圍。
- 既有站點上線前須在站點資料庫執行 [人工對帳稽核表遷移](../evms_v2/db/migrations/001_modbus_reconciliation.sql)。可重複執行。新版空庫結構已包含該表。請確認 `Transaction`、`User`、`Admin`、`LiveSettings` 和 `ModbusReconciliationAudit` 使用 InnoDB。既有已結算資料會視為已處理，舊版可能漏扣或同樁重複編號的資料需另行核對。
- `EVMS_ASSETS_PATH` 須指向服務可讀寫且跨重啟保留的本機磁碟或持久卷。更新或搬移服務時，請保留 `schemas/transaction_log/`、`schemas/modbus_settlement.sqlite3` 與尚在使用的 SQLite 日誌檔，並且連接對應的 MySQL 資料庫。SQLite 紀錄由程式自動建立，沿用現有 MySQL 結構。依單一後端 worker 的方式部署，並在啟動新版前停止舊版。
- 佇列尚有待結資料時，該樁須先完成結算才能再次刷卡開單。服務啟動時，已停留在感應區的卡片需移開再感應。

### SQL 備份與完整性驗證

使用與伺服器相容的 `mysqldump`（MySQL）或 `mariadb-dump`（MariaDB），在服務的 PATH 提供工具，或將 `EVMS_SQL_DUMP_EXECUTABLE` 設成執行檔的絕對路徑。未指定時優先尋找 `mysqldump`。備份沿用服務的 `EVMS_DB_*`，帳號需有讀取 EVMS 資料表和 schema、匯出表內資料與資料庫物件的權限。使用單一交易匯出，來源資料表須為 InnoDB。備份時暫停執行 DDL。

在 `evms_v2/` 執行。站點可將 `--output-dir` 指向只有備份作業帳號可存取的資料目錄。

```powershell
$sql = ..\.venv\Scripts\python.exe -m evms.backup create --output-dir 'D:\evms-backups'
if ($LASTEXITCODE -ne 0) { throw 'EVMS backup failed' }
..\.venv\Scripts\python.exe -m evms.backup verify $sql
```

```bash
sql=$(../.venv/bin/python -m evms.backup create --output-dir /srv/evms-backups) &&
  ../.venv/bin/python -m evms.backup verify "$sql"
```

省略 `--output-dir` 時，手動和每小時排程皆寫入 `$EVMS_ASSETS_PATH/sql_backup/`。路徑按 UTC 日期分層，每次產生獨立目錄，內有同名的 `.sql` 和 `.sql.json`。匯出程式必須成功退出，且 SQL 要通過非空、檔頭、完成註記與來源資料表清單檢查，才會一併發布 SQL 與驗證清單。失敗會記錄原因且保留先前有效備份。

- 搬移或複製時保留同目錄下的 SQL 與 JSON，再對副本執行 `python -m evms.backup verify <備份.sql>`。清單記錄 UTC 時間、大小、SHA-256 與資料表，正式回復仍須實際匯入空庫核對資料。
- 稽核表遷移後的回復備份使用 `python -m evms.backup verify <備份.sql> --require-audit`，確認包含 `ModbusReconciliationAudit`。
- 舊版 SQL 沒有清單時，可用 `python -m evms.backup verify <舊備份.sql> --legacy` 檢查檔頭、結尾和核心表。對原檔與副本比對 SHA-256，並以實際回復確認內容。
- 服務日誌如果顯示資料表清單讀取失敗或 `1045 Access denied`，用服務帳號的 `EVMS_DB_*` 檢查帳密、MySQL 帳號來源主機限制和權限，再手動重試匯出及驗證。檢查備份目錄時以通過驗證的最新備份為準。

### 遷移與回復演練

1. 正式切換前先讓進行中的充電交易完成結算，再停止舊版寫入。保存現行程式版本、站點設定、通過驗證的 SQL 備份，以及相同時點的 `EVMS_ASSETS_PATH` 副本。資產副本須包含交易日誌、`schemas/modbus_settlement.sqlite3` 及其尚在使用的 SQLite 日誌檔。
2. 把 SQL 備份與驗證清單複製到演練環境，驗證副本後匯入隔離實例的空資料庫。記錄各表筆數，按主鍵排序比對全欄位內容，並核對欄位、索引與資料表引擎。以 `Transaction.StopTime` 區分已結與未結交易。用站點備份演練時，使用 ASGI 測試客戶端執行登入及對帳 API，保持設備輪詢、LINE 與備份排程停用。扣款測試使用新建的合成會員、交易與管理員。
3. 對演練庫執行兩次 [001 稽核表遷移](../evms_v2/db/migrations/001_modbus_reconciliation.sql)，核對原表與歷史交易。新建的 `ModbusReconciliationAudit` 應為 InnoDB，第一次遷移後應為空表。人工結案須驗證併發、重送、只結案及稽核寫入失敗的回滾結果。
4. 合成結案後暫停演練庫寫入，再匯出並執行 `verify --require-audit`。把該備份和同時點的資產副本還原到另一個空庫，逐表比對並重送已結案的請求，核對餘額與稽核筆數。

以下為 Git Bash 或 Linux 的隔離演練範例。從儲存庫根目錄執行，埠號、帳號及資料庫名稱請使用演練實例設定。先建立三個空資料庫，供遷移、遷移前回復及結案後回復使用。

```bash
mariadb --protocol=TCP --host=127.0.0.1 --port=3307 --user=evms_rehearsal --password --database=evms_rehearsal < site-pre-migration.sql
mariadb --protocol=TCP --host=127.0.0.1 --port=3307 --user=evms_rehearsal --password --database=evms_rehearsal < evms_v2/db/migrations/001_modbus_reconciliation.sql
mariadb --protocol=TCP --host=127.0.0.1 --port=3307 --user=evms_rehearsal --password --database=evms_rollback < site-pre-migration.sql
mariadb --protocol=TCP --host=127.0.0.1 --port=3307 --user=evms_rehearsal --password --database=evms_restored < site-post-migration.sql
```

- **切換前若需回復**，把遷移前備份還原到獨立的空資料庫，核對原表、全部歷史交易及未結狀態，再用對應的站點資產與程式版本測試啟動。
- **已有結案或扣款後若需回復**，先停止新寫入並保存現況。用含 `ModbusReconciliationAudit` 的備份和相符的站點資產回復到獨立資料庫，核對交易、餘額與稽核紀錄是否來自同一時點。重送已結案的請求，確認服務回傳原結果且餘額及稽核筆數維持原值。若備份時點後仍有新的交易或扣款，先依站點帳務流程核對差異，再決定切換方式。

正式切換時，在停止舊版寫入期間完成遷移並核對交易筆數與稽核表。啟動新版前，重新匯出並以 `verify --require-audit` 驗證一次。啟動後確認排程日誌有成功發布紀錄。

### 2026-11-23 本機演練結果

本機最近一份有效備份為 `sql_20240311_13.sql`，其後從 `sql_20240311_14.sql` 到 `sql_20240723_06.sql` 共 1,287 份空檔。舊版使用 shell 重導向直接建立目標檔，且未檢查匯出結果。既有日誌曾記錄 `mysqldump` 的 `1045 Access denied`，時間早於這批空檔，空檔當時的確切伺服器錯誤無法由現存日誌確認。

本次以該有效備份的副本在本機 MariaDB 11.4.14 重跑。站點備份與實際站點上線尚未演練。

| 驗證項目 | 結果 |
| --- | --- |
| 備份完整性與失敗處理 | 從隔離庫匯出 SQL 與清單並通過副本驗證。以錯誤密碼重試得到 1045，上一份有效備份內容一致。單元測試另驗證空檔、截斷、缺表、逾時及 SHA-256 不符會被擋下。 |
| 重複執行遷移 | 執行兩次後，原有九表結構及全欄位逐列校驗值一致。102 筆歷史交易完整，含 92 筆已結及 10 筆未結。 |
| 遷移前備份回復 | 用新版匯出遷移前備份並回復至空庫。原有九表及 102 筆歷史交易的全欄位內容一致。 |
| 合成人工結案 | 兩位管理員併發提交並以不同金額重送後，5.224 元僅扣一次。只結案的交易扣款為零。模擬稽核寫入失敗時，交易及餘額同步回滾。 |
| 結案後備份回復及重送 | 回復後十表一致，包含 102 筆原交易、3 筆合成交易與 2 筆合成結案稽核。重送後合成會員餘額維持 94.776 元。 |

原始備份的 SHA-256 演練前後一致。上述結案測試走實際 FastAPI 路由，使用合成會員及交易。另以隔離 MariaDB 執行完整回歸測試，35 項全數通過。
