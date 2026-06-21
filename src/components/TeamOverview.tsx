import { useEffect, useMemo, useState } from "react";
import type {
  AwardAttributeGain,
  League,
  PitcherPosition,
  PostseasonSeries,
  RosterRecommendation,
  Team,
  TeamStrategy,
} from "../types/baseball";
import { recordLabel } from "../game/statCalculator";
import {
  isRosterLocked,
  swapRosterStatus,
  updatePitcherRole,
  updateStartingRotationOrder,
} from "../game/rosterManagement";
import { buildRosterRecommendations } from "../game/rosterRecommendations";
import { getPitcherFatigueLabel } from "../game/pitcherFatigue";
import {
  REGULAR_SEASON_GAME_DAYS,
  buildPostseasonPreview,
  calculateStandings,
  currentHalfSeason,
  getPlayerScheduledGame,
  getScheduledGamesForDay,
  getTeamById,
  halfSeasonLabel,
  scheduleGameLabel,
} from "../game/schedule";
import { getNextPostseasonGame, isPlayerTeamInNextPostseasonGame } from "../game/postseason";
import { DEFAULT_TEAM_STRATEGY, normalizeTeamStrategy } from "../game/teamStrategy";
import { PlayerTable } from "./PlayerTable";
import { LeagueStandings } from "./LeagueStandings";
import { RecentLeagueActivity } from "./RecentLeagueActivity";
import { RosterRecommendationsPanel } from "./RosterRecommendationsPanel";
import { LineupEditor } from "./LineupEditor";
import { CollapsibleSection } from "./CollapsibleSection";
import { PlayerCard } from "./PlayerCard";

interface TeamOverviewProps {
  league: League;
  playerTeam: Team;
  nextOpponent: Team | null;
  lineupEditingDisabled?: boolean;
  onRosterChange: (team: Team) => void;
  onOpenRecords: () => void;
  onStartGame: () => void;
  onStartPostseason: () => void;
  onStartPostseasonGame: () => void;
  onStartNextSeason: () => void;
  onSimulateNextAiPostseasonGame: () => void;
  onSimulateRemainingPostseason: () => void;
  onRestartLeague: () => void;
}

