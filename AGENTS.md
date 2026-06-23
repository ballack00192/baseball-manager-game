# AI Agent 開發規範

## 核心規則

- 本專案是純文字棒球隊養成／經營模擬遊戲。
- 遊戲內容必須全部架空，不得加入真實球員、真實球隊、真實 Logo、真實聯盟或真實職棒授權資料。
- 不得使用 MLB、CPBL、NPB 或任何真實職棒內容作為遊戲世界資料。
- 文件中可以提及上述名稱作為禁止項目，但不得把它們放入遊戲資料、預設存檔、UI 世界觀或球員資料。

## 模組化要求

- 新增功能時要優先延續現有資料夾結構。
- 型別集中在 `src/types/`。
- 架空資料池集中在 `src/data/`。
- 遊戲邏輯集中在 `src/game/`。
- 保存與讀取集中在 `src/storage/`。
- UI 元件集中在 `src/components/`。
- 避免把比賽邏輯寫死在 React component 裡。
- 比賽頁 UI 顯示元件應保持元件化，例如壘包圖與 B/S/O 指示燈應拆成獨立 component。
- 比賽狀態顯示應直接使用目前已揭露 state，不得為 UI 重新推導不必要的播放邏輯。
- 投打對戰卡片只能使用目前已揭露事件或賽前 lineup identity，不得用未播放事件推導未來打者。
- 比賽戰術設定應使用草稿狀態，按「儲存設定」才更新正式設定；設定只影響之後新產生的 `GameResult`，不得影響已產生、播放中或重新播放中的比賽。
- 球員卡 / 球員詳細頁是只讀 UI，不得修改 league state、重算獎項、觸發成長或模擬比賽。
- 球員列表應優先顯示賽季成績；能力值應透過 tooltip 或球員詳情呈現，不應預設直接塞滿總覽表。
- 不得用能力值假裝成成績，例如不得用 `defense` 代替守備率。
- 球員列表的一軍野手、一軍投手、二軍野手、二軍投手應維持各自獨立 scroll container，並使用 sticky header 方便對照欄位。
- 修改球員列表 UI 時，不得破壞 roster 操作、投手疲勞欄位、投手角色調整或 tooltip。
- 球隊總覽頁主要卡片應支援一致的展開 / 縮起 UI；縮起內容時不得 unmount 會造成草稿狀態遺失的編輯元件。
- 先發陣容編輯應使用草稿狀態，只有玩家按「儲存陣容」且驗證通過後才可更新正式 `team.lineup`。
- 拖曳式 lineup UI 不得繞過 roster / lineup validation，也不得在有 pendingLeague 的播放未提交狀態下修改正式 lineup。
- 先發陣容的一軍野手池與打線草稿應維持各自獨立垂直卷軸，讓底部球員仍可拖曳到任一棒次，且不得因此改動 lineup validation、DH、相容守位或 pendingLeague 流程。
- 紀錄館 / 生涯歷年紀錄頁只能讀取 `League` 既有歷史與生涯資料，不得在查詢或切換篩選時修改 league state。
- 紀錄館 helper 應處理缺少 season summary、award history 或 career stats 的舊資料，空資料要顯示空狀態而不是 crash。
- 賽季 UI 應以正式 `schedule` 與 `currentGameDay` 顯示下一場、今日其他比賽、上下半季與例行賽結束資訊，不得再以 `nextOpponentIndex` 作為主要賽程來源。

## 開發環境要求

- 主要開發環境為 WSL Ubuntu。
- 預設在 WSL 專案根目錄工作，例如 `~/projects/baseball-manager-game`。
- 專案建議放在 WSL Linux 檔案系統，不建議放在 `/mnt/c/Users/...`、Windows Documents 或其他 Windows 檔案系統路徑下開發。
- 不要假設 Windows 路徑是主要開發目錄。
- 開發工具包含 WSL Ubuntu、Git、Node.js / npm、React + TypeScript + Vite、Codex CLI、Claude Code CLI、VS Code Remote WSL。
- 新 WSL 環境若沒有 `node` / `npm`，建議使用 `nvm` 安裝 Node.js LTS 與 npm，不建議在專案中直接使用 `sudo apt install npm`，因為 Ubuntu apt 版本可能偏舊。
- 安裝專案依賴使用 `npm install`，會依照 `package.json` / `package-lock.json` 安裝；若只看到 low severity vulnerability，不要在非套件升級任務中直接執行 `npm audit fix`。
- 避免在 `/mnt/c` 底下執行 `npm install`、`npm run build`、`codex` 或 `claude`。
- 若使用 Claude Code CLI，根目錄 `CLAUDE.md` 是 Claude Code 專案指令檔，內容必須與本檔與 `AI_RULES.md` 保持一致。
- GitHub Pages 部署使用 GitHub Actions；`vite.config.ts` 的 production base path 必須維持 `/baseball-manager-game/`，部署網址規則為 `https://<github-username>.github.io/baseball-manager-game/`，本 repo 預期網址為 `https://ballack00192.github.io/baseball-manager-game/`。
- PR 檢查 workflow 位於 `.github/workflows/ci.yml`，pull request 到 `main` 與 push 到 `main` 都必須執行 `npm ci` 與 `npm run build`。
- CI workflow 的 job / required status check 名稱必須使用 `build`，方便在 `main` branch protection 中設為必要檢查。
- 建議 `main` 設定 branch protection，要求 `build` 通過後才允許 merge；開發流程應是 feature branch -> PR -> CI build -> review -> merge main -> 自動部署，不要直接 push 到 `main`。
- GitHub Pages 部署 workflow 位於 `.github/workflows/deploy-pages.yml`；PR merge 到 `main` 後才由 `main` push 觸發 build 並部署 `dist/`，GitHub repository settings 的 Pages source 需設為 GitHub Actions。
- 目前專案未使用前端 router；若未來加入前端路由，必須處理 GitHub Pages 重新整理深層路徑 404 問題，例如改用 hash routing 或加入適當 fallback。

