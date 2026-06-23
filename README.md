# 純文字棒球隊養成／經營模擬遊戲 MVP

這是一個使用 React + TypeScript + Vite 製作的單機網頁版純文字棒球隊養成／經營模擬遊戲。專案目前只使用架空聯盟、架空球隊與架空球員，不需要後端、不需要登入，也不包含任何真實職棒授權內容。

## 目前 MVP 功能

- 建立「未來棒球聯盟 Neo Baseball League」與固定 6 支虛構球隊。
- 例行賽採 60 場、上下半季制：每隊對其他 5 隊各 12 場，全聯盟 180 場，每個比賽日 3 場，共 60 個比賽日。
- 每個比賽日會完整模擬 3 場比賽；玩家場次進入播放頁，另外兩場 AI 比賽直接模擬，但三場都會保存逐場紀錄、球員統計、投手疲勞、戰績與賽程結果。
- 每隊自動產生 40 人名單：一軍 28 人、二軍 12 人。
- 球員包含年齡、守位、慣用手、打擊能力、投球能力與潛力。
- DH 是打線 slot，不是球員守備位置；新聯盟不會產生守位為 DH 的球員，DH slot 可由任何一軍野手擔任。
- 玩家可在球隊總覽使用拖曳式「先發陣容 / 棒次編輯」設定 9 個 lineup slot 與棒次。非 DH slot 使用相容守位規則，DH 可由任一一軍野手擔任；驗證失敗不可儲存。
- 球隊總覽頁的主要卡片可展開 / 縮起，狀態會以 localStorage 保留；縮起卡片不會清除先發陣容草稿等內部編輯狀態。
- 「先發陣容 / 棒次編輯」的一軍野手池與打線草稿都有獨立垂直卷軸，方便把底部球員拖曳到任一棒次並調整棒次。
- 投手角色支援 SP / RP / CP；每隊一軍至少 4 名 SP 與 1 名 CP，先發投手由 `startingRotation` 決定，並支援比賽中換投。
- 先發輪值不固定 5 人，而是等於所有一軍 SP；RP / CP 改成 SP 會自動加入輪值，SP 改成 RP / CP 會自動移出輪值，球隊總覽會顯示目前 SP1～SPN 順序並標示下一場先發。
- `rotationIndex` 代表下一場先發；重建輪值時若原下一場先發仍合法會保留同一位投手，若該投手被改成 RP / CP 或下放二軍，會接到原輪值順序中的下一位合法一軍 SP，不會無故重設為 0。
- 投手勝敗、中繼點與救援點採簡化遊戲規則，依最後領先事件、投手 of record 與責任投手判定；繼承跑者得分會歸屬原責任投手，並影響敗投與失分歸屬。
- 投手支援賽季疲勞與休息狀態；登板後會依投球數累積 fatigue，未登板會逐步恢復。Game engine 會避開疲勞 RP / CP，疲勞投手若登板，表現與本場投球上限會下降。
- 可模擬 9 局比賽，平手時延長到最多 12 局，仍平手則和局。
- 比賽結果頁支援播放控制，可用逐半局或逐球模式重播同一場已模擬比賽。
- 打席結果包含三振、保送、滾地出局、飛球出局、一壘安打、二壘安打、三壘安打、全壘打。
- 逐球戰報包含壞球、好球、揮空、界外與球進場內，並遵守三好球三振、四壞球保送、二好球後界外不增加好球數。
- 根據打者與投手能力計算機率，讓高能力球員長期表現更好。
- 實作基本跑壘、得分、逐打席文字戰報、Box Score、打者與投手單場統計。
- 顯示玩家球隊總覽、賽季球員成績列表、下一場對戰、比賽結果與聯盟排名。
- 球隊總覽的球員列表顯示賽季成績；球員能力值可透過滑鼠移到姓名 tooltip 查看。
- 球隊總覽的一軍野手、一軍投手、二軍野手、二軍投手清單採固定高度獨立捲動，表格標題列會在各自清單內凍結，方便對照欄位。
- 球隊總覽可手動進行一軍 / 二軍一換一升降；交換後兩名球員都有 3 場升降冷卻，冷卻中不能再次交換；比賽只使用一軍球員。
- 二軍球員會在一軍比賽播放完成後累積簡化二軍成績，並與一軍賽季成績分開保存。
- 二軍球員會依年齡、潛力、能力上限與二軍表現累積成長進度，達標後單項能力 +1。
- 玩家球隊會顯示升降建議但不自動升降；AI 球隊會保守執行自動一二軍升降，並遵守冷卻與名單合法性。若 AI 升降後無法重建合法 lineup，該推薦會跳過，不會中斷比賽。
- 目前尚未實作傷病、玩家手動換投、牛棚排序 UI、跳過疲勞先發或完整休兵日賽程。
- 使用 localStorage 保存聯盟狀態、球隊資料、球員資料、戰績、逐場球員數據、一軍與二軍賽季累積球員數據、已進行比賽數與下一場對戰。
- 第 60 個比賽日完成後，例行賽會停在結束畫面，顯示全年排名、上半季冠軍、下半季冠軍與季後賽資格預覽；玩家可建立季後賽，不會自動直接開始下一季。
- 季後賽採架空遊戲規則，參考 CPBL 上下半季概念但不使用任何真實職棒資料：上下半季冠軍不同時，全年勝率較高的季冠軍直接進總冠軍賽，另一支季冠軍與外卡隊打季後挑戰賽；同隊包辦上下半季時，該隊直接進總冠軍賽，全年第 2、3 名打季後挑戰賽。
- 季後挑戰賽與總冠軍賽都支援系列賽勝場、逐場結果、玩家隊逐場播放與 AI 自動模擬。季後賽不可和局；若模擬出和局會重新產生該場直到有勝敗。
- 總冠軍出爐後會自動產生本季獎項、套用獎項能力成長，並顯示「開始下一季」。
- 支援生涯數據，且例行賽與季後賽生涯打擊 / 投球成績分開累積。
- 新增「紀錄館」頁面，可查詢歷年總冠軍、上下半季冠軍、歷年排名、歷年獎項，以及球員生涯例行賽 / 季後賽 / 合計數據。
- 紀錄館可搜尋球員、依球隊篩選、查看單一球員生涯摘要；生涯數據不會因開始下一季而歸零。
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
- Claude Code CLI
- VS Code Remote WSL