export function TeamOverview({
  league,
  playerTeam,
  nextOpponent,
  lineupEditingDisabled = false,
  onRosterChange,
  onOpenRecords,
  onStartGame,
  onStartPostseason,
  onStartPostseasonGame,
  onStartNextSeason,
  onSimulateNextAiPostseasonGame,
  onSimulateRemainingPostseason,
  onRestartLeague,
}: TeamOverviewProps) {
  const [selectedMinorPlayerId, setSelectedMinorPlayerId] = useState<string | null>(null);
  const [selectedPlayerCardId, setSelectedPlayerCardId] = useState<string | null>(null);
  const [rosterMessage, setRosterMessage] = useState<string | null>(null);
  const [dismissedRecommendationIds, setDismissedRecommendationIds] = useState<string[]>([]);
  const todayGames = getScheduledGamesForDay(league);
  const playerScheduledGame = getPlayerScheduledGame(league);
  const otherGames = todayGames.filter((game) => game.id !== playerScheduledGame?.id);
  const currentHalf = currentHalfSeason(Math.min(league.currentGameDay, REGULAR_SEASON_GAME_DAYS));
  const postseasonPreview = league.postseasonPreview ?? buildPostseasonPreview(league);
  const recommendations = useMemo(
    () =>
      buildRosterRecommendations(league, playerTeam, { limit: 3 }).filter(
        (recommendation) => !dismissedRecommendationIds.includes(recommendation.id),
      ),
    [dismissedRecommendationIds, league, playerTeam],
  );
  const selectedPlayerCard = selectedPlayerCardId
    ? playerTeam.players.find((player) => player.id === selectedPlayerCardId) ?? null
    : null;

  useEffect(
    () => {
      setDismissedRecommendationIds([]);
    },
    [league.gamesPlayed, league.id],
  );

  const commitRosterChange = (updatedTeam: Team) => {
    onRosterChange(updatedTeam);
    setDismissedRecommendationIds([]);
  };

  const handleDismissRecommendation = (recommendationId: string) => {
    setDismissedRecommendationIds((currentIds) =>
      currentIds.includes(recommendationId) ? currentIds : [...currentIds, recommendationId],
    );
  };

  const isRecommendationStillValid = (recommendation: RosterRecommendation): boolean => {
    const promotedPlayer = playerTeam.players.find(
      (player) => player.id === recommendation.promotedPlayerId,
    );
    const demotedPlayer = playerTeam.players.find(
      (player) => player.id === recommendation.demotedPlayerId,
    );

    return Boolean(
      promotedPlayer &&
        demotedPlayer &&
        promotedPlayer.rosterStatus === "minor" &&
        demotedPlayer.rosterStatus === "major" &&
        !isRosterLocked(promotedPlayer, league.gamesPlayed) &&
        !isRosterLocked(demotedPlayer, league.gamesPlayed),
    );
  };

  const handleConfirmRecommendationSwap = (recommendation: RosterRecommendation) => {
    if (!isRecommendationStillValid(recommendation)) {
      setRosterMessage("此建議已失效，請重新檢查名單");
      return;
    }

    const result = swapRosterStatus(
      playerTeam,
      recommendation.demotedPlayerId,
      recommendation.promotedPlayerId,
      league.gamesPlayed,
    );

    if (!result.team) {
      setRosterMessage(result.error ?? "交換失敗");
      return;
    }

    commitRosterChange(result.team);
    setSelectedMinorPlayerId(null);
    setRosterMessage(
      `已完成建議交換：升上 ${recommendation.promotedPlayerName}，下放 ${recommendation.demotedPlayerName}`,
    );
  };

  const handlePromoteRequest = (playerId: string) => {
    const player = playerTeam.players.find((candidate) => candidate.id === playerId);

    if (!player || isRosterLocked(player, league.gamesPlayed)) {
      setSelectedMinorPlayerId(null);
      setRosterMessage("該球員仍在升降冷卻中");
      return;
    }

    setSelectedMinorPlayerId(playerId);
    setRosterMessage("請選擇一名同角色一軍球員下放");
  };

  const handleSwap = (majorPlayerId: string) => {
    if (!selectedMinorPlayerId) {
      return;
    }

    const selectedMinorPlayer = playerTeam.players.find((player) => player.id === selectedMinorPlayerId);

    if (!selectedMinorPlayer || isRosterLocked(selectedMinorPlayer, league.gamesPlayed)) {
      setSelectedMinorPlayerId(null);
      setRosterMessage("該二軍球員仍在升降冷卻中");
      return;
    }

    const result = swapRosterStatus(
      playerTeam,
      majorPlayerId,
      selectedMinorPlayerId,
      league.gamesPlayed,
    );

    if (!result.team) {
      setRosterMessage(result.error ?? "交換失敗");
      return;
    }

    commitRosterChange(result.team);
    setSelectedMinorPlayerId(null);
    setRosterMessage("名單交換完成");
  };

  const handleCancelSwap = () => {
    setSelectedMinorPlayerId(null);
    setRosterMessage(null);
  };

  const handlePitcherRoleChange = (playerId: string, position: PitcherPosition) => {
    const result = updatePitcherRole(playerTeam, playerId, position);

    if (!result.team) {
      setRosterMessage(result.error ?? "投手角色調整失敗");
      return;
    }

    commitRosterChange(result.team);
    setRosterMessage(result.message ?? "已更新投手角色");
  };

  const handleMoveRotationPitcher = (playerId: string, direction: "up" | "down") => {
    const currentIndex = playerTeam.startingRotation.indexOf(playerId);

    if (currentIndex < 0) {
      setRosterMessage("找不到該投手的輪值位置");
      return;
    }

    const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;

    if (targetIndex < 0 || targetIndex >= playerTeam.startingRotation.length) {
      return;
    }

    const nextRotation = [...playerTeam.startingRotation];
    [nextRotation[currentIndex], nextRotation[targetIndex]] = [
      nextRotation[targetIndex],
      nextRotation[currentIndex],
    ];
    const result = updateStartingRotationOrder(playerTeam, nextRotation);

    if (!result.team) {
      setRosterMessage(result.error ?? "先發輪值調整失敗");
      return;
    }

    commitRosterChange(result.team);
    setRosterMessage("已更新先發輪值順序");
  };

  const handleStrategySave = (strategy: TeamStrategy) => {
    commitRosterChange({
      ...playerTeam,
      strategy,
    });
    setRosterMessage("已儲存比賽戰術設定，下一場新產生的比賽會套用");
  };

  return (
    <main className="layout">
      <header className="topbar">
        <div>
          <p className="eyebrow">{league.name}</p>
          <h1>{playerTeam.name}</h1>
          <p className="subtle">純文字棒球隊養成／經營模擬 MVP</p>
        </div>
        <div className="topbar-actions">
          <button className="ghost-button" onClick={onOpenRecords} type="button">
            紀錄館
          </button>
          <button className="ghost-button" onClick={onRestartLeague} type="button">
            重新開始新聯盟
          </button>
        </div>
      </header>

      <section className="score-panel">
        <div>
          <span>目前戰績</span>
          <strong>{recordLabel(playerTeam.record)}</strong>
        </div>
        <div>
          <span>賽季 / 比賽日</span>
          <strong>第 {Math.min(league.currentGameDay, REGULAR_SEASON_GAME_DAYS)} / {REGULAR_SEASON_GAME_DAYS} 日</strong>
        </div>
        <div>
          <span>目前半季</span>
          <strong>{league.seasonPhase === "regularComplete" ? "例行賽結束" : halfSeasonLabel(currentHalf)}</strong>
        </div>
        <button
          className="primary-button"
          disabled={league.seasonPhase !== "regular"}
          onClick={onStartGame}
          type="button"
        >
          {league.seasonPhase === "regular" ? "開始下一場比賽" : "例行賽已結束"}
        </button>
      </section>

      <SeasonInfoPanel
        league={league}
        nextOpponent={nextOpponent}
        otherGames={otherGames}
        playerScheduledGame={playerScheduledGame}
        postseasonPreview={postseasonPreview}
      />
      <StrategySettingsPanel
        disabled={lineupEditingDisabled}
        onSave={handleStrategySave}
        strategy={playerTeam.strategy}
      />
      <PostseasonPanel
        league={league}
        onSimulateNextAiPostseasonGame={onSimulateNextAiPostseasonGame}
        onSimulateRemainingPostseason={onSimulateRemainingPostseason}
        onStartPostseason={onStartPostseason}
        onStartPostseasonGame={onStartPostseasonGame}
        onStartNextSeason={onStartNextSeason}
      />

      <div className="grid">
        <div>
          <LineupEditor
            disabled={lineupEditingDisabled}
            onSave={commitRosterChange}
            team={playerTeam}
          />
          <RosterRecommendationsPanel
            gamesPlayed={league.gamesPlayed}
            onConfirmSwap={handleConfirmRecommendationSwap}
            onDismiss={handleDismissRecommendation}
            recommendations={recommendations}
          />
          <StartingRotationPanel
            league={league}
            onMovePitcher={handleMoveRotationPitcher}
            team={playerTeam}
          />
          <PlayerTable
            battingStats={league.playerSeasonStats.batting}
            currentGamesPlayed={league.gamesPlayed}
            minorBattingStats={league.minorLeagueSeasonStats.batting}
            minorPitchingStats={league.minorLeagueSeasonStats.pitching}
            onCancelRosterSwap={handleCancelSwap}
            onOpenPlayerCard={setSelectedPlayerCardId}
            onPromoteRequest={handlePromoteRequest}
            onPitcherRoleChange={handlePitcherRoleChange}
            onSwapWithMajor={handleSwap}
            pitchingStats={league.playerSeasonStats.pitching}
            pitcherFatigue={league.pitcherFatigue}
            players={playerTeam.players}
            rosterMessage={rosterMessage}
            selectedMinorPlayerId={selectedMinorPlayerId}
            startingRotation={playerTeam.startingRotation}
          />
        </div>
        <div>
          <LeagueStandings league={league} playerTeamId={playerTeam.id} sectionId="standings-annual" title="全年排名" />
          <LeagueStandings half="first" league={league} playerTeamId={playerTeam.id} sectionId="standings-first" title="上半季排名" />
          <LeagueStandings half="second" league={league} playerTeamId={playerTeam.id} sectionId="standings-second" title="下半季排名" />
          <RecentLeagueActivity
            developmentLog={league.developmentLog}
            playerTeamId={playerTeam.id}
            rosterTransactionLog={league.rosterTransactionLog}
          />
        </div>
      </div>
      {selectedPlayerCard ? (
        <PlayerCard
          league={league}
          onClose={() => setSelectedPlayerCardId(null)}
          player={selectedPlayerCard}
        />
      ) : null}
    </main>
  );
}

