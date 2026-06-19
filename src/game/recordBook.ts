import type {
  AwardAttributeGain,
  League,
  Player,
  PlayerSeasonBattingStats,
  PlayerSeasonPitchingStats,
  SeasonAward,
  SeasonSummary,
  Team,
} from "../types/baseball";
import { calculateBatterRates, calculatePitcherRates } from "./seasonStatFormatters";

export type CareerScope = "regular" | "postseason" | "total";

export interface CareerBatterRow {
  player: Player | null;
  stats: PlayerSeasonBattingStats;
  team: Team | null;
  rates: ReturnType<typeof calculateBatterRates>;
}

export interface CareerPitcherRow {
  player: Player | null;
  stats: PlayerSeasonPitchingStats;
  team: Team | null;
  rates: ReturnType<typeof calculatePitcherRates>;
}

export function getSeasonSummaries(league: League): SeasonSummary[] {
  return [...(league.seasonSummaries ?? [])].sort((a, b) => b.seasonYear - a.seasonYear);
}

export function getAwardRows(league: League): SeasonAward[] {
  const awardsById = new Map<string, SeasonAward>();

  for (const summary of league.seasonSummaries ?? []) {
    for (const award of summary.awards ?? []) {
      awardsById.set(award.id, award);
    }
  }

  for (const award of league.awardHistory ?? []) {
    awardsById.set(award.id, award);
  }

  return [...awardsById.values()].sort((a, b) => {
    if (a.seasonYear !== b.seasonYear) {
      return b.seasonYear - a.seasonYear;
    }

    return a.awardName.localeCompare(b.awardName);
  });
}

export function getCareerBatterRows(league: League, scope: CareerScope): CareerBatterRow[] {
  const regularStats = league.careerRegularStats?.batting ?? {};
  const postseasonStats = league.careerPostseasonStats?.batting ?? {};
  const stats =
    scope === "regular"
      ? regularStats
      : scope === "postseason"
        ? postseasonStats
        : mergeBattingStats(regularStats, postseasonStats);

  return Object.values(stats).map((row) => ({
    player: findPlayer(league, row.playerId),
    stats: row,
    team: getTeamByIdSafe(league, row.teamId),
    rates: calculateBatterRates(row),
  }));
}

export function getCareerPitcherRows(league: League, scope: CareerScope): CareerPitcherRow[] {
  const regularStats = league.careerRegularStats?.pitching ?? {};
  const postseasonStats = league.careerPostseasonStats?.pitching ?? {};
  const stats =
    scope === "regular"
      ? regularStats
      : scope === "postseason"
        ? postseasonStats
        : mergePitchingStats(regularStats, postseasonStats);

  return Object.values(stats).map((row) => ({
    player: findPlayer(league, row.playerId),
    stats: row,
    team: getTeamByIdSafe(league, row.teamId),
    rates: calculatePitcherRates(row),
  }));
}

export function getPlayerAwardHistory(league: League, playerId: string): SeasonAward[] {
  return getAwardRows(league).filter((award) => award.playerId === playerId);
}

export function getPlayerAwardGains(awards: SeasonAward[]): AwardAttributeGain[] {
  const totals = new Map<AwardAttributeGain["attribute"], number>();

  for (const award of awards) {
    for (const gain of award.attributeGains) {
      totals.set(gain.attribute, (totals.get(gain.attribute) ?? 0) + gain.amount);
    }
  }

  return [...totals.entries()].map(([attribute, amount]) => ({
    attribute,
    amount,
  }));
}

function mergeBattingStats(
  first: Record<string, PlayerSeasonBattingStats>,
  second: Record<string, PlayerSeasonBattingStats>,
): Record<string, PlayerSeasonBattingStats> {
  const merged: Record<string, PlayerSeasonBattingStats> = {};

  for (const stats of [...Object.values(first), ...Object.values(second)]) {
    const current = merged[stats.playerId] ?? {
      ...stats,
      G: 0,
      PA: 0,
      AB: 0,
      H: 0,
      single: 0,
      double: 0,
      triple: 0,
      HR: 0,
      RBI: 0,
      R: 0,
      BB: 0,
      SO: 0,
      SB: 0,
      CS: 0,
    };

    merged[stats.playerId] = {
      ...current,
      teamId: stats.teamId,
      playerName: stats.playerName,
      G: current.G + stats.G,
      PA: current.PA + stats.PA,
      AB: current.AB + stats.AB,
      H: current.H + stats.H,
      single: current.single + stats.single,
      double: current.double + stats.double,
      triple: current.triple + stats.triple,
      HR: current.HR + stats.HR,
      RBI: current.RBI + stats.RBI,
      R: current.R + stats.R,
      BB: current.BB + stats.BB,
      SO: current.SO + stats.SO,
      SB: current.SB + stats.SB,
      CS: current.CS + stats.CS,
    };
  }

  return merged;
}

function mergePitchingStats(
  first: Record<string, PlayerSeasonPitchingStats>,
  second: Record<string, PlayerSeasonPitchingStats>,
): Record<string, PlayerSeasonPitchingStats> {
  const merged: Record<string, PlayerSeasonPitchingStats> = {};

  for (const stats of [...Object.values(first), ...Object.values(second)]) {
    const current = merged[stats.playerId] ?? {
      ...stats,
      G: 0,
      GS: 0,
      W: 0,
      L: 0,
      ND: 0,
      SV: 0,
      HLD: 0,
      outsPitched: 0,
      pitches: 0,
      strikes: 0,
      balls: 0,
      H: 0,
      R: 0,
      ER: 0,
      BB: 0,
      SO: 0,
      HR: 0,
    };

    merged[stats.playerId] = {
      ...current,
      teamId: stats.teamId,
      playerName: stats.playerName,
      G: current.G + stats.G,
      GS: current.GS + stats.GS,
      W: current.W + stats.W,
      L: current.L + stats.L,
      ND: current.ND + stats.ND,
      SV: current.SV + stats.SV,
      HLD: current.HLD + stats.HLD,
      outsPitched: current.outsPitched + stats.outsPitched,
      pitches: current.pitches + stats.pitches,
      strikes: current.strikes + stats.strikes,
      balls: current.balls + stats.balls,
      H: current.H + stats.H,
      R: current.R + stats.R,
      ER: current.ER + stats.ER,
      BB: current.BB + stats.BB,
      SO: current.SO + stats.SO,
      HR: current.HR + stats.HR,
    };
  }

  return merged;
}

function findPlayer(league: League, playerId: string): Player | null {
  for (const team of league.teams) {
    const player = team.players.find((candidate) => candidate.id === playerId);

    if (player) {
      return player;
    }
  }

  return null;
}

function getTeamByIdSafe(league: League, teamId: string): Team | null {
  return league.teams.find((team) => team.id === teamId) ?? null;
}
