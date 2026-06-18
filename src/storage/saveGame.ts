import type { League } from "../types/baseball";
import { createLeague } from "../game/teamGenerator";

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
  return {
    ...league,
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
