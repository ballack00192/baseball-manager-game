import type { GameResult, League, PlayedGameBundle, Team } from "../types/baseball";
import { createSeed } from "./random";
import { simulateGame } from "./gameEngine";
import { applyAiRosterMoves } from "./aiRosterManagement";
import { applyMinorLeagueDevelopment } from "./minorLeagueDevelopment";
import { simulateMinorLeagueDay } from "./minorLeagueSimulator";
import { applyPitcherFatigueForGameDay } from "./pitcherFatigue";
import { applyGameRecordToSeasonStats, buildPlayedGameRecord } from "./playerStatsPersistence";
import { advanceRotationIndex } from "./rosterManagement";
import {
  REGULAR_SEASON_GAME_DAYS,
  buildPostseasonPreview,
  getPlayerScheduledGame,
  getScheduledGamesForDay,
  getTeamById,
} from "./schedule";

export function getPlayerTeam(league: League): Team {
  const team = league.teams.find((candidate) => candidate.id === league.playerTeamId);

  if (!team) {
    throw new Error("Player team is missing from league state");
  }

  return team;
}

export function getNextOpponent(league: League): Team | null {
  const playerGame = getPlayerScheduledGame(league);

  if (!playerGame) {
    return null;
  }

  const opponentTeamId =
    playerGame.awayTeamId === league.playerTeamId ? playerGame.homeTeamId : playerGame.awayTeamId;
  return getTeamById(league, opponentTeamId);
}

export function applyGameToRecords(teams: Team[], result: GameResult): Team[] {
  return teams.map((team) => {
    if (team.id !== result.awayTeamId && team.id !== result.homeTeamId) {
      return team;
    }

    const record = { ...team.record };

    if (result.isTie) {
      record.ties += 1;
    } else if (result.winnerTeamId === team.id) {
      record.wins += 1;
    } else {
      record.losses += 1;
    }

    return {
      ...team,
      record,
    };
  });
}

export function advanceRotationsForResult(teams: Team[], result: GameResult): Team[] {
  return teams.map((team) => {
    if (team.id !== result.awayTeamId && team.id !== result.homeTeamId) {
      return team;
    }

    return advanceRotationIndex(team);
  });
}

export function playNextGame(league: League, seed = createSeed()): PlayedGameBundle {
  if (league.seasonPhase !== "regular") {
    throw new Error("例行賽已結束");
  }

  const scheduledGames = getScheduledGamesForDay(league, league.currentGameDay);

  if (scheduledGames.length !== 3) {
    throw new Error(`第 ${league.currentGameDay} 比賽日賽程不完整`);
  }

  const simulatedGames = scheduledGames.map((scheduledGame, index) => {
    const awayTeam = getTeamById(league, scheduledGame.awayTeamId);
    const homeTeam = getTeamById(league, scheduledGame.homeTeamId);
    const result = simulateGame(awayTeam, homeTeam, seed + index * 101, {
      pitcherFatigue: league.pitcherFatigue,
    });

    return { scheduledGame, result };
  });
  const playerScheduledGame = scheduledGames.find(
    (scheduledGame) =>
      scheduledGame.awayTeamId === league.playerTeamId || scheduledGame.homeTeamId === league.playerTeamId,
  );

  if (!playerScheduledGame) {
    throw new Error("今日賽程缺少玩家球隊比賽");
  }

  const playerGame = simulatedGames.find(({ scheduledGame }) => scheduledGame.id === playerScheduledGame.id)?.result;

  if (!playerGame) {
    throw new Error("無法建立玩家球隊比賽");
  }

  const aiGames = simulatedGames
    .filter(({ scheduledGame }) => scheduledGame.id !== playerScheduledGame.id)
    .map(({ result }) => result);
  let updatedTeams = league.teams;

  for (const { result } of simulatedGames) {
    updatedTeams = applyGameToRecords(updatedTeams, result);
    updatedTeams = advanceRotationsForResult(updatedTeams, result);
  }

  const playedAt = new Date().toISOString();
  let updatedLeague: League = {
    ...league,
    teams: updatedTeams,
    gamesPlayed: league.gamesPlayed + 1,
    currentGameDay: Math.min(league.currentGameDay + 1, REGULAR_SEASON_GAME_DAYS + 1),
    schedule: league.schedule.map((scheduledGame) => {
      const simulatedGame = simulatedGames.find(({ scheduledGame: playedGame }) => playedGame.id === scheduledGame.id);

      if (!simulatedGame) {
        return scheduledGame;
      }

      return {
        ...scheduledGame,
        played: true,
        resultGameId: simulatedGame.result.id,
      };
    }),
  };

  for (const { result } of simulatedGames) {
    updatedLeague = applyGameRecordToSeasonStats(updatedLeague, buildPlayedGameRecord(result, playedAt));
  }

  updatedLeague = applyPitcherFatigueForGameDay(
    updatedLeague,
    simulatedGames.map(({ result }) => result),
  );
  updatedLeague = simulateMinorLeagueDay(updatedLeague, seed);
  updatedLeague = applyMinorLeagueDevelopment(updatedLeague, seed);
  updatedLeague = applyAiRosterMoves(updatedLeague, league.playerTeamId, seed);

  if (updatedLeague.currentGameDay > REGULAR_SEASON_GAME_DAYS) {
    updatedLeague = {
      ...updatedLeague,
      seasonPhase: "regularComplete",
      postseasonPreview: buildPostseasonPreview(updatedLeague),
    };
  }

  return {
    playerGame,
    aiGames,
    league: updatedLeague,
  };
}
