# AI_RULES

## 開發環境規則

1. 主要開發環境為 WSL Ubuntu。
2. 主要開發路徑為 WSL Linux filesystem，例如 `~/projects/baseball-manager-game`。
3. 不建議將專案放在 `/mnt/c/Users/...`、Windows Documents 或其他 Windows 檔案系統路徑下開發。
4. 避免在 `/mnt/c` 底下執行 `npm install`、`npm run build`、`codex`、`claude`。
5. 開發工具包含 WSL Ubuntu、Git、Node.js / npm、React + TypeScript + Vite、Codex CLI、Claude Code CLI、VS Code Remote WSL。
6. 新 WSL 環境若沒有 `node` / `npm`，建議使用 `nvm` 安裝 Node.js LTS 與 npm，不建議直接使用 `sudo apt install npm`，避免 Ubuntu apt 版本偏舊。
7. `npm install` 會依照 `package.json` / `package-lock.json` 安裝專案依賴；若只顯示 low severity vulnerability，除非本次任務明確處理相依套件安全更新，否則不要直接執行 `npm audit fix`。
8. 修改功能、限制、啟動方式或開發流程時，必須同步更新 `README.md`、`AGENTS.md` 與 `AI_RULES.md`。
9. 若修改 Claude Code 行為規則或 Claude Code 需要遵守的專案開發規則，也必須同步更新根目錄 `CLAUDE.md`。
10. GitHub Pages 部署時，`vite.config.ts` 的 production base path 必須是 `/baseball-manager-game/`，部署網址規則為 `https://<github-username>.github.io/baseball-manager-game/`，本 repo 預期網址為 `https://ballack00192.github.io/baseball-manager-game/`。
11. PR 檢查使用 `.github/workflows/ci.yml`，pull request 到 `main` 與 push 到 `main` 都必須執行 `npm ci` 與 `npm run build`。
12. CI workflow 的 job / required status check 名稱必須使用 `build`，方便 `main` branch protection 設為必要檢查。
13. 建議 `main` 設定 branch protection，要求 `build` 通過後才允許 merge；開發流程應是 feature branch -> PR -> CI build -> review -> merge main -> 自動部署，不要直接 push 到 `main`。
14. GitHub Pages 部署使用 `.github/workflows/deploy-pages.yml`；PR merge 到 `main` 後才由 `main` push 觸發部署 workflow build 並部署 `dist/`，GitHub repository settings 的 Pages source 需設為 GitHub Actions。
15. 目前專案未使用前端 router；若未來加入前端路由，必須使用 hash routing 或加入 GitHub Pages fallback，避免重新整理深層路徑 404。

## 專案資料規則

1. 所有遊戲資料必須架空。
2. 禁止使用真實職棒授權內容。
3. 禁止使用真實球員、真實球隊、真實 Logo、真實聯盟名稱作為遊戲內容。
4. 禁止以 MLB、CPBL、NPB 或其他真實聯盟資料建立預設資料、球員名單、賽程、戰績或 UI 世界觀。
5. 假球員姓名可以有台灣、日本、美式混合風格，但不得直接引用真實球員姓名。
6. 所有遊戲資料仍必須架空，不得使用真實球員、球隊、Logo 或聯盟資料。
7. 聯盟固定為 6 支架空球隊，不得加入真實職棒資料或真實球隊資訊。

## 程式架構規則

1. 資料型別放在 `src/types/`。
2. 名稱池與架空資料放在 `src/data/`。
3. 球員、球隊、賽季與比賽邏輯放在 `src/game/`。
4. localStorage 與保存邏輯放在 `src/storage/`。
5. React UI 放在 `src/components/`。
6. 新增功能時保持模組化，避免讓單一檔案承擔過多責任。

## Game Engine 規則

1. Game engine 要維持可測試、可重現、可調整。
2. 比賽模擬應接受 seed 或可控 RNG，避免結果完全不可重現。
3. 能力值必須明顯影響長期表現。
4. 打席公式可以簡化，但必須合理反映打者 contact、power、eye、speed、defense 與投手 stuff、control、stamina、movement 的用途。
5. 統計更新要與打席結果一致，Box Score、打者統計與投手統計需要互相對得上。

## Game Playback 規則