function StrategySettingsPanel({
  disabled,
  onSave,
  strategy,
}: {
  disabled: boolean;
  onSave: (strategy: TeamStrategy) => void;
  strategy?: TeamStrategy;
}) {
  const normalizedStrategy = normalizeTeamStrategy(strategy);
  const [draft, setDraft] = useState<TeamStrategy>(normalizedStrategy);

  useEffect(() => {
    setDraft(normalizedStrategy);
  }, [
    normalizedStrategy.starterHook,
    normalizedStrategy.bullpenUsage,
    normalizedStrategy.closerUsage,
    normalizedStrategy.offenseStyle,
    normalizedStrategy.baserunningRisk,
  ]);

  const updateDraft = <Key extends keyof TeamStrategy>(key: Key, value: TeamStrategy[Key]) => {
    setDraft((current) => ({
      ...current,
      [key]: value,
    }));
  };

  return (
    <CollapsibleSection
      className="strategy-panel"
      id="team-strategy"
      subtitle="每場比賽開始前調整，影響之後產生的比賽"
      title="比賽戰術設定"
    >
      {disabled ? (
        <p className="strategy-note">
          目前已有 pendingLeague 或玩家比賽播放尚未完成，設定暫停修改；本場已產生的 GameResult 不會受之後調整影響。
        </p>
      ) : (
        <p className="strategy-note">設定只會套用在下一次新產生的比賽，重新播放本場比賽不會重新套用。</p>
      )}
      <div className="strategy-grid">
        <label>
          先發投手續投傾向
          <select
            disabled={disabled}
            onChange={(event) => updateDraft("starterHook", event.target.value as TeamStrategy["starterHook"])}
            value={draft.starterHook}
          >
            <option value="conservative">保守：較早換下先發</option>
            <option value="balanced">標準：依目前邏輯</option>
            <option value="aggressive">積極：讓先發多投一些</option>
          </select>
        </label>
        <label>
          牛棚使用傾向
          <select
            disabled={disabled}
            onChange={(event) => updateDraft("bullpenUsage", event.target.value as TeamStrategy["bullpenUsage"])}
            value={draft.bullpenUsage}
          >
            <option value="conservative">保守：少用牛棚，避免過度疲勞</option>
            <option value="balanced">標準：依目前邏輯</option>
            <option value="aggressive">積極：更早使用牛棚</option>
          </select>
        </label>
        <label>
          終結者使用規則
          <select
            disabled={disabled}
            onChange={(event) => updateDraft("closerUsage", event.target.value as TeamStrategy["closerUsage"])}
            value={draft.closerUsage}
          >
            <option value="saveOnly">救援限定：只在明確救援情境使用</option>
            <option value="ninthLead">九局領先：第 9 局領先優先使用</option>
            <option value="flexible">彈性使用：第 8 局後關鍵領先也可使用</option>
          </select>
        </label>
        <label>
          進攻傾向
          <select
            disabled={disabled}
            onChange={(event) => updateDraft("offenseStyle", event.target.value as TeamStrategy["offenseStyle"])}
            value={draft.offenseStyle}
          >
            <option value="balanced">均衡</option>
            <option value="contact">求上壘 / 確實擊球</option>
            <option value="power">長打優先</option>
          </select>
        </label>
        <label>
          跑壘 / 盜壘傾向
          <select
            disabled={disabled}
            onChange={(event) => updateDraft("baserunningRisk", event.target.value as TeamStrategy["baserunningRisk"])}
            value={draft.baserunningRisk}
          >
            <option value="conservative">保守</option>
            <option value="balanced">標準</option>
            <option value="aggressive">積極</option>
          </select>
        </label>
      </div>
      <div className="strategy-actions">
        <button className="primary-button" disabled={disabled} onClick={() => onSave(draft)} type="button">
          儲存設定
        </button>
        <button
          className="ghost-button"
          disabled={disabled}
          onClick={() => setDraft(DEFAULT_TEAM_STRATEGY)}
          type="button"
        >
          重設為標準
        </button>
      </div>
    </CollapsibleSection>
  );
}

