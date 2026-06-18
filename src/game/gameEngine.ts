import type {
  BatterGameStats,
  GameResult,
  HalfInning,
  PitcherGameStats,
  PlateAppearanceResult,
  PlayLog,
  Player,
  Team,
  TeamGameLine,
} from "../types/baseball";
import { createBatterStats, createPitcherStats } from "./statCalculator";
import { clamp, createRng, type Rng } from "./random";

interface BaseState {
  first: Player | null;
  second: Player | null;
  third: Player | null;
}

interface HalfContext {
  inning: number;
  half: HalfInning;
  offense: Team;
  defense: Team;
  pitcher: Player;
  batterStats: Map<string, BatterGameStats>;
  pitcherStats: PitcherGameStats;
  rng: Rng;
  nextBatterIndex: number;
  awayLine: TeamGameLine;
  homeLine: TeamGameLine;
  playByPlay: PlayLog[];
}

interface AdvancementResult {
  bases: BaseState;
  scored: Player[];
}

const hitResults: PlateAppearanceResult[] = ["single", "double", "triple", "homerun"];

function emptyBases(): BaseState {
  return {
    first: null,
    second: null,
    third: null,
  };
}

function getStarter(team: Team, seed: number): Player {
  const pitchers = team.pitchers
    .map((playerId) => team.players.find((player) => player.id === playerId))
    .filter((player): player is Player => Boolean(player));

  if (pitchers.length === 0) {
    throw new Error(`${team.name} has no pitchers`);
  }

  return pitchers[seed % pitchers.length];
}

function getLineupPlayer(team: Team, index: number): Player {
  const playerId = team.lineup[index % team.lineup.length];
  const player = team.players.find((candidate) => candidate.id === playerId);

  if (!player) {
    throw new Error(`Missing lineup player ${playerId} for ${team.name}`);
  }

  return player;
}

function chooseOutcome(batter: Player, pitcher: Player, rng: Rng): PlateAppearanceResult {
  const walk = clamp(0.075 + (batter.eye - pitcher.control) * 0.0014, 0.035, 0.16);
  const strikeout = clamp(
    0.17 + (pitcher.stuff - batter.contact) * 0.0017 + (pitcher.control - batter.eye) * 0.0005,
    0.07,
    0.33,
  );
  const hit = clamp(
    0.255 +
      (batter.contact - pitcher.stuff) * 0.0017 +
      (batter.power - pitcher.movement) * 0.0006 +
      (batter.eye - pitcher.control) * 0.00025,
    0.16,
    0.39,
  );
  const total = rng.next();

  if (total < walk) {
    return "walk";
  }

  if (total < walk + strikeout) {
    return "strikeout";
  }

  if (total < walk + strikeout + hit) {
    const xbh = clamp(0.21 + (batter.power - pitcher.movement) * 0.0035, 0.08, 0.48);
    const homerShare = clamp(0.075 + (batter.power - pitcher.movement) * 0.0018, 0.015, 0.22);
    const tripleShare = clamp(0.018 + (batter.speed - 60) * 0.00045, 0.004, 0.045);
    const doubleShare = clamp(xbh - homerShare - tripleShare, 0.06, 0.28);
    const hitRoll = rng.next();

    if (hitRoll < homerShare) {
      return "homerun";
    }

    if (hitRoll < homerShare + tripleShare) {
      return "triple";
    }

    if (hitRoll < homerShare + tripleShare + doubleShare) {
      return "double";
    }

    return "single";
  }

  const groundoutChance = clamp(0.52 + (pitcher.movement - batter.power) * 0.0018, 0.38, 0.66);
  return rng.chance(groundoutChance) ? "groundout" : "flyout";
}

function walkAdvance(bases: BaseState, batter: Player): AdvancementResult {
  const scored: Player[] = [];
  const next: BaseState = { ...bases };

  if (bases.first && bases.second && bases.third) {
    scored.push(bases.third);
    next.third = bases.second;
    next.second = bases.first;
    next.first = batter;
    return { bases: next, scored };
  }

  if (bases.first && bases.second) {
    next.third = bases.second;
    next.second = bases.first;
    next.first = batter;
    return { bases: next, scored };
  }

  if (bases.first) {
    next.second = bases.first;
    next.first = batter;
    return { bases: next, scored };
  }

  next.first = batter;
  return { bases: next, scored };
}

function speedChance(player: Player, baseChance: number): number {
  return clamp(baseChance + (player.speed - 60) * 0.004, 0.18, 0.9);
}

function singleAdvance(bases: BaseState, batter: Player, rng: Rng): AdvancementResult {
  const scored: Player[] = [];
  const next = emptyBases();

  if (bases.third) {
    scored.push(bases.third);
  }

  if (bases.second) {
    if (rng.chance(speedChance(bases.second, 0.72))) {
      scored.push(bases.second);
    } else {
      next.third = bases.second;
    }
  }

  if (bases.first) {
    if (rng.chance(speedChance(bases.first, 0.43)) && !next.third) {
      next.third = bases.first;
    } else {
      next.second = bases.first;
    }
  }

  next.first = batter;
  return { bases: next, scored };
}

