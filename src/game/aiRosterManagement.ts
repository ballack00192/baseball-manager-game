import type { League, RosterRecommendation, RosterTransactionLogEntry, Team } from "../types/baseball";
import { swapRosterStatus } from "./rosterManagement";
import { buildRosterRecommendations } from "./rosterRecommendations";

const TRANSACTION_LOG_LIMIT = 50;
const AI_MOVE_THRESHOLD = 70;

function buildTransactionLogEntry(
  league: League,
  team: Team,
  recommendation: RosterRecommendation,
): RosterTransactionLogEntry {
  return {
    id: `txn-${league.gamesPlayed}-${team.id}-${recommendation.promotedPlayerId}-${recommendation.demotedPlayerId}`,
    gameNumber: league.gamesPlayed,
    teamId: team.id,
    teamName: team.name,
    promotedPlayerId: recommendation.promotedPlayerId,
    promotedPlayerName: recommendation.promotedPlayerName,
    demotedPlayerId: recommendation.demotedPlayerId,
    demotedPlayerName: recommendation.demotedPlayerName,
    role: recommendation.type,
    reason: `AI 自動升降：${recommendation.reasons[0] ?? "二軍表現優於一軍候選"}`,
    isAuto: true,
  };
}

function applyRecommendation(
  league: League,
  team: Team,
  recommendation: RosterRecommendation,
): { team: Team; log: RosterTransactionLogEntry | null } {
  const result = swapRosterStatus(
    team,
    recommendation.demotedPlayerId,
    recommendation.promotedPlayerId,
    league.gamesPlayed,
  );

  if (!result.team) {
    return { team, log: null };
  }

  return {
    team: result.team,
    log: buildTransactionLogEntry(league, team, recommendation),
  };
}

export function applyAiRosterMoves(league: League, playerTeamId: string, _seed: number): League {
  const transactionLog = [...league.rosterTransactionLog];
  const teams = league.teams.map((team) => {
    if (team.id === playerTeamId) {
      return team;
    }

    const recommendations = buildRosterRecommendations(league, team);
    const batterRecommendation = recommendations.find(
      (recommendation) => recommendation.type === "batter" && recommendation.score >= AI_MOVE_THRESHOLD,
    );
    const pitcherRecommendation = recommendations.find(
      (recommendation) => recommendation.type === "pitcher" && recommendation.score >= AI_MOVE_THRESHOLD,
    );
    let updatedTeam = team;

    if (batterRecommendation) {
      const result = applyRecommendation(league, updatedTeam, batterRecommendation);
      updatedTeam = result.team;

      if (result.log) {
        transactionLog.push(result.log);
      }
    }

    if (pitcherRecommendation) {
      const result = applyRecommendation(league, updatedTeam, pitcherRecommendation);
      updatedTeam = result.team;

      if (result.log) {
        transactionLog.push(result.log);
      }
    }

    return updatedTeam;
  });

  return {
    ...league,
    teams,
    rosterTransactionLog: transactionLog.slice(-TRANSACTION_LOG_LIMIT),
  };
}
