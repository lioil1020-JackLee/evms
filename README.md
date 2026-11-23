# EVMS 充電樁管理與計費

EVMS 提供充電樁監控、遠端控制、使用者與餘額管理、交易查詢及時間電價設定。Python FastAPI 後端透過 OCPP 1.6 WebSocket 或 Modbus 控制設備，MySQL 儲存帳號、設備及交易資料，管理介面使用 React。

`front/` 包含可編輯的 React／TypeScript 前端及 npm 鎖檔。`evms_v2/` 包含 FastAPI 後端、環境變數範本、資料庫結構及計費測試。啟動流程見開發文件。

- [系統架構與計費流程](docs/architecture.md)
- [開發環境與啟動](docs/development.md)
- [站點部署、SQL 備份與回復](docs/development.md#既有站點遷移)
- [重構範圍與待驗證項目](docs/refactoring.md)

原始版本標記見 [`evms_v2/current_version`](evms_v2/current_version)。GitHub 儲存庫用於管理程式及文件，站點設定、憑證、正式資料庫和交易紀錄由各站點保管。

## GitHub Actions 自動驗證

每次推送都會觸發 `EVMS CI`。開啟 Pull Request、推送新提交到 PR 分支或重新開啟 PR，也會觸發 PR 檢查。每次執行會啟動獨立的 MariaDB 11.4 容器，只使用合成資料與測試帳密，無需設定站點連線或 GitHub Secrets。

- **備份與回復**會實際匯出 SQL，檢查 SHA-256 與資料表清單後，將副本匯入空資料庫。另驗證匯出失敗時會保留先前的有效備份。
- **稽核表遷移**會對含已結與未結交易的測試庫重複套用遷移，比對原表結構及全欄位資料。
- **防重複扣款**會驗證併發結案只扣款一次，並在資料庫回復後重送結案，確認沿用原結果且餘額與稽核紀錄一致。工作流程也會執行既有計費與 Modbus 重啟回歸測試。

在 PR 的 **Checks** 分頁可查看 **Backup, migration, and billing** 的結果與日誌。 [GitHub Actions 執行紀錄](https://github.com/lioil1020-JackLee/evms/actions/workflows/evms-ci.yml)

### 用腳本確認 CI 並合併

在本機儲存庫根目錄使用 PowerShell 7.2 以上。Git Credential Manager 須已登入可合併 `lioil1020-JackLee/evms` PR 的 GitHub 帳號。將 `123` 換成你的 PR 編號。

```powershell
$prNumber = 123
pwsh -NoProfile -File .\scripts\merge-evms-pr.ps1 -PullRequest $prNumber -CheckOnly
pwsh -NoProfile -File .\scripts\merge-evms-pr.ps1 -PullRequest $prNumber
```

第一條指令只檢查。第二條在通過檢查後，把 PR 的提交壓成單一提交合併到 `main`。

腳本只處理開啟且非草稿的 `main` PR。它會核對 PR 最新提交的 `pull_request` 執行，確認 EVMS CI 的最新一次執行、測試工作和測試步驟均成功，再帶入驗證過的提交 SHA 送出合併請求。如果 CI 仍在排隊、執行中、失敗、被跳過，或找不到可核對的執行，腳本會回傳非零結束碼。如果推送了新提交，須等該提交的 CI 通過。

此私人儲存庫使用 GitHub Free。這項檢查由腳本執行，直接從 GitHub 網頁合併時仍須人工確認 **Checks**。 [GitHub 分支保護說明](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)

本機可用相同的測試套件搭配獨立資料庫重跑。 [計費整合測試](docs/development.md#計費整合測試)
