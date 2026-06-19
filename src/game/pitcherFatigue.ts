import type {
  GameResult,
  League,
  PitcherFatigueState,
  PitcherRestStatus,
  Player,
} from "../types/baseball";
import { clamp } from "./random";

export function getDefaultPitcherFatigue(playerId: string): PitcherFatigueState {
  return {
    playerId,
    fatigue: 0,
    restDays: 0,
    pitchesLastGame: 0,
    consecutiveGames: 0,
  };
}

export function normalizePitcherFatigueState(
  state: Partial<PitcherFatigueState> | undefined,
  playerId: string,
): PitcherFatigueState {
  return {
    ...getDefaultPitcherFatigue(playerId),
    ...state,
    playerId,
    fatigue: clamp(state?.fatigue ?? 0, 0, 100),
    restDays: Math.max(0, state?.restDays ?? 0),
    pitchesLastGame: Math.max(0, state?.pitchesLastGame ?? 0),
    consecutiveGames: Math.max(0, state?.consecutiveGames ?? 0),
  };
}

export function getPitcherFatigueState(league: League, playerId: string): PitcherFatigueState {
  return normalizePitcherFatigueState(league.pitcherFatigue?.[playerId], playerId);
}

export function getPitcherRestStatus(state: PitcherFatigueState): PitcherRestStatus {
  if (state.fatigue < 25) {
    return "fresh";
  }

  if (state.fatigue < 50) {
    return "available";
  }

  if (state.fatigue < 75) {
    return "tired";
  }

  return "exhausted";
}

export function getPitcherFatigueLabel(state: PitcherFatigueState): string {
  const status = getPitcherRestStatus(state);

  if (status === "fresh") {
    return "充足";
  }

  if (status === "available") {
    return "可用";
  }

  if (status === "tired") {
    return "疲勞";
  }

  return "不建議登板";
}

export function getPitcherFatiguePenalty(state: PitcherFatigueState): number {
  const status = getPitcherRestStatus(state);

  if (status === "fresh") {
    return 0;
  }

  if (status === "available") {
    return 0.15;
  }

  if (status === "tired") {
    return 0.35;
  }

  return 0.65;
}

export function applyPitcherFatigueForGameDay(league: League, results: GameResult[]): League {
  const gameDay = league.gamesPlayed;
  const pitchesByPitcher = collectPitcherUsage(results);
  const pitcherFatigue: Record<string, PitcherFatigueState> = { ...(league.pitcherFatigue ?? {}) };

  for (const team of league.teams) {
    for (const player of team.players) {
      if (player.role !== "pitcher") {
        continue;
      }

      const current = normalizePitcherFatigueState(pitcherFatigue[player.id], player.id);
      const pitchesToday = pitchesByPitcher[player.id] ?? 0;

      pitcherFatigue[player.id] =
        pitchesToday > 0
          ? applyPitcherUsage(current, player, pitchesToday, gameDay)
          : recoverPitcher(current, player);
    }
  }

  return {
    ...league,
    pitcherFatigue,
  };
}

function collectPitcherUsage(results: GameResult[]): Record<string, number> {
  const usage: Record<string, number> = {};

  for (const result of results) {
    for (const rows of Object.values(result.pitchingStats)) {
      for (const row of rows) {
        usage[row.playerId] = (usage[row.playerId] ?? 0) + row.pitches;
      }
    }
  }

  return usage;
}

function applyPitcherUsage(
  state: PitcherFatigueState,
  player: Player,
  pitchesToday: number,
  gameDay: number,
): PitcherFatigueState {
  const nextConsecutiveGames = state.lastPitchedGame === gameDay - 1 ? state.consecutiveGames + 1 : 1;
  let fatigueIncrease = pitchesToday * roleFatigueMultiplier(player);

  if (nextConsecutiveGames >= 2) {
    fatigueIncrease += 10;
  }

  if (nextConsecutiveGames >= 3) {
    fatigueIncrease += 10;
  }

  return {
    playerId: player.id,
    fatigue: clamp(state.fatigue + fatigueIncrease, 0, 100),
    restDays: 0,
    pitchesLastGame: pitchesToday,
    lastPitchedGame: gameDay,
    consecutiveGames: nextConsecutiveGames,
  };
}

function recoverPitcher(state: PitcherFatigueState, player: Player): PitcherFatigueState {
  const baseRecovery = 18 + player.stamina * 0.12;
  const recovery = baseRecovery * roleRecoveryMultiplier(player);

  return {
    ...state,
    playerId: player.id,
    fatigue: clamp(state.fatigue - recovery, 0, 100),
    restDays: state.restDays + 1,
    consecutiveGames: 0,
  };
}

function roleFatigueMultiplier(player: Player): number {
  if (player.position === "SP") {
    return 0.65;
  }

  if (player.position === "CP") {
    return 1.4;
  }

  return 1.3;
}

function roleRecoveryMultiplier(player: Player): number {
  if (player.position === "SP") {
    return 0.85;
  }

  return 1.05;
}
