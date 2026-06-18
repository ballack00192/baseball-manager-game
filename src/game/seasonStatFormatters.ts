import type {
  MinorLeagueSeasonBattingStats,
  MinorLeagueSeasonPitchingStats,
  PlayerSeasonBattingStats,
  PlayerSeasonPitchingStats,
} from "../types/baseball";

export type BattingRateStats = PlayerSeasonBattingStats | MinorLeagueSeasonBattingStats;
export type PitchingRateStats = PlayerSeasonPitchingStats | MinorLeagueSeasonPitchingStats;

export function safeDivide(numerator: number, denominator: number): number {
  return denominator === 0 ? 0 : numerator / denominator;
}

export function formatAverage(value: number): string {
  const formatted = value.toFixed(3);
  return formatted.startsWith("0") ? formatted.slice(1) : formatted;
}

export function formatDecimal(value: number, digits = 2): string {
  return value.toFixed(digits);
}

export function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function formatRatio(numerator: number, denominator: number): string {
  if (denominator === 0) {
    return numerator > 0 ? "∞" : "—";
  }

  return formatDecimal(numerator / denominator, 2);
}

export function formatPitchingRecord(W: number, L: number): string {
  return `${W}-${L}`;
}

export function calculateBatterRates(stats: BattingRateStats | undefined): {
  AVG: number;
  OBP: number;
  SLG: number;
  OPS: number;
} {
  if (!stats) {
    return {
      AVG: 0,
      OBP: 0,
      SLG: 0,
      OPS: 0,
    };
  }

  const AVG = safeDivide(stats.H, stats.AB);
  const OBP = safeDivide(stats.H + stats.BB, stats.AB + stats.BB);
  const totalBases = stats.single + stats.double * 2 + stats.triple * 3 + stats.HR * 4;
  const SLG = safeDivide(totalBases, stats.AB);

  return {
    AVG,
    OBP,
    SLG,
    OPS: OBP + SLG,
  };
}

export function calculatePitcherRates(stats: PitchingRateStats | undefined): {
  ERA: number;
  WHIP: number;
  strikeRate: number | null;
} {
  if (!stats) {
    return {
      ERA: 0,
      WHIP: 0,
      strikeRate: null,
    };
  }

  return {
    ERA: stats.outsPitched === 0 ? 0 : (stats.ER * 27) / stats.outsPitched,
    WHIP:
      stats.outsPitched === 0
        ? 0
        : (stats.BB + stats.H) / (stats.outsPitched / 3),
    strikeRate: stats.pitches === 0 ? null : stats.strikes / stats.pitches,
  };
}
