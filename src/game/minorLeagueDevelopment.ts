import type {
  DevelopmentAttribute,
  DevelopmentLogEntry,
  League,
  MinorLeagueSeasonBattingStats,
  MinorLeagueSeasonPitchingStats,
  Player,
  PlayerDevelopmentProgress,
  Team,
} from "../types/baseball";
import { clamp, createRng, type Rng } from "./random";
import { safeDivide } from "./seasonStatFormatters";

const LOG_LIMIT = 50;
const batterAttributes: DevelopmentAttribute[] = ["contact", "power", "eye", "speed", "defense"];
const pitcherAttributes: DevelopmentAttribute[] = ["stuff", "control", "stamina", "movement", "defense"];

function stableHash(input: string): number {
  let hash = 2_166_136_261;

  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }

  return Math.abs(hash) % 2_147_483_646 || 1;
}

function rngFor(seed: number, gameNumber: number, teamId: string, playerId: string): Rng {
  return createRng(stableHash(`minor-development|${seed}|${gameNumber}|${teamId}|${playerId}`));
}

function ageMultiplier(age: number): number {
  if (age <= 22) return 1.35;
  if (age <= 25) return 1.15;
  if (age <= 28) return 0.85;
  if (age <= 31) return 0.45;
  return 0.15;
}

function potentialMultiplier(potential: number): number {
  if (potential >= 90) return 1.35;
  if (potential >= 80) return 1.2;
  if (potential >= 70) return 1;
  if (potential >= 60) return 0.75;
  return 0.5;
}

function abilityCeilingMultiplier(ability: number, potential: number): number {
  if (ability >= potential + 8) return 0.05;
  if (ability >= potential) return 0.25;
  if (ability < potential - 10) return 1.2;
  return 1;
}

function battingPerformanceBonus(attribute: DevelopmentAttribute, stats: MinorLeagueSeasonBattingStats | undefined): number {
  if (!stats || stats.PA < 10) {
    return 0.5;
  }

  const sampleMultiplier = stats.PA >= 40 ? 1 : stats.PA >= 20 ? 0.7 : 0.25;
  const AVG = safeDivide(stats.H, stats.AB);
  const OBP = safeDivide(stats.H + stats.BB, stats.AB + stats.BB);
  const totalBases = stats.single + stats.double * 2 + stats.triple * 3 + stats.HR * 4;
  const SLG = safeDivide(totalBases, stats.AB);
  const bbSo = stats.SO === 0 ? stats.BB : stats.BB / stats.SO;

  if (attribute === "contact") {
    return sampleMultiplier * (AVG >= 0.3 ? 3 : AVG >= 0.26 ? 2 : AVG >= 0.22 ? 1 : 0) +
      sampleMultiplier * (stats.SO <= stats.PA * 0.16 ? 1 : 0);
  }

  if (attribute === "power") {
    return sampleMultiplier * (SLG >= 0.5 ? 3 : SLG >= 0.42 ? 2 : SLG >= 0.36 ? 1 : 0) +
      sampleMultiplier * Math.min(2, stats.HR);
  }

  if (attribute === "eye") {
    return sampleMultiplier * (OBP >= 0.36 ? 2 : OBP >= 0.32 ? 1 : 0) +
      sampleMultiplier * (bbSo >= 0.6 ? 2 : bbSo >= 0.35 ? 1 : 0);
  }

  if (attribute === "speed") {
    return sampleMultiplier * (stats.SB >= 3 ? 2 : stats.SB >= 1 ? 1 : 0) +
      sampleMultiplier * (stats.CS === 0 && stats.SB > 0 ? 1 : 0);
  }

  return 0.5;
}

function pitchingPerformanceBonus(attribute: DevelopmentAttribute, stats: MinorLeagueSeasonPitchingStats | undefined): number {
  if (!stats || stats.outsPitched < 9) {
    return 0.5;
  }

  const sampleMultiplier = stats.outsPitched >= 30 ? 1 : stats.outsPitched >= 15 ? 0.7 : 0.25;
  const innings = stats.outsPitched / 3;
  const ERA = stats.outsPitched === 0 ? 0 : (stats.ER * 27) / stats.outsPitched;
  const WHIP = innings === 0 ? 0 : (stats.BB + stats.H) / innings;
  const kPerInning = innings === 0 ? 0 : stats.SO / innings;
  const kBb = stats.BB === 0 ? stats.SO : stats.SO / stats.BB;
  const strikeRate = stats.pitches === 0 ? 0 : stats.strikes / stats.pitches;
  const hrPerInning = innings === 0 ? 0 : stats.HR / innings;
  const outsPerGame = safeDivide(stats.outsPitched, stats.G);

  if (attribute === "stuff") {
    return sampleMultiplier * (kPerInning >= 1.2 ? 3 : kPerInning >= 0.9 ? 2 : kPerInning >= 0.65 ? 1 : 0);
  }

  if (attribute === "control") {
    return sampleMultiplier * (kBb >= 3 ? 2 : kBb >= 2 ? 1 : 0) +
      sampleMultiplier * (strikeRate >= 0.64 ? 2 : strikeRate >= 0.61 ? 1 : 0);
  }

  if (attribute === "stamina") {
    return sampleMultiplier * (outsPerGame >= 7 ? 2 : outsPerGame >= 5 ? 1 : 0) +
      sampleMultiplier * (stats.GS > 0 ? 1 : 0);
  }

  if (attribute === "movement") {
    return sampleMultiplier * (WHIP <= 1.15 ? 2 : WHIP <= 1.35 ? 1 : 0) +
      sampleMultiplier * (hrPerInning <= 0.08 ? 1 : 0) +
      sampleMultiplier * (ERA <= 3.5 ? 1 : 0);
  }

  return 0.5;
}

