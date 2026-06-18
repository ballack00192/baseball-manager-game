# 純文字棒球隊養成／經營模擬遊戲 MVP

這是一個使用 React + TypeScript + Vite 製作的單機網頁版純文字棒球隊養成／經營模擬遊戲。專案目前只使用架空聯盟、架空球隊與架空球員，不需要後端、不需要登入，也不包含任何真實職棒授權內容。

## 目前 MVP 功能

- 建立「未來棒球聯盟 Neo Baseball League」與 4 支虛構球隊。
- 每隊自動產生 9 名野手與 5 名投手。
- 球員包含年齡、守位、慣用手、打擊能力、投球能力與潛力。
- 可模擬 9 局比賽，平手時延長到最多 12 局，仍平手則和局。
- 比賽結果頁支援播放控制，可用逐半局或逐球模式重播同一場已模擬比賽。
- 打席結果包含三振、保送、滾地出局、飛球出局、一壘安打、二壘安打、三壘安打、全壘打。
- 逐球戰報包含壞球、好球、揮空、界外與球進場內，並遵守三好球三振、四壞球保送、二好球後界外不增加好球數。
- 根據打者與投手能力計算機率，讓高能力球員長期表現更好。
- 實作基本跑壘、得分、逐打席文字戰報、Box Score、打者與投手單場統計。
- 顯示玩家球隊總覽、球員列表、下一場對戰、比賽結果與聯盟排名。
- 使用 localStorage 保存聯盟狀態、球隊資料、球員資料、戰績、已進行比賽數與下一場對戰。
- 提供「重新開始新聯盟」按鈕清除舊進度並重新產生架空聯盟。

## 安裝與啟動

主要開發環境為 WSL Ubuntu。建議將專案放在 WSL Linux 檔案系統，例如：

```bash
~/projects/baseball-manager-game
```

不建議放在 `/mnt/c/Users/...`、Windows Documents 或其他 Windows 檔案系統路徑下開發，以避免 npm、Vite、Codex CLI 與檔案監看效能問題。

建議開發工具：

- WSL Ubuntu
- Git
- Node.js / npm
- React + TypeScript + Vite
- Codex CLI
- VS Code Remote WSL

```bash
npm install
npm run dev
```

啟動後開啟 Vite 顯示的本機網址即可遊玩。

## WSL 開發流程

以下流程預設在 WSL Ubuntu shell 中執行，且專案位於 WSL Linux 檔案系統。

```bash
mkdir -p ~/projects
cd ~/projects
git clone <repository-url> baseball-manager-game
cd baseball-manager-game
```

安裝相依套件：

```bash
npm install
```

啟動開發伺服器：

```bash
npm run dev
```

執行正式建置檢查：

```bash
npm run build
```

使用 Codex CLI 協作開發：

```bash
codex
```

提交並推送變更：

```bash
git add README.md AGENTS.md AI_RULES.md
git commit -m "docs: update WSL Codex development workflow"
git push
```

## Build

```bash
npm run build
```

建置輸出會產生在 `dist/`。

## 比賽播放模式

比賽播放頁提供兩種播放模式：

- 逐半局：預設模式。每次播放一個半局，例如 1 局上、1 局下、2 局上，並一次追加該半局的戰報事件。
- 逐球：每次播放一個 PitchEvent，顯示目前打者、投手、球數、壘包、出局數與比分變化。

播放速度可選：

- 慢速：2000ms
- 正常：1000ms，預設值
- 快速：500ms
- 極速：150ms

播放中可即時切換速度，下一個播放事件會套用新的 interval。

播放模式切換採安全切換點：

- 逐半局切到逐球時，目前正在播放的半局會先依逐半局完成，下一個半局開始逐球播放。
- 逐球切到逐半局時，會先完成目前這一球與其後續打席結果，再改用逐半局播放。
- 播放模式只影響呈現，不會在播放過程中重新模擬比賽。

「重新播放本場比賽」只會把同一場比賽的播放進度歸零，不會重新產生不同結果。Box Score、戰報、最終比分與球員統計都來自同一份已模擬完成的 `GameResult`。

## 目前限制

- 第一版只有單機網頁版，沒有後端、帳號或登入。
- 沒有多人連線、薪資、交易、選秀、二軍、傷病與季後賽。
- 投手調度目前簡化為單一投手完成比賽。
- 失誤目前固定為 0。
- 賽程為 MVP 輪替邏輯，不是真實完整賽季排程。

## 未來可擴充方向

- 完整賽季賽程、排名規則與季後賽。
- 球員成長、老化、訓練與潛力開發。
- 投手輪值、牛棚調度與疲勞系統。
- 薪資、合約、交易與選秀。
- 球隊戰術設定與打線調整。
- 更細緻的守備、失誤、跑壘與球場因素。

## 專案規則

所有聯盟、球隊、球員、Logo 與資料都必須是架空虛構內容。不得使用 MLB、CPBL、NPB 或任何真實球隊、真實球員、真實 Logo、真實聯盟名稱作為遊戲內容。
