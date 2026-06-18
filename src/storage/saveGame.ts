import type { League, Player, Team } from "../types/baseball";
import { createLeague } from "../game/teamGenerator";
import { rebuildLineupAndPitchers } from "../game/rosterManagement";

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
  const teams = league.teams.map((team) => migrateTeam(team));

  return {
    ...league,
    teams,
    gameRecords: league.gameRecords ?? [],
    playerSeasonStats: {
      batting: league.playerSeasonStats?.batting ?? {},
      pitching: league.playerSeasonStats?.pitching ?? {},
    },
    minorLeagueSeasonStats: {
      batting: league.minorLeagueSeasonStats?.batting ?? {},
      pitching: league.minorLeagueSeasonStats?.pitching ?? {},
    },
    developmentLog: league.developmentLog ?? [],
    rosterTransactionLog: league.rosterTransactionLog ?? [],
  };
}

function migrateTeam(team: Team): Team {
  const players = team.players.map((player) => ({
    ...player,
    position: (player.position as string) === "DH" ? "1B" : player.position,
  })) as Player[];
  const hasOldLineup = team.lineup.some((entry) => typeof entry === "string");

  if (!hasOldLineup) {
    return {
      ...team,
      players,
    };
  }

  try {
    return rebuildLineupAndPitchers({
      ...team,
      players,
      lineup: [],
    });
  } catch {
    return {
      ...team,
      players,
      lineup: [],
    };
  }
}