function SeasonInfoPanel({
  league,
  nextOpponent,
  otherGames,
  playerScheduledGame,
  postseasonPreview,
}: {
  league: League;
  nextOpponent: Team | null;
  otherGames: ReturnType<typeof getScheduledGamesForDay>;
  playerScheduledGame: ReturnType<typeof getPlayerScheduledGame>;
  postseasonPreview?: NonNullable<League["postseasonPreview"]>;
}) {
  const firstHalfChampion = postseasonPreview
    ? getTeamById(league, postseasonPreview.firstHalfChampionTeamId)
    : null;
  const secondHalfChampion = postseasonPreview
    ? getTeamById(league, postseasonPreview.secondHalfChampionTeamId)
    : null;
  const annualLeader = calculateStandings(league)[0];

  return (
    <CollapsibleSection
      className="season-info-panel"
      id="season-info"
      subtitle="六隊例行賽 / 上下半季"
      title="賽季資訊"
    >
      <div className="season-info-grid">
        <div>
          <span>賽季年份</span>
          <strong>第 {league.seasonYear} 季</strong>
        </div>
        <div>
          <span>玩家下一場</span>
          <strong>
            {playerScheduledGame && nextOpponent
              ? `${playerScheduledGame.homeTeamId === league.playerTeamId ? "主場" : "客場"} vs ${nextOpponent.name}`
              : "例行賽已結束"}
          </strong>
        </div>
        <div>
          <span>今日其他比賽</span>
          <strong>{otherGames.length > 0 ? otherGames.map((game) => scheduleGameLabel(league, game)).join(" / ") : "—"}</strong>
        </div>
      </div>
      {league.seasonPhase === "regularComplete" ? (
        <div className="regular-complete-panel">
          <h3>例行賽已結束</h3>
          <p>全年第一：{annualLeader?.teamName ?? "—"}</p>
          <p>上半季冠軍：{firstHalfChampion?.name ?? "—"}</p>
          <p>下半季冠軍：{secondHalfChampion?.name ?? "—"}</p>
          <p>{postseasonPreview?.description ?? "季後賽資格預覽尚未產生。"}</p>
          <p>
            資格隊：
            {postseasonPreview
              ? postseasonPreview.qualifiers.map((teamId) => getTeamById(league, teamId).name).join("、")
              : "—"}
          </p>
        </div>
      ) : null}
    </CollapsibleSection>
  );
}

