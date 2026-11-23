# EVMS 充電樁管理與計費

EVMS 提供充電樁監控、遠端控制、使用者與餘額管理、交易查詢及時間電價設定。Python FastAPI 後端透過 OCPP 1.6 WebSocket 或 Modbus 控制設備，MySQL 儲存帳號、設備及交易資料，管理介面使用 React。

`front/` 包含可編輯的 React／TypeScript 前端及 npm 鎖檔。`evms_v2/` 包含 FastAPI 後端、環境變數範本、資料庫結構及計費測試。啟動流程見開發文件。

- [系統架構與計費流程](docs/architecture.md)
- [開發環境與啟動](docs/development.md)
- [站點部署、SQL 備份與回復](docs/development.md#既有站點遷移)
- [重構範圍與待驗證項目](docs/refactoring.md)

原始版本標記見 [`evms_v2/current_version`](evms_v2/current_version)。GitHub 儲存庫用於管理程式及文件，站點設定、憑證、正式資料庫和交易紀錄由各站點保管。