## Game Engine 要求

- `src/game/gameEngine.ts` 應維持可測試、可重現、可調整。
- 新增隨機邏輯時盡量透過 seed-based RNG，避免無法重現的 `Math.random()`。
- 能力值應持續影響長期結果，避免只靠純隨機。
- 修改打席公式、跑壘規則或統計規則時，要確認 `npm run build` 成功。
- 修改功能後必須執行 `npm run build`。

## Game Playback 要求

- 播放模式只控制如何呈現已模擬完成的比賽事件，不得在播放中重新模擬比賽。
- 同一場比賽的逐半局、逐球、重新播放、暫停、繼續、速度切換與模式切換都必須使用同一份 `GameResult`。
- `GameResult` 可以預先存在，但 UI 不得提前揭露未播放事件、最終比分、勝敗、完整 Box Score 或完整球員統計。
- 比賽播放完成後，「返回球隊總覽」按鈕位於「比賽播放控制」卡片中，與「重新播放本場比賽」並列；比賽未完成前不得提供會破壞 pendingLeague 的返回提交操作。
- 播放中只能顯示 `eventCursor` 已揭露的資訊。
- Live Box Score、Live 打者統計與 Live 投手統計必須從 `visibleEvents` 推導。
- 播放中禁止直接使用 `finalScore`、`result.lines`、`boxScore`、`playerStats`、`battingStats` 或 `pitchingStats` 顯示 Live 資訊。
- Live Box Score 的即時計分不得因 `scoreAfter` 倒退或同一得分 play 的 `runScored` events 順序而重複加分；Live 來源是 `visibleEvents`，Final Box Score 才可使用 final lines / completed result。
- Live Box Score 應固定顯示 1～9 局欄位；延長賽欄位只能在 `visibleEvents` 實際進入該局後顯示，不得用最終 `inningsPlayed` 提前顯示。
- Live 打者統計必須以先發打線建立 0 rows，再由 `visibleEvents` 累積；替補打者只在事件出現後追加。
- Live 投手統計至少要先列出先發投手 0 rows，後續投手依事件出現順序追加。
- 播放中禁止使用 final `battingStats` / `pitchingStats` 的數字初始化 Live 統計。
- 賽前尚未播放時切換播放模式應立即生效；播放中才等待下一個安全切換點。
- 修改 game engine、playback controller、stat calculator 時，必須確認戰報、比分、Box Score、打者統計與投手統計一致。
- 修改 live stats 後，必須確認播放完成時 Live 統計與 final 統計一致。
- 切換播放模式不得造成事件重複、得分重複、球數錯亂、壘包狀態錯亂或統計錯亂。
- 戰績與 localStorage 保存的聯盟狀態只能在播放完成後提交一次，避免播放中污染戰績。
- 戰報文字區應位於目前比賽狀態與 Box Score 中間，且最新事件顯示在最上方。
- 壘包狀態與 B/S/O 指示燈只能根據目前已揭露狀態 render，不得因此改動核心 game logic。
- 目前投手與目前打者顯示不得破壞 no-spoiler，只能使用 `visibleEvents` 已揭露資訊或賽前 lineup identity。

## 資料保存要求