function PostseasonPanel({
  league,
  onSimulateNextAiPostseasonGame,
  onSimulateRemainingPostseason,
  onStartPostseason,
  onStartPostseasonGame,
  onStartNextSeason,
}: {
  league: League;
  onSimulateNextAiPostseasonGame: () => void;
  onSimulateRemainingPostseason: () => void;
  onStartPostseason: () => void;
  onStartPostseasonGame: () => void;
  onStartNextSeason: () => void;
}) {
  const state = league.postseasonState;
  const nextGame = getNextPostseasonGame(league);
  const hasPlayerNextGame = isPlayerTeamInNextPostseasonGame(league);
  const playerStillAlive = isPlayerStillInPostseason(league);
  const champion = state?.championTeamId ? getTeamById(league, state.championTeamId) : null;
  const currentSeasonSummary = league.seasonSummaries.find((summary) => summary.seasonYear === league.seasonYear);

  if (league.seasonPhase === "regularComplete" && !state) {
    return (
      <CollapsibleSection
        className="postseason-section"
        id="postseason"
        subtitle="尚未開始"
        title="季後賽 / 獎項 / 下一季"
      >
        <div className="postseason-panel">
          <div>
            <h3>季後賽尚未開始</h3>
            <p>建立季後賽後會依上下半季冠軍與全年排名產生挑戰賽與總冠軍賽。</p>
          </div>
          <button className="primary-button" onClick={onStartPostseason} type="button">
            建立季後賽
          </button>
        </div>
      </CollapsibleSection>
    );
  }

  if (!state) {
    return null;
  }

  return (
    <CollapsibleSection
      className="postseason-section"
      id="postseason"
      subtitle={postseasonStatusLabel(state.status)}
      title="季後賽 / 獎項 / 下一季"
    >
      <div className="postseason-panel">
        {state.status === "complete" && champion ? (
          <>
            <p className="champion-banner">年度總冠軍：{champion.name}</p>
            {currentSeasonSummary ? <SeasonAwardsPanel summary={currentSeasonSummary} /> : null}
            <div className="postseason-actions">
              <button className="primary-button" onClick={onStartNextSeason} type="button">
                開始下一季
              </button>
            </div>
          </>
        ) : null}
        <div className="postseason-series-grid">
          {state.challengeSeries ? <PostseasonSeriesCard league={league} series={state.challengeSeries} /> : null}
          {state.taiwanSeries ? <PostseasonSeriesCard league={league} series={state.taiwanSeries} /> : null}
        </div>
        {nextGame ? (
          <div className="postseason-actions">
            <p>
              下一場：{roundLabel(nextGame.round)} G{nextGame.seriesGameNumber}，
              {getTeamById(league, nextGame.awayTeamId).name} @ {getTeamById(league, nextGame.homeTeamId).name}
            </p>
            {hasPlayerNextGame ? (
              <button className="primary-button" onClick={onStartPostseasonGame} type="button">
                開始季後賽比賽
              </button>
            ) : (
              <>
                <button className="primary-button" onClick={onSimulateNextAiPostseasonGame} type="button">
                  模擬下一場 AI 季後賽
                </button>
                {!playerStillAlive ? (
                  <button className="ghost-button" onClick={onSimulateRemainingPostseason} type="button">
                    模擬剩餘季後賽至總冠軍
                  </button>
                ) : null}
              </>
            )}
          </div>
        ) : state.status !== "complete" ? (
          <div className="postseason-actions">
            <button className="primary-button" onClick={onSimulateRemainingPostseason} type="button">
              模擬剩餘季後賽至總冠軍
            </button>
          </div>
        ) : null}
      </div>
    </CollapsibleSection>
  );
}

