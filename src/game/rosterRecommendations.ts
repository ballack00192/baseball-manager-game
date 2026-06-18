import type {
  League,
  MinorLeagueSeasonBattingStats,
  MinorLeagueSeasonPitchingStats,
  Player,
  PlayerRole,
  PlayerSeasonBattingStats,
  PlayerSeasonPitchingStats,
  FieldingPosition,
  LineupSlot,
  RosterRecommendation,
  Team,
} from "../types/baseball";
import { getLineupSlotForPlayer, isPositionCompatibleWithSlot, isRosterLocked } from "./rosterManagement";
import { calculateBatterRates, calculatePitcherRates, formatAverage, formatDecimal } from "./seasonStatFormatters";

type BatterStats = PlayerSeasonBattingStats | MinorLeagueSeasonBattingStats | undefined;
type PitcherStats = PlayerSeasonPitchingStats | MinorLeagueSeasonPitchingStats | undefined;

interface RosterRecommendationOptions {
  limit?: number;
}

function areBatterPositionsCompatible(promoted: Player, demoted: Player, demotedLineupSlot: LineupSlot | null): boolean {
  if (demotedLineupSlot === "DH") {
    return true;
  }

  const targetSlot = demotedLineupSlot ?? (demoted.position as FieldingPosition);
  return isPositionCompatibleWithSlot(promoted.position as FieldingPosition, targetSlot);
}

function arePitcherRolesCompatible(promoted: Player, demoted: Player): boolean {
  return promoted.position === demoted.position;
}

function bbSo(stats: BatterStats): number {
  if (!stats) return 0;
  if (stats.SO === 0) return stats.BB;
  return stats.BB / stats.SO;
}

function kBb(stats: PitcherStats): number {
  if (!stats) return 0;
  if (stats.BB === 0) return stats.SO;
  return stats.SO / stats.BB;
}

function batterDemoteScore(player: Player, stats: PlayerSeasonBattingStats | undefined): { score: number; reasons: string[] } {
  if (!stats || stats.PA < 20) {
    return { score: 0, reasons: [] };
  }

  const rates = calculateBatterRates(stats);
  let score = 0;
  const reasons: string[] = [];

  if (rates.OPS < 0.6) {
    score += 28;
    reasons.push(`一軍 OPS ${formatAverage(rates.OPS)} 低於 .600`);
  }

  if (rates.AVG < 0.2) {
    score += 18;
    reasons.push(`一軍 AVG ${formatAverage(rates.AVG)} 低於 .200`);
  }

  if (stats.SO >= 12 && bbSo(stats) < 0.25) {
    score += 12;
    reasons.push("一軍 BB/SO 偏低且三振偏多");
  }

  if (player.age >= 31) {
    score += 4;
  }

  return { score, reasons };
}

function batterPromoteScore(player: Player, stats: MinorLeagueSeasonBattingStats | undefined): { score: number; reasons: string[] } {
  if (!stats || stats.PA < 20) {
    return { score: 0, reasons: [] };
  }

  const rates = calculateBatterRates(stats);
  const hitterBbSo = bbSo(stats);

  if (
    (rates.OPS < 0.6 && rates.AVG < 0.22) ||
    rates.OPS < 0.5 ||
    rates.AVG < 0.18 ||
    (hitterBbSo === 0 && rates.AVG < 0.23)
  ) {
    return { score: 0, reasons: [] };
  }

  const meetsMinimumPerformance =
    rates.OPS >= 0.7 ||
    rates.AVG >= 0.26 ||
    rates.OBP >= 0.33 ||
    rates.SLG >= 0.4 ||
    stats.HR >= 2 ||
    stats.RBI >= 8 ||
    (stats.SB >= 3 && rates.AVG >= 0.23);

  if (!meetsMinimumPerformance) {
    return { score: 0, reasons: [] };
  }

  let score = 0;
  const reasons: string[] = ["二軍球員 PA 已達建議樣本數"];

  if (rates.OPS >= 0.7) {
    score += 12;
    reasons.push(`二軍 OPS ${formatAverage(rates.OPS)} 通過最低門檻`);
  }

  if (rates.OPS >= 0.8) {
    score += 30;
    reasons.push(`二軍 OPS ${formatAverage(rates.OPS)} 達升上一軍門檻`);
  }

  if (rates.AVG >= 0.26) {
    score += 8;
  }

  if (rates.AVG >= 0.3) {
    score += 18;
    reasons.push(`二軍 AVG ${formatAverage(rates.AVG)} 表現突出`);
  }

  if (rates.OBP >= 0.33) {
    score += 6;
  }

  if (rates.SLG >= 0.4) {
    score += 6;
  }

  if (stats.HR >= 2 || stats.RBI >= 8) {
    score += 6;
  }

  if (stats.HR >= 3 || stats.RBI >= 12) {
    score += 10;
    reasons.push("二軍長打或打點表現明顯");
  }

  if (player.age <= 24 && player.potential >= 80) {
    score += 8;
    reasons.push("年輕且潛力高");
  }

  return { score, reasons };
}