- `gameRecords` 與 `playerSeasonStats` 的更新必須只在比賽播放完成後提交一次。
- `playerSeasonStats` 只代表一軍成績；`minorLeagueSeasonStats` 只代表二軍簡化成績，兩者不得混用。
- 逐場與賽季球員統計必須從 `GameResult` 與 events 推導，避免 UI 播放過程污染已保存統計。
- 六隊賽季每個比賽日有 3 場比賽，三場都必須建立 `PlayedGameRecord` 並累積到 `playerSeasonStats`，不得只保存玩家隊或玩家場次。
- 當日三場比賽的結果、球員統計、投手疲勞、二軍成績、二軍成長與 AI 升降都必須先進 `pendingLeague`，玩家比賽播放完成後才可保存。
- 季後賽玩家比賽也必須先進 `pendingLeague`，播放完成後才可保存結果、系列賽勝場、球員統計、投手疲勞、輪值推進與 postseason state。
- 季後賽純 AI 對戰可以由 UI 明確按鈕直接模擬並保存，但不得繞過 `gameRecords`、`playerSeasonStats`、投手疲勞與輪值更新。
- `PlayedGameRecord` 若為季後賽，應保留 `gameType: "postseason"` 與 round / series / game id，方便未來拆分例行賽與季後賽統計。
- 生涯統計必須依 `gameType` 分開累積：例行賽進 career regular，季後賽進 career postseason。
- 開始下一季會清空當季 `gameRecords`、`playerSeasonStats`、`minorLeagueSeasonStats`、投手疲勞與賽程，但不得清空 career stats、season summaries 或 award history。
- 總冠軍產生後才可產生獎項與套用獎項能力成長；玩家總冠軍賽播放完成前不得提前頒獎。
- `seasonAwardsAppliedYear` / `seasonSummaries` 類防重複機制必須避免重新整理後重複頒獎或重複加能力。
- 獎項能力成長可以突破 100；普通訓練與二軍成長仍維持 100 上限，不得為獎項修改普通成長 cap。
- 二軍簡化成績必須在 pendingLeague / playback complete 流程中保存，不得繞過播放完成提交。
- 二軍簡化成績必須使用穩定 seed，不得使用不可重現的 `Math.random()`。
- 二軍成長只能作用於 `rosterStatus === "minor"` 的球員，且不得繞過 pendingLeague / playback complete 保存流程。
- `developmentLog` 與 `rosterTransactionLog` 必須限制保留筆數，避免 localStorage 無限膨脹。
- 新增統計欄位時必須同步考慮舊 localStorage 存檔 migration。
- 新增或修改 `team.strategy` 時必須提供舊存檔 migration fallback，預設值為標準 / 均衡。
- 盜壘與盜壘失敗欄位目前可保留為 0，除非另行實作盜壘事件。

## Roster 規則

- 球員必須有 `rosterStatus: "major" | "minor"`。
- 球員可有 `rosterLockedUntilGame`，升降冷卻剩餘場數以 `league.gamesPlayed` 計算。
- `Player.position` 不得包含 DH；DH 只能存在於 `LineupSlot`。
- `PitcherPosition` 包含 SP / RP / CP，第一任投手必須來自 `startingRotation` 中的一軍 SP。
- 所有一軍 SP 必須全部出現在 `startingRotation`，且 `startingRotation` 不得固定最多 5 人、不得包含 RP / CP / 二軍投手或重複 playerId。
- `rotationIndex` 代表下一場先發；重建 `startingRotation` 時，若原下一場先發仍合法，必須保留同一位投手作為下一場先發。
- 如果原下一場先發被移出 rotation，`rotationIndex` 應接到原輪值順序的下一位合法 SP，不得重設為第一位。
- `Team.lineup` 使用 `LineupEntry[]`，不是單純 player id 字串陣列。
- `Team.lineup` 陣列順序就是 1～9 棒，game engine 必須依此順序建立 `GameResult.lineups`。
- 非 DH lineup slot 使用相容守位規則，不要求精準同守位；DH slot 可由任何一軍野手擔任。
- 手動 lineup 儲存必須拒絕重複球員、投手、二軍球員、缺少 slot、重複 slot、未填滿 9 人或不合守位的草稿。
- 比賽邏輯不得使用二軍球員，`GameResult.lineups` 不得包含二軍球員。
- 一軍 / 二軍交換後必須維持一軍 28 人、二軍 12 人。
- 一二軍交換成功後才設定冷卻，升上一軍與下放二軍兩名球員都要鎖到 `currentGamesPlayed + 3`。
- 冷卻中的球員不得參與一二軍交換。
- 冷卻不需要在比賽後主動清理，UI/helper 以剩餘場數自然判定。
- 交換後必須重建合法 `lineup` 與 `pitchers`，且 lineup 只能包含一軍野手、pitchers 只能包含一軍投手。
- 投手角色調整必須重建 `startingRotation`，並驗證一軍 SP 至少 4 人、CP 至少 1 人。
- 一二軍交換若影響投手，必須重建 `pitchers` 與 `startingRotation`。
- 玩家球隊升降建議不得自動修改 `rosterStatus`，只能引導既有一換一交換流程。
- 玩家升降建議的「確認交換」必須使用既有 `swapRosterStatus`，不得繞過冷卻與 roster 合法性驗證。
- 關閉升降建議只可存在 UI state，不得寫入 `League` 或污染 localStorage。
- 升降建議不得推薦二軍表現低於最低門檻的球員；年輕高潛力只能作為加分，不能單獨成為升級推薦理由。
- AI 自動升降不得動玩家球隊，且必須使用既有 roster 驗證與冷卻規則；若升降後無法重建合法 lineup，應回傳錯誤並跳過該推薦，不得中斷比賽日。
- Game engine 必須支援多投手登板，`pitchingChange` event 必須遵守 no-spoiler 與 visibleEvents 揭露流程。
- Live stats 不可提前顯示未登板投手；投手逐場與賽季統計必須支援多投手。
- HLD / SV 目前為簡化遊戲規則，不追求完整官方規則。
- 投手 W / L 不得以「勝隊投球局數最多」或「敗隊失分最多」作為主要判定；必須依最後領先事件、勝隊 pitcher of record 與超前分 responsiblePitcher 判定。
- 繼承跑者得分時，失分與敗投責任必須保留在跑者上壘時的 responsiblePitcher，不得改算給現任投手。
- SV / HLD 不得與 W 衝突，Live 階段不得提前劇透最終 DEC。
- `pitcherFatigue` 是 `League` 層級賽季狀態，不得塞進 `Player` 原始能力。
- Game engine 只能讀取 pitcher fatigue 作為比賽計算 penalty，不得直接修改 fatigue，也不得改動球員原始 stuff/control/movement/stamina。
- Pitcher fatigue 更新必須走 pendingLeague / playback complete 提交流程，不得破壞 no-spoiler 或 localStorage 保存時機。
- 本階段只做疲勞與可用性 penalty，不做傷病、完整休息天數限制、牛棚排序 UI 或玩家手動換投。

