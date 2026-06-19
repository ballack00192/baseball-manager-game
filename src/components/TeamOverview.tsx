import { useEffect, useMemo, useState } from "react";
import type { League, PitcherPosition, RosterRecommendation, Team } from "../types/baseball";
import { recordLabel } from "../game/statCalculator";
import {
  isRosterLocked,
  swapRosterStatus,
  updatePitcherRole,
  updateStartingRotationOrder,
} from "../game/rosterManagement";
import { buildRosterRecommendations } from "../game/rosterRecommendations";
import { getPitcherFatigueLabel } from "../game/pitcherFatigue";
import { PlayerTable } from "./PlayerTable";
import { LeagueStandings } from "./LeagueStandings";
import { RecentLeagueActivity } from "./RecentLeagueActivity";
import { RosterRecommendationsPanel } from "./RosterRecommendationsPanel";

interface TeamOverviewProps {
  league: League;
  playerTeam: Team;
  nextOpponent: Team;
  onRosterChange: (team: Team) => void;
  onStartGame: () => void;
  onRestartLeague: () => void;
}

export function TeamOverview({
  league,
  playerTeam,
  nextOpponent,
  onRosterChange,
  onStartGame,
  onRestartLeague,
}: TeamOverviewProps) {
  const [selectedMinorPlayerId, setSelectedMinorPlayerId] = useState<string | null>(null);
  const [rosterMessage, setRosterMessage] = useState<string | null>(null);
  const [dismissedRecommendationIds, setDismissedRecommendationIds] = useState<string[]>([]);
  const recommendations = useMemo(
    () =>
      buildRosterRecommendations(league, playerTeam, { limit: 3 }).filter(
        (recommendation) => !dismissedRecommendationIds.includes(recommendation.id),
      ),
    [dismissedRecommendationIds, league, playerTeam],
  );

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

  return (
    <main className="layout">
      <header className="topbar">
        <div>
          <p className="eyebrow">{league.name}</p>
          <h1>{playerTeam.name}</h1>
          <p className="subtle">純文字棒球隊養成／經營模擬 MVP</p>
        </div>
        <button className="ghost-button" onClick={onRestartLeague} type="button">
          重新開始新聯盟
        </button>
      </header>

      <section className="score-panel">
        <div>
          <span>目前戰績</span>
          <strong>{recordLabel(playerTeam.record)}</strong>
        </div>
        <div>
          <span>已進行比賽</span>
          <strong>{league.gamesPlayed}</strong>
        </div>
        <div>
          <span>下一場對戰</span>
          <strong>{nextOpponent.name}</strong>
        </div>
        <button className="primary-button" onClick={onStartGame} type="button">
          開始下一場比賽
        </button>
      </section>

      <div className="grid">
        <div>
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
          <LeagueStandings teams={league.teams} playerTeamId={playerTeam.id} />
          <RecentLeagueActivity
            developmentLog={league.developmentLog}
            playerTeamId={playerTeam.id}
            rosterTransactionLog={league.rosterTransactionLog}
          />
        </div>
      </div>
    </main>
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
    <section className="section rotation-panel">
      <div className="section-heading">
        <h2>先發輪值</h2>
        <span>所有一軍 SP 都會自動列入輪值</span>
      </div>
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
    </section>
  );
}
