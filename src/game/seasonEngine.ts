import type { GameResult, League, PlayedGameBundle, Team } from "../types/baseball";
import { createSeed } from "./random";
import { simulateGame } from "./gameEngine";
import { applyAiRosterMoves } from "./aiRosterManagement";
import { applyMinorLeagueDevelopment } from "./minorLeagueDevelopment";
import { simulateMinorLeagueDay } from "./minorLeagueSimulator";
import { applyPitcherFatigueForGameDay } from "./pitcherFatigue";
import { applyGameRecordToSeasonStats, buildPlayedGameRecord } from "./playerStatsPersistence";
import { advanceRotationIndex } from "./rosterManagement";

export function getPlayerTeam(league: League): Team {
  const team = league.teams.find((candidate) => candidate.id === league.playerTeamId);

  if (!team) {
    throw new Error("Player team is missing from league state");
  }

  return team;
}

export function getNextOpponent(league: League): Team {
  const opponents = league.teams.filter((team) => team.id !== league.playerTeamId);
  return opponents[league.nextOpponentIndex % opponents.length];
}

function applyGameToRecords(teams: Team[], result: GameResult): Team[] {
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

function advanceRotationsForResult(teams: Team[], result: GameResult): Team[] {
  return teams.map((team) => {
    if (team.id !== result.awayTeamId && team.id !== result.homeTeamId) {
      return team;
    }

    return advanceRotationIndex(team);
  });
}

function chooseHomeAway(playerTeam: Team, opponent: Team, gamesPlayed: number): [Team, Team] {
  return gamesPlayed % 2 === 0 ? [playerTeam, opponent] : [opponent, playerTeam];
}

function simulateIdleTeams(league: League, seed: number, playerTeam: Team, opponent: Team): GameResult | null {
  const idleTeams = league.teams.filter(
    (team) => team.id !== playerTeam.id && team.id !== opponent.id,
  );

  if (idleTeams.length < 2) {
    return null;
  }

  return simulateGame(idleTeams[0], idleTeams[1], seed + 31, {
    pitcherFatigue: league.pitcherFatigue,
  });
}

export function playNextGame(league: League, seed = createSeed()): PlayedGameBundle {
  const playerTeam = getPlayerTeam(league);
  const opponent = getNextOpponent(league);
  const [homeTeam, awayTeam] = chooseHomeAway(playerTeam, opponent, league.gamesPlayed);
  const playerGame = simulateGame(awayTeam, homeTeam, seed, {
    pitcherFatigue: league.pitcherFatigue,
  });
  const aiGame = simulateIdleTeams(league, seed, playerTeam, opponent);
  let updatedTeams = applyGameToRecords(league.teams, playerGame);

  if (aiGame) {
    updatedTeams = applyGameToRecords(updatedTeams, aiGame);
  }

  updatedTeams = advanceRotationsForResult(updatedTeams, playerGame);

  if (aiGame) {
    updatedTeams = advanceRotationsForResult(updatedTeams, aiGame);
  }

  const playedAt = new Date().toISOString();
  const playerGameRecord = buildPlayedGameRecord(playerGame, playedAt);
  const aiGameRecord = aiGame ? buildPlayedGameRecord(aiGame, playedAt) : null;
  let updatedLeague: League = {
    ...league,
    teams: updatedTeams,
    gamesPlayed: league.gamesPlayed + 1,
    nextOpponentIndex: league.nextOpponentIndex + 1,
  };

  updatedLeague = applyGameRecordToSeasonStats(updatedLeague, playerGameRecord);

  if (aiGameRecord) {
    updatedLeague = applyGameRecordToSeasonStats(updatedLeague, aiGameRecord);
  }

  updatedLeague = applyPitcherFatigueForGameDay(
    updatedLeague,
    [playerGame, aiGame].filter((result): result is GameResult => Boolean(result)),
  );
  updatedLeague = simulateMinorLeagueDay(updatedLeague, seed);
  updatedLeague = applyMinorLeagueDevelopment(updatedLeague, seed);
  updatedLeague = applyAiRosterMoves(updatedLeague, league.playerTeamId, seed);

  return {
    playerGame,
    aiGame,
    league: updatedLeague,
  };
}