## Season / Schedule 規則

- 聯盟固定 6 支架空球隊；不得改用真實職棒資料、球隊、球員或 Logo。
- 例行賽固定 60 個 game days，每隊 60 場，全聯盟 180 場，每個 game day 3 場。
- 每隊對其他 5 隊各打 12 場；上半季為前 30 個 game days，下半季為後 30 個 game days。
- 正式賽程必須由 `schedule` / `ScheduledGame` 決定，`nextOpponentIndex` 不得作為主要邏輯來源。
- 第 60 個 game day 完成後，`seasonPhase` 應進入 `regularComplete`，只顯示季後賽資格預覽，不得自動開始季後賽或下一季。
- 上下半季冠軍、全年排名與 postseasonPreview 必須能由 schedule/gameRecords 或同步保存資料取得。
- 季後賽建立後 `seasonPhase` 可進入 `playoff`，挑戰賽與總冠軍賽不得寫入例行賽 `schedule`。
- 季後賽規則可參考 CPBL 上下半季概念，但所有隊伍與球員仍必須是架空資料；不得使用真實職棒隊名、球員或 Logo。
- 上下半季冠軍不同時，全年勝率較高的季冠軍直接進總冠軍賽，較低者與非季冠軍全年最佳隊進挑戰賽；挑戰賽季冠軍初始 1 勝。
- 同隊包辦上下半季時，該隊直接進總冠軍賽，全年第 2、3 名進挑戰賽。
- 季後賽比賽不得和局；若 game engine 產生和局，季後賽流程必須重新產生該場直到有勝敗。
- 玩家隊仍在季後賽路徑中時，不得用「模擬剩餘季後賽」跳過玩家未來比賽。
- 跨季第一版不做年齡增加、退休、選秀、新人、薪資、合約或交易；下一季必須保留現有球隊、球員、能力、守位、一二軍狀態、投手角色與玩家球隊。
- 本階段不用做舊存檔 roster migration，除非之後另行要求。

## 文件同步

- 修改功能、限制、啟動方式或開發流程時，要同步更新 `README.md` 與 `AI_RULES.md`。
- 修改專案規則或 AI 協作規範時，要同步更新 `AGENTS.md` 與 `AI_RULES.md`。
- 若修改 Claude Code 行為規則或 Claude Code 需要遵守的專案開發規則，也要同步更新 `CLAUDE.md`。
- 修改 GitHub Pages 部署方式、PR CI workflow、Vite base path、build 指令、branch protection 建議或部署網址規則時，要同步更新 `README.md`、`AGENTS.md` 與 `AI_RULES.md`；若影響 Claude Code 專案規則，也要同步更新 `CLAUDE.md`。
- 比賽前戰術設定、球員卡與播放完成返回按鈕相關 UI 優化不得破壞 `pendingLeague`、no-spoiler、`visibleEvents`、`eventCursor` 或保存流程。
- 若新增真實資料來源、外部 API 或授權內容，必須先停止並重新確認需求；目前 MVP 不允許此類內容。