### 新 WSL 環境安裝 Node.js / npm

如果新電腦或新 WSL Ubuntu 環境中還沒有 `node` / `npm`，在專案目錄執行 `npm run build` 可能會出現 `Command 'npm' not found`，並提示可使用 `sudo apt install npm`。本專案不建議直接使用 Ubuntu apt 安裝 npm，因為 apt 版本可能偏舊；建議使用 `nvm` 安裝 Node.js LTS，npm 會隨 Node.js 一起安裝。

```bash
sudo apt update
sudo apt install -y curl ca-certificates git
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
source ~/.bashrc
nvm install --lts
nvm use --lts
node -v
npm -v
```

如果 `source ~/.bashrc` 後仍找不到 `nvm`，請關閉目前的 WSL terminal，重新開啟後再執行：

```bash
nvm install --lts
nvm use --lts
node -v
npm -v
```

安裝完成後，在專案根目錄執行：

```bash
npm install
npm run build
```

`npm install` 會依照 `package.json` / `package-lock.json` 安裝專案依賴。`npm run build` 會執行 TypeScript 檢查與 Vite build。如果 `npm install` 顯示 low severity vulnerability，先不要急著執行 `npm audit fix`，避免把套件版本調整混入非套件升級的 commit；除非本次任務明確要處理相依套件安全更新。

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
git add README.md AGENTS.md AI_RULES.md CLAUDE.md
git commit -m "docs: update WSL Codex development workflow"
git push
```

## AI 開發：新對話初始化 Prompt

當 Codex CLI、Claude Code CLI 或其他 AI coding agent 開新 session，且不能 resume 舊 session 時，第一個 prompt 應先要求 AI 讀取專案文件與核心程式，只做專案上下文初始化，不要直接修改功能。這樣可以讓 AI 先理解目前的架空資料規則、no-spoiler 播放流程、pendingLeague 保存邊界、賽季 / 季後賽流程與敏感區域，避免在不了解專案狀態時亂改。

新 session 第一個 prompt 應要求 AI 讀取 `README.md`、`AGENTS.md`、`AI_RULES.md`，若使用 Claude Code 也讀 `CLAUDE.md`，並讀核心 TypeScript 型別與遊戲流程檔案後回覆專案狀態摘要。這個初始化階段不得修改檔案、不得 commit、不得重設 localStorage，也不得改 no-spoiler、pendingLeague、GameResult、比賽模擬、季後賽、獎項結算或生涯數據累積等敏感流程。

可直接複製以下 prompt 作為新 AI coding session 的第一個指令：

```text
我正在開發一款 React + TypeScript + Vite 的純文字架空棒球經營模擬遊戲。Repo：ballack00192/baseball-manager-game。