1. 播放模式只控制呈現，不得在播放過程中重新模擬比賽。
2. `GameResult` 應支援逐半局與逐球播放所需的 halfInnings、events、finalScore、boxScore、playerStats。
3. 逐半局播放一次推進一個半局，逐球播放一次推進一個 PitchEvent 與該球直接造成的結果事件。
4. 賽前尚未播放時切換播放模式應立即生效；播放中切換播放模式才等待下一個安全切換點，不得造成事件重複、得分重複、統計錯亂、比分錯亂、球數錯亂或壘包狀態錯亂。
5. Game Playback 必須採 no-spoiler 呈現：播放完成前不得顯示 finalScore、winner、完整 boxScore、完整 playerStats 或未播放事件。
6. 播放中只能顯示 `eventCursor` 已揭露的資訊；若新增 Live Box Score 或 Live Player Stats，必須由 `visibleEvents` 計算，不得直接使用最終 finalScore、result.lines、boxScore、playerStats、battingStats 或 pitchingStats。
7. Live Box Score 的即時計分不得因 `scoreAfter` 倒退或同一得分 play 的 `runScored` events 順序而重複加分；Live 來源是 `visibleEvents`，Final Box Score 才可使用 final lines / completed result。
8. Live Box Score 應固定顯示 1～9 局欄位；延長賽欄位只能在 `visibleEvents` 實際進入該局後顯示，不得用最終 `inningsPlayed` 提前顯示。
9. 可以顯示先發打者與先發投手 identity，並以 0 rows 作為 Live Stats 初始列；不得使用 final stats number。
10. Live 打者統計數字與 Live 投手統計數字必須由 `visibleEvents` 推導。
11. 速度切換只影響下一個播放事件的 interval，不得改變比賽結果。
12. 重新播放本場比賽只能重設播放進度，不得重新產生不同結果。
13. localStorage 保存的聯盟狀態仍只應在比賽播放完成後寫入一次，避免播放中污染戰績。
14. 修改 game engine、playback controller 或 stat calculator 後，必須執行 `npm run build` 並確認成功。
15. 修改 Live Box Score 或 Live Player Stats 後，必須確認播放完成時 Live 統計與 final 統計一致。
16. 禁止在播放完成前污染已保存賽季統計或逐場紀錄。
17. 逐場與賽季統計必須從 `GameResult` 與 events 推導。
18. 六隊賽季每個 game day 有 3 場比賽，三場都必須在玩家比賽播放完成後才一起保存到 League / localStorage。
19. 180 場例行賽的球員成績都必須完整保存，不得只累積玩家隊或玩家場次。
20. 盜壘與盜壘失敗欄位目前可保留為 0，除非另行實作盜壘事件。
21. 季後賽玩家比賽同樣必須遵守 no-spoiler 與 pendingLeague；播放完成前不得保存系列賽狀態、球員統計、投手疲勞或輪值推進。
22. 季後賽 Live 階段不得提前顯示最終 W / L / SV / HLD 或未登板投手。
23. 生涯統計必須依 `gameType` 分成例行賽與季後賽，不得在開始下一季時清空。
24. 總冠軍產生後才可建立 SeasonSummary、頒發獎項與套用獎項能力成長；不得在玩家總冠軍賽播放完成前提前執行。
25. 獎項能力成長可以突破 100，但普通訓練與二軍成長仍必須維持 100 上限。
26. 比賽前戰術設定只可在新產生 `GameResult` 時讀取；不得影響已產生、播放中或重新播放中的比賽。
27. 戰術設定不得破壞 seed-based RNG、`pendingLeague`、no-spoiler、`visibleEvents`、`eventCursor` 或比賽保存流程。

## UI 規則