function pitcherDemoteScore(player: Player, stats: PlayerSeasonPitchingStats | undefined): { score: number; reasons: string[] } {
  if (!stats || stats.outsPitched < 15) {
    return { score: 0, reasons: [] };
  }

  const rates = calculatePitcherRates(stats);
  let score = 0;
  const reasons: string[] = [];

  if (rates.ERA > 6) {
    score += 24;
    reasons.push(`一軍 ERA ${formatDecimal(rates.ERA)} 高於 6.00`);
  }

  if (rates.WHIP > 1.7) {
    score += 18;
    reasons.push(`一軍 WHIP ${formatDecimal(rates.WHIP)} 高於 1.70`);
  }

  if (kBb(stats) < 1.5) {
    score += 12;
    reasons.push("一軍 K/BB 偏低");
  }

  if ((rates.strikeRate ?? 0) < 0.58) {
    score += 10;
    reasons.push("一軍好球率偏低");
  }

  if (player.age >= 31) {
    score += 4;
  }

  return { score, reasons };
}

function pitcherPromoteScore(player: Player, stats: MinorLeagueSeasonPitchingStats | undefined): { score: number; reasons: string[] } {
  if (!stats || stats.outsPitched < 15) {
    return { score: 0, reasons: [] };
  }

  const rates = calculatePitcherRates(stats);
  let score = 0;
  const reasons: string[] = ["二軍投球局數已達建議樣本數"];

  if (rates.ERA < 3.5) {
    score += 24;
    reasons.push(`二軍 ERA ${formatDecimal(rates.ERA)} 具升上一軍水準`);
  }

  if (rates.WHIP < 1.25) {
    score += 18;
    reasons.push(`二軍 WHIP ${formatDecimal(rates.WHIP)} 表現穩定`);
  }

  if (kBb(stats) >= 3) {
    score += 12;
    reasons.push("二軍 K/BB 表現優秀");
  }

  if ((rates.strikeRate ?? 0) >= 0.64) {
    score += 10;
    reasons.push("二軍好球率穩定");
  }

  if (player.age <= 24 && player.potential >= 80) {
    score += 8;
    reasons.push("年輕且潛力高");
  }

  return { score, reasons };
}

function buildBatterRecommendations(league: League, team: Team): RosterRecommendation[] {
  const majorBatters = team.players.filter((player) => player.rosterStatus === "major" && player.role === "batter");
  const minorBatters = team.players.filter((player) => player.rosterStatus === "minor" && player.role === "batter");
  const recommendations: RosterRecommendation[] = [];

  for (const minor of minorBatters) {
    if (isRosterLocked(minor, league.gamesPlayed)) continue;

    const promote = batterPromoteScore(minor, league.minorLeagueSeasonStats.batting[minor.id]);
    if (promote.score === 0) continue;

    for (const major of majorBatters) {
      const demotedLineupSlot = getLineupSlotForPlayer(team, major.id);

      if (isRosterLocked(major, league.gamesPlayed) || !areBatterPositionsCompatible(minor, major, demotedLineupSlot)) {
        continue;
      }

      const demote = batterDemoteScore(major, league.playerSeasonStats.batting[major.id]);
      if (demote.score === 0) continue;

      const score = promote.score + demote.score + 8;
      if (score < 45) continue;

      recommendations.push({
        id: `rec-batter-${minor.id}-${major.id}`,
        type: "batter",
        promotedPlayerId: minor.id,
        promotedPlayerName: minor.name,
        demotedPlayerId: major.id,
        demotedPlayerName: major.name,
        score,
        reasons: [
          ...promote.reasons,
          ...demote.reasons,
          demotedLineupSlot === "DH" ? "下放候選目前擔任 DH，任何野手可替換" : "守位相容",
        ],
      });
    }
  }

  return recommendations.sort((first, second) => second.score - first.score);
}

function buildPitcherRecommendations(league: League, team: Team): RosterRecommendation[] {
  const majorPitchers = team.players.filter((player) => player.rosterStatus === "major" && player.role === "pitcher");
  const minorPitchers = team.players.filter((player) => player.rosterStatus === "minor" && player.role === "pitcher");
  const recommendations: RosterRecommendation[] = [];

  for (const minor of minorPitchers) {
    if (isRosterLocked(minor, league.gamesPlayed)) continue;

    const promote = pitcherPromoteScore(minor, league.minorLeagueSeasonStats.pitching[minor.id]);
    if (promote.score === 0) continue;

    for (const major of majorPitchers) {
      if (isRosterLocked(major, league.gamesPlayed) || !arePitcherRolesCompatible(minor, major)) {
        continue;
      }

      const demote = pitcherDemoteScore(major, league.playerSeasonStats.pitching[major.id]);
      if (demote.score === 0) continue;

      const score = promote.score + demote.score + 8;
      if (score < 45) continue;

      recommendations.push({
        id: `rec-pitcher-${minor.id}-${major.id}`,
        type: "pitcher",
        promotedPlayerId: minor.id,
        promotedPlayerName: minor.name,
        demotedPlayerId: major.id,
        demotedPlayerName: major.name,
        score,
        reasons: [...promote.reasons, ...demote.reasons, "投手定位相容"],
      });
    }
  }

  return recommendations.sort((first, second) => second.score - first.score);
}

export function buildRosterRecommendations(
  league: League,
  team: Team,
  options: RosterRecommendationOptions = {},
): RosterRecommendation[] {
  if (league.gamesPlayed < 5) {
    return [];
  }

  const recommendations = [
    ...buildBatterRecommendations(league, team),
    ...buildPitcherRecommendations(league, team),
  ].sort((first, second) => second.score - first.score);

  return typeof options.limit === "number"
    ? recommendations.slice(0, options.limit)
    : recommendations;
}

export function recommendationLabel(type: PlayerRole): string {
  return type === "batter" ? "野手" : "投手";
}