function developmentReason(attribute: DevelopmentAttribute, player: Player): string {
  const reasons: Record<DevelopmentAttribute, string> = {
    contact: "二軍打擊表現帶動打擊成長",
    power: "二軍長打表現帶動長打成長",
    eye: "二軍選球表現帶動選球成長",
    speed: "二軍跑壘與訓練累積帶動速度成長",
    defense: "二軍訓練累積，守備提升",
    stuff: "二軍投球壓制力帶動球威成長",
    control: "二軍控球表現穩定，控球提升",
    stamina: "二軍投球量累積，體力提升",
    movement: "二軍壓制長打表現帶動尾勁成長",
  };

  return player.role === "batter" && attribute === "defense"
    ? "二軍訓練累積，守備提升"
    : reasons[attribute];
}

function buildLogEntry(
  gameNumber: number,
  team: Team,
  player: Player,
  attribute: DevelopmentAttribute,
  oldValue: number,
  newValue: number,
): DevelopmentLogEntry {
  return {
    id: `dev-${gameNumber}-${team.id}-${player.id}-${attribute}`,
    gameNumber,
    teamId: team.id,
    teamName: team.name,
    playerId: player.id,
    playerName: player.name,
    rosterStatus: player.rosterStatus,
    attribute,
    oldValue,
    newValue,
    reason: developmentReason(attribute, player),
  };
}

function progressGain(
  player: Player,
  attribute: DevelopmentAttribute,
  rng: Rng,
  performanceBonus: number,
): number {
  const base = rng.int(1, 5);
  const multiplier =
    ageMultiplier(player.age) *
    potentialMultiplier(player.potential) *
    abilityCeilingMultiplier(player[attribute], player.potential);

  return Math.max(1, Math.round((base + performanceBonus) * multiplier));
}

function developPlayer(
  player: Player,
  team: Team,
  gameNumber: number,
  rng: Rng,
  battingStats: MinorLeagueSeasonBattingStats | undefined,
  pitchingStats: MinorLeagueSeasonPitchingStats | undefined,
): { player: Player; log: DevelopmentLogEntry | null } {
  const attributes = player.role === "batter" ? batterAttributes : pitcherAttributes;
  const progress: PlayerDevelopmentProgress = { ...(player.developmentProgress ?? {}) };
  const updatedPlayer: Player = { ...player, developmentProgress: progress };

  for (const attribute of attributes) {
    if (updatedPlayer[attribute] >= 100) {
      continue;
    }

    const bonus =
      player.role === "batter"
        ? battingPerformanceBonus(attribute, battingStats)
        : pitchingPerformanceBonus(attribute, pitchingStats);
    progress[attribute] = clamp(
      (progress[attribute] ?? 0) + progressGain(updatedPlayer, attribute, rng, bonus),
      0,
      160,
    );
  }

  const readyAttribute = attributes
    .filter((attribute) => (progress[attribute] ?? 0) >= 100 && updatedPlayer[attribute] < 100)
    .sort((first, second) => (progress[second] ?? 0) - (progress[first] ?? 0))[0];

  if (!readyAttribute) {
    return { player: updatedPlayer, log: null };
  }

  const oldValue = updatedPlayer[readyAttribute];
  const newValue = Math.min(100, oldValue + 1);

  progress[readyAttribute] = Math.max(0, (progress[readyAttribute] ?? 0) - 100);

  for (const attribute of attributes) {
    if (attribute !== readyAttribute && (progress[attribute] ?? 0) >= 100) {
      progress[attribute] = 99;
    }
  }

  return {
    player: {
      ...updatedPlayer,
      [readyAttribute]: newValue,
      developmentProgress: progress,
    },
    log: buildLogEntry(gameNumber, team, updatedPlayer, readyAttribute, oldValue, newValue),
  };
}

export function applyMinorLeagueDevelopment(league: League, seed: number): League {
  const gameNumber = league.gamesPlayed;
  const developmentLog = [...league.developmentLog];
  const teams = league.teams.map((team) => {
    let changed = false;
    const players = team.players.map((player) => {
      if (player.rosterStatus !== "minor") {
        return player;
      }

      const result = developPlayer(
        player,
        team,
        gameNumber,
        rngFor(seed, gameNumber, team.id, player.id),
        league.minorLeagueSeasonStats.batting[player.id],
        league.minorLeagueSeasonStats.pitching[player.id],
      );

      if (result.log) {
        developmentLog.push(result.log);
      }

      if (result.player !== player) {
        changed = true;
      }

      return result.player;
    });

    return changed ? { ...team, players } : team;
  });

  return {
    ...league,
    teams,
    developmentLog: developmentLog.slice(-LOG_LIMIT),
  };
}
