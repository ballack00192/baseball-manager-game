import type { League, Player, Team } from "../types/baseball";
import { createLeague } from "../game/teamGenerator";
import { rebuildLineupAndPitchers } from "../game/rosterManagement";
import { normalizePitcherFatigueState } from "../game/pitcherFatigue";
import { REGULAR_SEASON_GAMES_PER_TEAM, generateRegularSeasonSchedule } from "../game/schedule";
import { normalizeTeamStrategy } from "../game/teamStrategy";

const SAVE_KEY = "fictional-baseball-manager-mvp";

export function loadLeague(): League | null {
  const raw = window.localStorage.getItem(SAVE_KEY);

  if (!raw) {
    return null;
  }

  try {
    return migrateLeague(JSON.parse(raw) as League);
  } catch {
    window.localStorage.removeItem(SAVE_KEY);
    return null;
  }
}

export function saveLeague(league: League): void {
  window.localStorage.setItem(SAVE_KEY, JSON.stringify(league));
}

export function resetSaveGame(): League {
  window.localStorage.removeItem(SAVE_KEY);
  const league = createLeague();
  saveLeague(league);
  return league;
}

export function loadOrCreateLeague(): League {
  const savedLeague = loadLeague();

  if (savedLeague) {
    saveLeague(savedLeague);
    return savedLeague;
  }

  const league = createLeague();
  saveLeague(league);
  return league;
}

function migrateLeague(league: League): League {
  if (league.teams.length !== 6) {
    return createLeague();
  }

  const teams = league.teams.map((team) => migrateTeam(team));
  const pitchingStats = Object.fromEntries(
    Object.entries(league.playerSeasonStats?.pitching ?? {}).map(([playerId, stats]) => [
      playerId,
      {
        ...stats,
        SV: stats.SV ?? 0,
        HLD: stats.HLD ?? 0,
      },
    ]),
  );

  return {
    ...league,
    teams,
    seasonYear: league.seasonYear ?? 1,
    seasonPhase: league.seasonPhase ?? "regular",
    currentGameDay: league.currentGameDay ?? 1,
    regularSeasonGamesPerTeam: league.regularSeasonGamesPerTeam ?? REGULAR_SEASON_GAMES_PER_TEAM,
    schedule: league.schedule ?? generateRegularSeasonSchedule(teams),
    gameRecords: league.gameRecords ?? [],
    playerSeasonStats: {
      batting: league.playerSeasonStats?.batting ?? {},
      pitching: pitchingStats,
    },
    careerRegularStats: {
      batting: league.careerRegularStats?.batting ?? {},
      pitching: league.careerRegularStats?.pitching ?? {},
    },
    careerPostseasonStats: {
      batting: league.careerPostseasonStats?.batting ?? {},
      pitching: league.careerPostseasonStats?.pitching ?? {},
    },
    minorLeagueSeasonStats: {
      batting: league.minorLeagueSeasonStats?.batting ?? {},
      pitching: league.minorLeagueSeasonStats?.pitching ?? {},
    },
    pitcherFatigue: Object.fromEntries(
      Object.entries(league.pitcherFatigue ?? {}).map(([playerId, state]) => [
        playerId,
        normalizePitcherFatigueState(state, playerId),
      ]),
    ),
    developmentLog: league.developmentLog ?? [],
    rosterTransactionLog: league.rosterTransactionLog ?? [],
    seasonSummaries: league.seasonSummaries ?? [],
    awardHistory: league.awardHistory ?? [],
    seasonAwardsAppliedYear: league.seasonAwardsAppliedYear,
  };
}

function migrateTeam(team: Team): Team {
  let players = team.players.map((player) => ({
    ...player,
    position: (player.position as string) === "DH" ? "1B" : player.position,
  })) as Player[];
  const hasOldLineup = team.lineup.some((entry) => typeof entry === "string");
  const hasMajorCloser = players.some(
    (player) => player.rosterStatus === "major" && player.role === "pitcher" && player.position === "CP",
  );

  if (!hasMajorCloser) {
    let promotedCloser = false;
    players = players.map((player) => {
      if (
        !promotedCloser &&
        player.rosterStatus === "major" &&
        player.role === "pitcher" &&
        player.position === "RP"
      ) {
        promotedCloser = true;
        return {
          ...player,
          position: "CP",
        };
      }

      return player;
    }) as Player[];
  }

  if (!hasOldLineup && team.startingRotation && typeof team.rotationIndex === "number") {
    try {
      return rebuildLineupAndPitchers({
        ...team,
        players,
        strategy: normalizeTeamStrategy(team.strategy),
      });
    } catch {
      return {
        ...team,
        players,
        strategy: normalizeTeamStrategy(team.strategy),
      };
    }
  }

  try {
    return rebuildLineupAndPitchers({
      ...team,
      players,
      lineup: [],
      strategy: normalizeTeamStrategy(team.strategy),
    });
  } catch {
    return {
      ...team,
      players,
      lineup: [],
      strategy: normalizeTeamStrategy(team.strategy),
    };
  }
}