1. UI 可以簡單，但資料結構與遊戲邏輯要清楚。
2. 第一版以純文字、表格、戰報與管理資訊為主。
3. 不加入真實球隊配色、真實 Logo 或真實職棒視覺元素。
4. 若新增圖片或圖示，必須確認是原創、開源可用或架空內容。
5. 比賽播放頁的戰報文字區應位於目前比賽狀態與 Box Score 中間，並以最新事件顯示在最上方。
6. 比賽頁壘包顯示與 B/S/O 顯示只能根據目前已揭露狀態 render。
7. 目前投手 / 打者顯示不得破壞 no-spoiler，只能使用 `visibleEvents` 已揭露資訊或賽前 lineup identity。
8. 不得為了 UI 顯示另行改動核心 game logic、播放邏輯或保存邏輯。
9. UI 顯示成績時必須區分能力值與實績；能力值可放 tooltip 或詳情，不得冒充賽季成績。
10. 沒有真實守備資料時守備率應顯示 `—`，不得用假數據或 `defense` 能力值代替。
11. 不得為了球隊總覽 UI 修改 game engine、球員資料、投手疲勞、升降、比賽或保存流程。
12. 球員列表的一軍野手、一軍投手、二軍野手、二軍投手應保有各自獨立 scroll container。
13. 比賽只允許使用一軍球員，不得讓二軍球員進入 `GameResult` 或 lineups。
14. 一二軍交換必須檢查冷卻，不得讓冷卻中球員被升降。
15. 一二軍交換不得破壞一軍人數、二軍人數或打線合法性。
16. 不得為了升降冷卻修改 no-spoiler 或比賽結果保存流程。
17. 一軍與二軍成績必須分開保存，`playerSeasonStats` 不得混入二軍成績，`minorLeagueSeasonStats` 不得冒充一軍成績。
18. 二軍成績是簡化模擬，不得顯示成完整二軍比賽結果、二軍戰報或二軍 Box Score。
19. 不得為了二軍成績修改 no-spoiler、一軍 `GameResult` 或一軍 play-by-play。
20. 第四階段包含二軍成長、玩家升降建議與 AI 自動升降；二軍成長不得套用到一軍球員。
21. 玩家球隊不可自動升降，升降建議只能引導既有手動交換流程。
22. AI 球隊可自動升降，但不得動玩家球隊，且不得影響已經產生的當場 `GameResult`。
23. 不得讓成長或 AI 升降破壞 no-spoiler / pendingLeague 保存流程。
24. DH 不是球員守備位置，不得產生 `position === "DH"` 的 Player；DH 只能作為 lineup slot。
25. 升降建議必須先通過二軍表現門檻，守位相容必須依 lineup slot 與 `player.position` 判斷。
26. 不得讓 DH 概念破壞守位判斷，也不得為了本次修正改 no-spoiler 或 GameResult 揭露流程。
27. 玩家手動 lineup 編輯必須先在草稿中驗證；驗證失敗不可儲存，不可呼叫 roster change。
28. 非 DH lineup slot 使用相容守位規則，不要求精準同守位；DH 可由任一一軍野手擔任。
29. 投手、二軍球員、重複球員、缺少 slot、重複 slot 或未填滿 9 人的 lineup 不得儲存。
30. 比賽引擎必須使用 `team.lineup` 陣列順序作為 1～9 棒，不得為比賽重新打亂玩家手動棒次。
31. 有 pendingLeague 或玩家比賽播放尚未提交時，不得修改正式 lineup。
32. 球隊總覽卡片展開 / 縮起只屬於 UI 狀態，不得改變球員資料、升降、比賽、no-spoiler 或 pendingLeague 流程。
33. 縮起卡片不得清除卡片內部草稿狀態；先發陣容的一軍野手池與打線草稿應保有各自獨立垂直卷軸以支援拖曳操作，且不得因此改動 lineup validation、DH、相容守位、pendingLeague、`GameResult` 或比賽模擬流程。
34. 紀錄館 / 生涯歷年紀錄頁只能讀取歷史資料與 career stats，不得修改 league state，也不得觸發獎項重算或能力成長。
35. 紀錄館 UI 查詢不得改 no-spoiler、pendingLeague、`GameResult` 或比賽模擬邏輯。
36. 升降建議卡片的確認交換是玩家明確操作，不是自動升降；關閉建議只影響 UI，不得改 `rosterStatus`。
37. 不得為了升降建議 UI 修正改 no-spoiler、`GameResult` 或 pendingLeague 流程。
38. AI 自動升降若導致無法重建合法 lineup，應跳過該推薦，不得中斷 `playNextGame()`。
39. 投手角色語意為 SP 先發、RP 中繼、CP 終結者；不得從 RP / CP 任意選第一任投手。
40. `startingRotation` 是選先發投手的唯一來源，且只能包含一軍 SP。
41. 不得限制 `startingRotation` 為固定 5 人；所有一軍 SP 都必須在 `startingRotation`，且不得包含 RP / CP / 二軍投手。
42. 不得讓 `rotationIndex` 指向非一軍 SP；角色轉換與一二軍交換後必須合理修正下一場先發。
43. 修正先發輪值 UI 或 helper 時，不得改 gameEngine、pitchingDecisions、no-spoiler 或 pendingLeague 保存流程。
40. 不得回到單一投手完投假設；GameResult、逐場與賽季統計必須支援多投手。
41. CP 只能在簡化救援情境優先登板，不得在平手、落後或大幅領先時為了救援點亂上。
42. `pitchingChange` event 不得破壞 visibleEvents 揭露流程，未播放到事件前不得顯示新投手已登板。
43. 本階段投手疲勞是賽季狀態，不是球員原始能力；疲勞只能作為比賽計算 penalty，不得直接改 Player 的 stuff/control/movement/stamina。
44. 再見勝時，勝投通常給主隊最後半局前實際投球的 pitcher of record；敗投應給超前分的 responsiblePitcher。
45. 繼承跑者的 responsiblePitcher 不得在換投或跑者推進時遺失，否則會造成敗投與失分歸屬錯誤。
46. 修正投手 DEC 不得改 no-spoiler、`eventCursor`、`visibleEvents` 或 pendingLeague 保存流程。
47. 重新播放同一場不得重複累積 pitcher fatigue；fatigue 只能隨 pendingLeague 在播放完成後保存。
48. 不得為疲勞功能改勝敗投 / HLD / SV 主判定或 responsiblePitcher 邏輯。
49. 本階段不做傷病、完整休息天數限制、跳過疲勞先發、牛棚排序 UI 或玩家手動換投。
50. 球隊總覽的「比賽戰術設定」使用草稿狀態，按「儲存設定」才更新正式 `team.strategy`；有 pendingLeague 或玩家比賽尚未完成時不得修改正式戰術。
51. 球員卡是只讀 UI，只能讀取既有 League、球員、賽季、生涯、獎項、冷卻與成長紀錄；不得修改 league state、重算獎項、觸發成長或模擬比賽。
52. 比賽播放完成後，「返回球隊總覽」按鈕應位於播放控制卡片中；比賽未完成前不得提供會造成 pendingLeague 提前提交或丟失的返回操作。