function SeasonAwardsPanel({ summary }: { summary: NonNullable<League["seasonSummaries"][number]> }) {
  return (
    <div className="season-awards-panel">
      <h4>本季個人獎項</h4>
      <div className="award-list">
        {summary.awards.map((award) => (
          <div className="award-card" key={award.id}>
            <div>
              <strong>{award.awardName}</strong>
              <span>{award.teamName}｜{award.playerName}</span>
            </div>
            <p>{award.keyStats}</p>
            <small>能力提升：{formatAwardGains(award.attributeGains)}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

function formatAwardGains(gains: AwardAttributeGain[]): string {
  return gains.map((gain) => `${attributeLabel(gain.attribute)} +${gain.amount}`).join("、");
}

function attributeLabel(attribute: AwardAttributeGain["attribute"]): string {
  if (attribute === "contact") return "打擊";
  if (attribute === "power") return "長打";
  if (attribute === "eye") return "選球";
  if (attribute === "speed") return "速度";
  if (attribute === "defense") return "守備";
  if (attribute === "stuff") return "球威";
  if (attribute === "control") return "控球";
  if (attribute === "stamina") return "體力";
  return "尾勁";
}

function PostseasonSeriesCard({ league, series }: { league: League; series: PostseasonSeries }) {
  const teamA = getTeamById(league, series.teamAId);
  const teamB = getTeamById(league, series.teamBId);

  return (
    <div className="postseason-series-card">
      <div className="series-score">
        <strong>{roundLabel(series.round)}</strong>
        <span>
          {teamA.name} {series.teamAWins} - {series.teamBWins} {teamB.name}
        </span>
      </div>
      <ul className="postseason-game-list">
        {series.games.map((game) => {
          const record = game.resultGameId
            ? league.gameRecords.find((candidate) => candidate.gameId === game.resultGameId)
            : null;
          const awayTeam = getTeamById(league, game.awayTeamId);
          const homeTeam = getTeamById(league, game.homeTeamId);
          const resultText = record
            ? `${awayTeam.name} ${record.finalScore.away} - ${record.finalScore.home} ${homeTeam.name}`
            : `${awayTeam.name} @ ${homeTeam.name}，未賽`;

          return (
            <li key={game.id}>
              G{game.seriesGameNumber}：{resultText}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function postseasonStatusLabel(status: NonNullable<League["postseasonState"]>["status"]): string {
  if (status === "challenge") {
    return "季後挑戰賽";
  }

  if (status === "taiwanSeries") {
    return "總冠軍賽";
  }

  if (status === "complete") {
    return "總冠軍產生";
  }

  return "尚未開始";
}

function roundLabel(round: PostseasonSeries["round"]): string {
  return round === "challenge" ? "季後挑戰賽" : "總冠軍賽";
}

function isPlayerStillInPostseason(league: League): boolean {
  const state = league.postseasonState;

  if (!state || state.status === "complete") {
    return false;
  }

  if (state.directFinalistTeamId === league.playerTeamId) {
    return true;
  }

  const activeSeries = state.status === "challenge" ? state.challengeSeries : state.taiwanSeries;

  return Boolean(
    activeSeries &&
      activeSeries.status === "active" &&
      (activeSeries.teamAId === league.playerTeamId || activeSeries.teamBId === league.playerTeamId),
  );
}

function StartingRotationPanel({
  league,
  onMovePitcher,
  team,
}: {
  league: League;
  onMovePitcher: (playerId: string, direction: "up" | "down") => void;
  team: Team;
}) {
  const normalizedRotationIndex =
    team.startingRotation.length === 0 ? 0 : (team.rotationIndex ?? 0) % team.startingRotation.length;
  const rows = team.startingRotation.map((playerId, index) => {
    const pitcher = team.players.find((player) => player.id === playerId);
    const fatigue = league.pitcherFatigue[playerId] ?? {
      playerId,
      fatigue: 0,
      restDays: 0,
      pitchesLastGame: 0,
      consecutiveGames: 0,
    };

    return {
      pitcher,
      fatigue,
      index,
      isNextStarter: index === normalizedRotationIndex && team.startingRotation.length > 0,
    };
  });

  return (
    <CollapsibleSection
      className="rotation-panel"
      id="starting-rotation"
      subtitle="所有一軍 SP 都會自動列入輪值"
      title="先發輪值"
    >
      <div className="rotation-list">
        {rows.map(({ pitcher, fatigue, index, isNextStarter }) => (
          <div
            className={`rotation-row${isNextStarter ? " next-starter-row" : ""}`}
            key={`${pitcher?.id ?? "missing"}-${index}`}
          >
            <strong>SP{index + 1}</strong>
            <span>{pitcher?.name ?? "未知投手"}</span>
            <span>{isNextStarter ? <span className="next-starter-badge">下一場先發</span> : "—"}</span>
            <span>{getPitcherFatigueLabel(fatigue)}</span>
            <span>最近 {fatigue.pitchesLastGame} 球</span>
            <span>連投 {fatigue.consecutiveGames}</span>
            <div className="rotation-actions">
              <button
                className="ghost-button compact-button"
                disabled={index === 0}
                onClick={() => pitcher && onMovePitcher(pitcher.id, "up")}
                type="button"
              >
                上移
              </button>
              <button
                className="ghost-button compact-button"
                disabled={index === rows.length - 1}
                onClick={() => pitcher && onMovePitcher(pitcher.id, "down")}
                type="button"
              >
                下移
              </button>
            </div>
          </div>
        ))}
      </div>
    </CollapsibleSection>
  );
}