function doubleAdvance(bases: BaseState, batter: Player, rng: Rng): AdvancementResult {
  const scored: Player[] = [];
  const next = emptyBases();

  if (bases.third) {
    scored.push(bases.third);
  }

  if (bases.second) {
    scored.push(bases.second);
  }

  if (bases.first) {
    if (rng.chance(speedChance(bases.first, 0.56))) {
      scored.push(bases.first);
    } else {
      next.third = bases.first;
    }
  }

  next.second = batter;
  return { bases: next, scored };
}

function tripleAdvance(bases: BaseState, batter: Player): AdvancementResult {
  const scored = [bases.first, bases.second, bases.third].filter((player): player is Player =>
    Boolean(player),
  );

  return {
    bases: {
      first: null,
      second: null,
      third: batter,
    },
    scored,
  };
}

function homerunAdvance(bases: BaseState, batter: Player): AdvancementResult {
  const scored = [bases.first, bases.second, bases.third, batter].filter(
    (player): player is Player => Boolean(player),
  );

  return {
    bases: emptyBases(),
    scored,
  };
}

function applyBaserunning(
  result: PlateAppearanceResult,
  bases: BaseState,
  batter: Player,
  rng: Rng,
): AdvancementResult {
  switch (result) {
    case "walk":
      return walkAdvance(bases, batter);
    case "single":
      return singleAdvance(bases, batter, rng);
    case "double":
      return doubleAdvance(bases, batter, rng);
    case "triple":
      return tripleAdvance(bases, batter);
    case "homerun":
      return homerunAdvance(bases, batter);
    default:
      return { bases, scored: [] };
  }
}

function inningLabel(inning: number, half: HalfInning): string {
  return `${inning}局${half === "top" ? "上" : "下"}`;
}

function runsText(runs: number): string {
  if (runs === 0) {
    return "沒有得分";
  }

  return `攻下 ${runs} 分`;
}

function homerunText(runs: number): string {
  switch (runs) {
    case 1:
      return "陽春全壘打";
    case 2:
      return "兩分全壘打";
    case 3:
      return "三分全壘打";
    case 4:
      return "滿貫全壘打";
    default:
      return "全壘打";
  }
}

function resultText(result: PlateAppearanceResult, runsScored: number): string {
  switch (result) {
    case "strikeout":
      return "遭到三振";
    case "walk":
      return "選到四壞球保送";
    case "groundout":
      return "擊成內野滾地球出局";
    case "flyout":
      return "擊出外野飛球遭接殺";
    case "single":
      return "擊出中外野一壘安打";
    case "double":
      return "擊出左外野二壘安打";
    case "triple":
      return "擊出右中外野三壘安打";
    case "homerun":
      return `轟出右外野${homerunText(runsScored)}！`;
  }
}

function addRuns(line: TeamGameLine, inning: number, runs: number): void {
  while (line.innings.length < inning) {
    line.innings.push(0);
  }

  line.innings[inning - 1] += runs;
  line.runs += runs;
}

function getScore(awayLine: TeamGameLine, homeLine: TeamGameLine): { away: number; home: number } {
  return {
    away: awayLine.runs,
    home: homeLine.runs,
  };
}

function updateStatsForPlateAppearance(
  result: PlateAppearanceResult,
  batterStats: BatterGameStats,
  pitcherStats: PitcherGameStats,
  runsScored: number,
): void {
  if (result === "walk") {
    batterStats.BB += 1;
    pitcherStats.BB += 1;
  } else {
    batterStats.AB += 1;
  }

  if (hitResults.includes(result)) {
    batterStats.H += 1;
    pitcherStats.H += 1;
  }

  if (result === "homerun") {
    batterStats.HR += 1;
    pitcherStats.HR += 1;
  }

  if (result === "strikeout") {
    batterStats.SO += 1;
    pitcherStats.SO += 1;
  }

  batterStats.RBI += runsScored;
  pitcherStats.R += runsScored;
  pitcherStats.ER += runsScored;
}

function applyRunsToScoringPlayers(
  scoredPlayers: Player[],
  offenseBatterStats: Map<string, BatterGameStats>,
): void {
  for (const scoredPlayer of scoredPlayers) {
    const stats = offenseBatterStats.get(scoredPlayer.id);

    if (stats) {
      stats.R += 1;
    }
  }
}