## Season / Schedule 規則

1. 例行賽固定 60 個 game days，每隊 60 場，全聯盟 180 場，每個 game day 3 場。
2. 上半季為前 30 個 game days，下半季為後 30 個 game days。
3. 每隊對其他 5 隊各打 12 場，正式下一場比賽必須由 `schedule` 與 `currentGameDay` 決定。
4. `nextOpponentIndex` 不得作為正式賽程主要來源。
5. 玩家比賽未播放完成前，不得保存當日玩家比賽或 AI 比賽的結果、球員統計、疲勞、二軍成績、二軍成長或 AI 升降。
6. 第 60 個 game day 完成後，`seasonPhase` 應為 `regularComplete`，只顯示季後賽資格預覽；不得自動開始季後賽或下一季。
7. 季後賽建立後應使用獨立 postseason state，不得把挑戰賽或總冠軍賽硬塞入例行賽 schedule。
8. 季後賽比賽不可和局；若模擬出和局，季後賽流程必須重新產生該場直到有勝敗。
9. 季後賽可參考 CPBL 上下半季概念，但遊戲資料必須全架空；上下半季冠軍不同時，全年勝率較高的季冠軍直接進總冠軍賽，較低者與外卡打挑戰賽；同隊包辦上下半季時，全年第 2、3 名打挑戰賽。
10. 玩家隊仍有季後賽資格或未來總冠軍賽時，不得用 AI 模擬跳過玩家應播放的比賽。
11. 季後賽也不得使用真實職棒資料、真實球隊、真實球員或 Logo。
12. 開始下一季必須重建 60 game days / 180 場例行賽 schedule，並重設當季戰績與當季統計，但保留球員、能力、生涯統計、season summaries 與 award history。
13. 跨季第一版不做年齡增加、退休、選秀、新人、薪資、合約或交易。

## MVP 範圍

1. 第一版不做多人連線。
2. 第一版不做薪資。
3. 第一版不做交易。
4. 第一版不做選秀。
5. 第四階段已有一二軍名單、升降冷卻、二軍簡化成績、二軍成長、玩家升降建議與 AI 自動升降，但不做完整二軍比賽。
6. 第一版不做傷病。
7. 季後賽已支援挑戰賽與總冠軍賽，跨季已支援賽季結算、獎項與開始下一季，但不做完整歷史年鑑。