這是新的 AI coding session，不能 resume 舊 session。請先只做「專案上下文初始化」，不要修改任何檔案，不要 commit，不要新增功能。

請先閱讀並整理以下檔案與程式結構：

- README.md
- AGENTS.md
- AI_RULES.md
- CLAUDE.md，如果存在
- package.json
- src/types/baseball.ts
- src/App.tsx
- src/game/teamGenerator.ts
- src/game/seasonEngine.ts
- src/game/gameEngine.ts
- src/game/rosterManagement.ts
- src/game/aiRosterManagement.ts
- src/game/postseason.ts
- src/game/seasonAwards.ts，如果存在
- src/game/recordBook.ts，如果存在
- src/storage/saveGame.ts
- src/components/TeamOverview.tsx
- src/components/LineupEditor.tsx，如果存在
- src/components/RecordsPage.tsx，如果存在
- src/components/CollapsibleSection.tsx，如果存在
- src/styles.css

請回覆目前專案狀態摘要，包含：

1. 目前已完成的主要功能。
2. League / Team / Player / GameResult 的核心資料模型。
3. 目前賽季流程：
   - 例行賽
   - 上下半季
   - 季後挑戰賽
   - 總冠軍賽
   - offseason
   - 下一季啟動
4. pendingLeague / no-spoiler / visibleEvents / eventCursor 的保存與播放規則。
5. 玩家球隊與 AI 球隊的升降規則。
6. lineup / DH / 相容守位 / 先發棒次編輯器規則。
7. 投手角色、先發輪值、疲勞、勝敗投 / HLD / SV 規則。
8. 個人獎項、獎項能力成長、生涯數據、歷年紀錄頁目前怎麼做。
9. 目前 UI 結構：
   - 球隊總覽
   - 可收合卡片
   - 先發陣容 / 棒次編輯
   - 紀錄館
10. 目前文件中明確禁止改動或需要保護的流程。
11. 後續開發時最容易踩雷的地方。

重要規則：