function simulateHalfInning(context: HalfContext): number {
  let outs = 0;
  let bases = emptyBases();
  const scoringLine = context.half === "top" ? context.awayLine : context.homeLine;

  while (outs < 3) {
    const batter = getLineupPlayer(context.offense, context.nextBatterIndex);
    const batterStats = context.batterStats.get(batter.id);

    if (!batterStats) {
      throw new Error(`Missing batter stats for ${batter.id}`);
    }

    const result = chooseOutcome(batter, context.pitcher, context.rng);
    const advancement = applyBaserunning(result, bases, batter, context.rng);
    const runsScored = advancement.scored.length;

    if (result === "groundout" || result === "flyout" || result === "strikeout") {
      outs += 1;
      context.pitcherStats.outsPitched += 1;
    } else {
      bases = advancement.bases;
    }

    if (runsScored > 0) {
      addRuns(scoringLine, context.inning, runsScored);
      applyRunsToScoringPlayers(advancement.scored, context.batterStats);
    }

    updateStatsForPlateAppearance(
      result,
      batterStats,
      context.pitcherStats,
      runsScored,
    );

    if (hitResults.includes(result)) {
      scoringLine.hits += 1;
    }

    const score = getScore(context.awayLine, context.homeLine);
    const log: PlayLog = {
      id: `${context.inning}-${context.half}-${context.playByPlay.length + 1}`,
      inning: context.inning,
      half: context.half,
      offenseTeamId: context.offense.id,
      defenseTeamId: context.defense.id,
      batterId: batter.id,
      pitcherId: context.pitcher.id,
      result,
      runsScored,
      awayScore: score.away,
      homeScore: score.home,
      text: `${inningLabel(context.inning, context.half)}，${context.offense.name}進攻。${batter.name}面對投手${context.pitcher.name}，${resultText(
        result,
        runsScored,
      )}，${runsText(runsScored)}。目前比分：${context.awayLine.teamName} ${score.away}：${score.home} ${
        context.homeLine.teamName
      }`,
    };

    context.playByPlay.push(log);
    context.nextBatterIndex += 1;

    if (context.inning >= 9 && context.half === "bottom" && context.homeLine.runs > context.awayLine.runs) {
      break;
    }
  }

  return context.nextBatterIndex;
}

function createLine(team: Team): TeamGameLine {
  return {
    teamId: team.id,
    teamName: team.name,
    runs: 0,
    hits: 0,
    errors: 0,
    innings: [],
  };
}

function ensureInningSlots(line: TeamGameLine, innings: number): void {
  while (line.innings.length < innings) {
    line.innings.push(0);
  }
}

export function simulateGame(awayTeam: Team, homeTeam: Team, seed: number): GameResult {
  const rng = createRng(seed);
  const awayLine = createLine(awayTeam);
  const homeLine = createLine(homeTeam);
  const awayPitcher = getStarter(awayTeam, seed);
  const homePitcher = getStarter(homeTeam, seed + 11);
  const awayBattingStats = createBatterStats(awayTeam);
  const homeBattingStats = createBatterStats(homeTeam);
  const awayPitchingStats = createPitcherStats(awayTeam, awayPitcher);
  const homePitchingStats = createPitcherStats(homeTeam, homePitcher);
  const awayBatterMap = new Map(awayBattingStats.map((stats) => [stats.playerId, stats]));
  const homeBatterMap = new Map(homeBattingStats.map((stats) => [stats.playerId, stats]));
  const playByPlay: PlayLog[] = [];
  let awayBatterIndex = 0;
  let homeBatterIndex = 0;
  let inning = 1;

  while (inning <= 12) {
    ensureInningSlots(awayLine, inning);
    ensureInningSlots(homeLine, inning);

    awayBatterIndex = simulateHalfInning({
      inning,
      half: "top",
      offense: awayTeam,
      defense: homeTeam,
      pitcher: homePitcher,
      batterStats: awayBatterMap,
      pitcherStats: homePitchingStats[0],
      rng,
      nextBatterIndex: awayBatterIndex,
      awayLine,
      homeLine,
      playByPlay,
    });

    if (inning >= 9 && homeLine.runs > awayLine.runs) {
      break;
    }

    homeBatterIndex = simulateHalfInning({
      inning,
      half: "bottom",
      offense: homeTeam,
      defense: awayTeam,
      pitcher: awayPitcher,
      batterStats: homeBatterMap,
      pitcherStats: awayPitchingStats[0],
      rng,
      nextBatterIndex: homeBatterIndex,
      awayLine,
      homeLine,
      playByPlay,
    });

    if (inning >= 9 && awayLine.runs !== homeLine.runs) {
      break;
    }

    inning += 1;
  }

  const isTie = awayLine.runs === homeLine.runs;
  const winnerTeamId = isTie ? null : awayLine.runs > homeLine.runs ? awayTeam.id : homeTeam.id;

  return {
    id: `game-${seed}`,
    seed,
    awayTeamId: awayTeam.id,
    homeTeamId: homeTeam.id,
    awayTeamName: awayTeam.name,
    homeTeamName: homeTeam.name,
    winnerTeamId,
    isTie,
    inningsPlayed: Math.max(awayLine.innings.length, homeLine.innings.length),
    lines: {
      away: awayLine,
      home: homeLine,
    },
    battingStats: {
      [awayTeam.id]: awayBattingStats,
      [homeTeam.id]: homeBattingStats,
    },
    pitchingStats: {
      [awayTeam.id]: awayPitchingStats,
      [homeTeam.id]: homePitchingStats,
    },
    playByPlay,
  };
}