- 這次只讀檔與整理上下文。
- 不要修改任何檔案。
- 不要執行破壞性指令。
- 不要重設 localStorage。
- 不要改 GameResult、no-spoiler、pendingLeague、比賽模擬、季後賽、獎項結算或生涯數據累積邏輯。
- 所有資料都必須是架空球隊、架空球員、架空聯盟，不得使用真實職棒資料、真實球隊、真實球員或 logo。
- 之後每次實作功能時，都要同步更新 README.md、AGENTS.md、AI_RULES.md；如果有 Claude Code 專案規則相關異動，也要同步更新 CLAUDE.md。
- 若需求有模糊或可能歧義之處，請先提出確認問題，不要自行假設後直接改。
- 每次修改完成後都要跑 npm run build。
- 回覆最後請列出「我已讀到的關鍵檔案」與「目前不建議碰的敏感區域」。
```

## Build

```bash
npm run build
```

建置輸出會產生在 `dist/`。

## GitHub Pages 部署與 PR 檢查

本專案可透過 GitHub Actions 自動檢查 PR 並部署到 GitHub Pages。`vite.config.ts` 已設定 production base path 為 `/baseball-manager-game/`，部署到 GitHub Pages 時必須維持此設定。

GitHub Pages URL 規則：

```text
https://<github-username>.github.io/baseball-manager-game/
```

本 repo `ballack00192/baseball-manager-game` 的預期網址：

```text
https://ballack00192.github.io/baseball-manager-game/
```

PR 檢查 workflow 位於 `.github/workflows/ci.yml`。Pull request 目標為 `main` 時會先執行 CI，push 到 `main` 時也會執行。CI job / required status check 名稱是 `build`，內容是：

```bash
npm ci
npm run build
```

建議在 GitHub repository settings 對 `main` 設定 branch protection，並要求 required status check `build` 通過後才允許 merge。開發流程應維持 feature branch -> PR -> CI build -> review -> merge main -> 自動部署，不要直接 push 到 `main`。

部署 workflow 位於 `.github/workflows/deploy-pages.yml`。PR 合併到 `main` 後，`main` 的 push 會觸發部署 workflow；也可以在 GitHub Actions 手動執行 `workflow_dispatch`。部署 workflow 會執行 `npm ci`、`npm run build`，接著將 `dist/` 作為 Pages artifact 上傳並部署到 GitHub Pages。GitHub repository settings 的 Pages source 需設為 GitHub Actions。

目前專案沒有使用前端 router，所有畫面都由 React state 控制並由同一個 `index.html` 載入；在 GitHub Pages 的 `/baseball-manager-game/` 路徑重新整理不需要額外 deep-link fallback。若未來加入前端路由，需改用 hash routing，或新增 GitHub Pages fallback，避免重新整理深層路徑時 404。

注意：GitHub Pages 與本機開發都使用瀏覽器 localStorage，但儲存空間依網域與 path 隔離；部署版不會讀取 `localhost` 的遊戲進度。

## 比賽前戰術設定

球隊總覽頁提供「比賽戰術設定」可收合卡片。玩家可在比賽前用草稿狀態調整先發投手續投傾向、牛棚使用傾向、終結者使用規則、進攻傾向與跑壘 / 盜壘傾向，按「儲存設定」後才更新正式 `team.strategy`，也可「重設為標準」。

戰術設定會保存到 localStorage。舊存檔缺少 strategy 時會 migration 到標準 / 均衡預設值。

戰術設定只影響之後新產生的比賽：玩家按「開始下一場比賽」產生新的 `GameResult` 時才讀取當下設定。已產生、尚未播放完成或正在重新播放的 `GameResult` 不會因後續調整而改變。若有 `pendingLeague` 或玩家比賽尚未完成，總覽頁會停用戰術修改，避免誤以為設定會影響當場比賽。

第一版戰術影響幅度保持保守：投手策略只微調先發換投、牛棚與終結者使用門檻；進攻策略小幅調整三振、進場、安打與長打權重；跑壘策略只小幅影響安打後推進機率。目前 game engine 尚未產生盜壘事件，所以 SB / CS 仍維持既有保存欄位與 0 值。

## 球員卡

球員列表與紀錄館生涯數據列可開啟只讀球員卡。球員卡顯示球員姓名、目前球隊、一軍 / 二軍、守位或投手角色、能力值、本季成績、生涯例行賽成績、生涯季後賽成績、獎項紀錄、獎項累積能力提升、升降冷卻與最近成長紀錄。

球員卡只讀取 `League` 既有資料、`playerSeasonStats`、`minorLeagueSeasonStats`、career stats、`awardHistory` / `seasonSummaries` 與 `developmentLog`。打開或關閉球員卡不得修改 league state，不得重算獎項、成長、比賽或任何保存流程；缺資料時顯示 `—` 或空狀態。

## 比賽播放模式

比賽播放頁提供兩種播放模式：

- 逐半局：預設模式。每次播放一個半局，例如 1 局上、1 局下、2 局上，並一次追加該半局的戰報事件。
- 逐球：每次播放一個 PitchEvent，顯示目前打者、投手、球數、壘包、出局數與比分變化。

比賽播放頁採 no-spoiler 呈現。雖然系統會先產生完整 `GameResult` 以確保結果可重現，但 UI 在播放完成前不會揭露最終比分、勝敗結果或未播放事件。進入播放頁時會從賽前 0：0 開始，播放過程只顯示目前已播放事件揭露的資訊。

播放中會顯示 Live Box Score、Live 打者統計與 Live 投手統計。這些 Live 資訊都由 `visibleEvents` 推導，不會直接讀取最終 `finalScore`、`boxScore` 或 `playerStats` 來提前劇透結果。Live Box Score 的即時比分只能隨已揭露事件單調推進，不得因同一得分 play 的 `plateAppearanceResult` 與後續 `runScored` event 順序讓 `scoreAfter` 倒退而重複加分。Live Box Score 固定顯示 1～9 局欄位；延長賽欄位只會在播放事件實際進入該局後顯示。

Live 打者統計會從賽前先列出兩隊先發 9 人，所有數字由 0 開始再隨已播放事件累積。Live 投手統計會先列出兩隊先發投手，後援投手上場後再追加。先發名單屬於賽前資訊，不算劇透；統計數字仍必須由 `visibleEvents` 推導。

比賽頁提供狀態視覺面板：左側「場上狀態」卡片整合壘包圖與 B / S / O 指示燈；右側「目前對戰」卡片顯示投手與打者，並標示所屬球隊。壘包圖只反映目前已播放事件揭露的壘包狀態，B / S / O 指示燈只反映目前球數與出局數。

戰報文字區位於目前比賽狀態與 Box Score 中間，最新事件顯示在最上方，高度縮小為約 5 行，超出內容可在區塊內捲動。

完整最終 Box Score、打者統計與投手統計會在比賽結束後顯示。Live Box Score 的資料來源是 `visibleEvents`；最終 Box Score 的資料來源是完成後的 final lines / completed result，兩者不可混用。

播放速度可選：

- 慢速：2000ms
- 正常：1000ms，預設值
- 快速：500ms
- 極速：150ms

播放中可即時切換速度，下一個播放事件會套用新的 interval。

播放模式切換採安全切換點：

- 賽前尚未播放時切換播放模式會立即生效，不會進入等待切換狀態。
- 播放中才會等待下一個安全切換點。
- 逐半局切到逐球時，目前正在播放的半局會先依逐半局完成，下一個半局開始逐球播放。
- 逐球切到逐半局時，會先完成目前這一球與其後續打席結果，再改用逐半局播放。
- 播放模式只影響呈現，不會在播放過程中重新模擬比賽。

「重新播放本場比賽」只會把同一場比賽的播放進度歸零，不會重新產生不同結果。Box Score、戰報、最終比分與球員統計都來自同一份已模擬完成的 `GameResult`，但完整結果只會在播放完成後顯示。

比賽播放完成後，「返回球隊總覽」按鈕位於「比賽播放控制」卡片中，顯示在「重新播放本場比賽」右邊。比賽未完成前不顯示返回按鈕，避免破壞 `pendingLeague` commit timing、`eventCursor`、`visibleEvents` 或 no-spoiler 播放流程。

## 球員數據保存

比賽播放完成後會提交逐場球員數據到 `gameRecords`，並累積一軍球員成績到 `playerSeasonStats`。目前保存打擊、跑壘與投球原始計數，支援後續製作逐場紀錄、球員頁與排行榜。

打者逐場紀錄會從 `GameResult` 與 events 推導 PA、AB、H、1B、2B、3B、HR、RBI、R、BB、SO、SB、CS，並提供 AVG、OBP、SLG、OPS 的安全計算值。跑壘紀錄保留 SB / CS 欄位，但目前 game engine 尚未產生盜壘事件，所以 SB / CS 暫為 0。

投手逐場紀錄會保存 outsPitched、投球數、好球數、壞球數、H、R、ER、BB、SO、HR、W、L、ND、SV、HLD，並提供 ERA、WHIP 的安全計算值。投手勝敗、中繼點與救援點採簡化遊戲規則，依最後領先事件、pitcher of record、responsiblePitcher 與救援/中繼情境判定。

球員逐場紀錄與賽季累積數據只會在比賽播放完成後提交一次；重新播放同一場比賽不會重新累加。

六隊賽季中，每個比賽日的 3 場比賽都會先進入 `pendingLeague`，包含玩家比賽與兩場 AI 比賽的結果、逐場紀錄、球員賽季統計、投手疲勞、二軍簡化成績、二軍成長與 AI 升降。只有玩家比賽播放完成後才會寫入 localStorage；播放完成前不會保存當日任何一場結果。

季後賽也遵守相同保存規則。玩家隊參與的季後賽比賽會先產生完整 `GameResult` 並進入播放頁，播放完成後才提交該場結果、系列賽勝場、逐場紀錄、球員統計、投手疲勞與輪值推進。純 AI 季後賽可用按鈕模擬下一場或在玩家已淘汰/未晉級後模擬到總冠軍，所有季後賽比賽都會寫入 `gameRecords`，並以 `gameType: "postseason"` 與 round 欄位保留追溯資訊。

每場比賽提交 `playerSeasonStats` 時，也會依 `gameType` 累積到生涯統計：例行賽進 `careerRegularStats`，季後賽進 `careerPostseasonStats`。開始下一季會清空當季 `playerSeasonStats`、`minorLeagueSeasonStats` 與 `gameRecords`，但生涯數據會保留。

總冠軍產生後會自動建立 `SeasonSummary`，包含年度總冠軍、上下半季冠軍、全年排名與獎項。年度獎項只看例行賽成績，包含年度 MVP、打擊王、全壘打王、打點王、年度最佳投手、防禦率王、三振王與救援王；總冠軍賽 MVP 優先看總冠軍賽資料，候選人限定總冠軍隊球員。

個人獎項會帶來能力成長，且獎項成長允許能力突破 100。這是獎項專屬例外；普通訓練與二軍成長仍維持 100 上限。同一球員若獲得多個獎項，能力提升會疊加。

二軍成績保存於 `minorLeagueSeasonStats`，與一軍 `playerSeasonStats` 分開。每次一軍比賽播放完成後，所有球隊當下的二軍球員會累積一個簡化二軍比賽日：二軍野手累積 AVG / OPS / HR / RBI / SB / BB / SO 等原始計數，二軍投手累積 ERA / WHIP / IP / SO / BB / pitches / strikes / balls 等原始計數。這是簡化模擬，不會產生完整二軍比賽戰報、二軍 Box Score 或二軍賽程。

二軍成長系統只作用於 `rosterStatus === "minor"` 的球員。每個二軍比賽日會依年齡、潛力、目前能力與二軍表現累積 `developmentProgress`，進度達標後能力最多提升 1 點，能力上限為 100，提升事件會寫入 `developmentLog`。玩家球隊總覽會顯示升降建議，但不會自動修改玩家球隊名單；AI 球隊會依保守門檻自動一換一升降，並將結果寫入 `rosterTransactionLog`。

升降建議會先檢查二軍最低表現門檻。年輕與高潛力只會在球員已達到二軍表現門檻後作為加分，不會單獨觸發升上一軍推薦。守位相容會依目前 lineup slot 與球員真實守備位置判斷；若下放候選目前擔任 DH slot，任何野手都可作為替換候選。

升降建議卡片可直接按「確認交換」執行該組一換一升降，仍會走既有冷卻與名單合法性驗證。玩家也可以按「關閉」隱藏不想看的建議；關閉狀態只存在目前 UI，不會寫入 League 或 localStorage。

投手系統支援先發輪值與比賽中換投。每隊保存 `startingRotation` 與 `rotationIndex`，每場比賽第一任投手必須是輪值中的一軍 SP；比賽完成後 rotationIndex 會在 pendingLeague 中前進，仍要等播放完成後才保存。SP 投球數過高或被打爆時會換 RP，第 9 局或延長賽的簡化救援情境會優先換 CP。一場比賽可有多名投手登板，並支援簡化 W / L / HLD / SV 判定。玩家可在球隊總覽調整投手角色 SP / RP / CP，但調整後必須符合一軍至少 4 名 SP、至少 1 名 CP 與輪值合法性。

比賽引擎使用 `team.lineup` 的陣列順序作為 1～9 棒。玩家在 lineup editor 儲存後，下一場比賽的 `GameResult.lineups` 會反映新的棒次與 DH 球員；投手與二軍球員不可進入打線，且不會因 DH slot 產生 `position === "DH"` 的球員。

## 目前限制

- 第一版只有單機網頁版，沒有後端、帳號或登入。
- 沒有多人連線、薪資、交易、選秀與傷病；跨季目前支援賽季結算、獎項與開始下一季，但不做年齡增加、退休、選秀、新人、薪資、合約或交易。
- 一二軍目前為第四階段：已支援 3 場升降冷卻、二軍簡化成績、二軍成長、玩家升降建議與 AI 自動升降；尚未實作完整二軍比賽、完整二軍賽程、傷病或薪資。
- 本次資料模型已將 DH 改為 lineup slot；建議使用「重新開始新聯盟」產生符合新模型的新名單。
- 投手調度目前有簡化換投、比賽內疲勞與賽季疲勞影響，但尚未實作完整休息天數、玩家手動指定本場換投或完整官方中繼 / 救援規則。
- 失誤目前固定為 0。
- 守備率欄位目前保留，但尚未有守備事件與守備機會資料，所以顯示 `—`。
- 盜壘與盜壘失敗欄位已保留，但目前不產生盜壘事件，數值暫為 0。
- 投手勝敗、中繼點與救援點目前使用簡化遊戲規則。
- 若舊存檔投手角色資料異常，建議使用「重新開始新聯盟」產生符合 SP / RP / CP 與先發輪值的新名單。
- 賽程為固定六隊架空例行賽，不是真實職棒賽程。
- 開始下一季會保留球隊、球員、能力值、一二軍狀態、投手角色、先發輪值、生涯數據與賽季摘要；不會讓球員年齡增加。

## 未來可擴充方向

- 更完整的休賽期、歷年冠軍年鑑與獎項頁。
- 球員成長、老化、訓練與潛力開發。
- 更細緻的投手輪值、牛棚調度與疲勞/休息限制。
- 薪資、合約、交易與選秀。
- 球隊戰術設定與打線調整。
- 更細緻的守備、失誤、跑壘與球場因素。

## 專案規則

所有聯盟、球隊、球員、Logo 與資料都必須是架空虛構內容。不得使用 MLB、CPBL、NPB 或任何真實球隊、真實球員、真實 Logo、真實聯盟名稱作為遊戲內容。
