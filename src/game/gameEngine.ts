import type {
  BatterGameStats,
  BaseSnapshot,
  GameEvent,
  GameResult,
  HalfInning,
  HalfInningSide,
  LineupPlayerIdentity,
  PitcherGameStats,
  PitcherFatigueState,
  PitchingChangeReason,
  PitcherPosition,
  PitchResult,
  PlateAppearanceResult,
  PlayLog,
  Player,
  ScoreSnapshot,
  Team,
  TeamGameLine,
  TeamStrategy,
} from "../types/baseball";
import { createBatterStats, createPitcherStats } from "./statCalculator";
import { clamp, createRng, type Rng } from "./random";
import { rebuildLineupAndPitchers, validateMajorRoster } from "./rosterManagement";
import { assignPitchingDecisions, type PitchingDecisionAppearance } from "./pitchingDecisions";
import {
  getDefaultPitcherFatigue,
  getPitcherFatiguePenalty,
  getPitcherRestStatus,
} from "./pitcherFatigue";
import { getTeamStrategy } from "./teamStrategy";

interface BaseState {
  first: BaseRunnerState | null;
  second: BaseRunnerState | null;
  third: BaseRunnerState | null;
}

interface BaseRunnerState {
  runner: Player;
  responsiblePitcherId: string;
  responsiblePitcherName: string;
  responsiblePitcherTeamId: string;
}

interface HalfContext {
  inning: number;
  half: HalfInningSide;
  offense: Team;
  defense: Team;
  pitchingState: PitchingTeamState;
  offenseStrategy: TeamStrategy;
  batterStats: Map<string, BatterGameStats>;
  rng: Rng;
  nextBatterIndex: number;
  awayLine: TeamGameLine;
  homeLine: TeamGameLine;
  playByPlay: PlayLog[];
  halfInnings: HalfInning[];
  events: GameEvent[];
}

interface AdvancementResult {
  bases: BaseState;
  scored: BaseRunnerState[];
}

interface PitchingAppearanceState {
  pitcher: Player;
  strategy: TeamStrategy;
  stats: PitcherGameStats;
  seasonFatigue: PitcherFatigueState;
  pitches: number;
  battersFaced: number;
  runsAllowedThisAppearance: number;
  baserunnersThisAppearance: number;
  enteredInning: number;
  enteredHalf: HalfInningSide;
  enteredWithLead: number;
  enteredInSaveSituation: boolean;
  recordedOutsAtEntry: number;
  removed?: boolean;
  leftWithLead?: number;
}

interface PitchingTeamState {
  team: Team;
  strategy: TeamStrategy;
  current: PitchingAppearanceState;
  appearances: PitchingAppearanceState[];
  usedPitcherIds: Set<string>;
  pitcherFatigue: Record<string, PitcherFatigueState>;
}

interface SimulateGameOptions {
  pitcherFatigue?: Record<string, PitcherFatigueState>;
}

const hitResults: PlateAppearanceResult[] = ["single", "double", "triple", "homerun"];
const outResults: PlateAppearanceResult[] = ["strikeout", "groundout", "flyout"];

function emptyBases(): BaseState {
  return {
    first: null,
    second: null,
    third: null,
  };
}

function getStarter(team: Team): Player {
  const normalizedTeam = rebuildLineupAndPitchers(team);

  if (normalizedTeam.startingRotation.length < 4) {
    throw new Error(`${team.name} 先發輪值不足 4 人`);
  }

  const playerId =
    normalizedTeam.startingRotation[
      (normalizedTeam.rotationIndex ?? 0) % normalizedTeam.startingRotation.length
    ];
  const pitcher = normalizedTeam.players.find((player) => player.id === playerId);

  if (!pitcher || pitcher.rosterStatus !== "major" || pitcher.role !== "pitcher" || pitcher.position !== "SP") {
    throw new Error(`${team.name} 先發輪值包含非一軍先發投手`);
  }

  return pitcher;
}

function createPitcherGameStats(team: Team, pitcher: Player): PitcherGameStats {
  return createPitcherStats(team, pitcher)[0];
}

function pitcherSeasonFatigue(
  pitcherFatigue: Record<string, PitcherFatigueState> | undefined,
  pitcher: Player,
): PitcherFatigueState {
  return pitcherFatigue?.[pitcher.id] ?? getDefaultPitcherFatigue(pitcher.id);
}

function leadForTeam(team: Team, awayLine: TeamGameLine, homeLine: TeamGameLine): number {
  return team.id === awayLine.teamId
    ? awayLine.runs - homeLine.runs
    : homeLine.runs - awayLine.runs;
}

function isSaveSituationForTeam(
  team: Team,
  inning: number,
  awayLine: TeamGameLine,
  homeLine: TeamGameLine,
  strategy: TeamStrategy = getTeamStrategy(team),
): boolean {
  const lead = leadForTeam(team, awayLine, homeLine);

  if (strategy.closerUsage === "flexible") {
    return (inning >= 8 && lead >= 1 && lead <= 3) || (inning >= 9 && lead > 0);
  }

  if (strategy.closerUsage === "ninthLead") {
    return inning >= 9 && lead > 0;
  }

  return inning >= 9 && lead >= 1 && lead <= 3;
}

function createPitchingState(
  team: Team,
  starter: Player,
  inning: number,
  half: HalfInningSide,
  awayLine: TeamGameLine,
  homeLine: TeamGameLine,
  pitcherFatigue: Record<string, PitcherFatigueState> = {},
): PitchingTeamState {
  const strategy = getTeamStrategy(team);
  const stats = createPitcherGameStats(team, starter);
  const current: PitchingAppearanceState = {
    pitcher: starter,
    strategy,
    stats,
    seasonFatigue: pitcherSeasonFatigue(pitcherFatigue, starter),
    pitches: 0,
    battersFaced: 0,
    runsAllowedThisAppearance: 0,
    baserunnersThisAppearance: 0,
    enteredInning: inning,
    enteredHalf: half,
    enteredWithLead: leadForTeam(team, awayLine, homeLine),
    enteredInSaveSituation: isSaveSituationForTeam(team, inning, awayLine, homeLine, strategy),
    recordedOutsAtEntry: 0,
  };

  return {
    team,
    strategy,
    current,
    appearances: [current],
    usedPitcherIds: new Set([starter.id]),
    pitcherFatigue,
  };
}

function pitchLimits(appearance: PitchingAppearanceState): { softLimit: number; hardLimit: number } {
  const pitcher = appearance.pitcher;
  const multiplier = fatigueLimitMultiplier(appearance.seasonFatigue);
  const strategyMultiplier = pitcherLimitStrategyMultiplier(appearance);
  let limits: { softLimit: number; hardLimit: number };

  if (pitcher.position === "SP") {
    const softLimit = 75 + pitcher.stamina * 0.35;
    limits = { softLimit, hardLimit: softLimit + 20 };
  } else if (pitcher.position === "CP") {
    const softLimit = 18 + pitcher.stamina * 0.1;
    limits = { softLimit, hardLimit: softLimit + 10 };
  } else {
    const softLimit = 20 + pitcher.stamina * 0.12;
    limits = { softLimit, hardLimit: softLimit + 12 };
  }

  return {
    softLimit: limits.softLimit * multiplier * strategyMultiplier,
    hardLimit: limits.hardLimit * multiplier * strategyMultiplier,
  };
}

function pitcherLimitStrategyMultiplier(appearance: PitchingAppearanceState): number {
  if (appearance.pitcher.position === "SP") {
    const starterHook = appearance.strategy.starterHook === "conservative"
      ? 0.92
      : appearance.strategy.starterHook === "aggressive"
        ? 1.1
        : 1;
    const bullpenUsage = appearance.strategy.bullpenUsage === "conservative"
      ? 1.06
      : appearance.strategy.bullpenUsage === "aggressive"
        ? 0.94
        : 1;
    return starterHook * bullpenUsage;
  }

  if (appearance.pitcher.position === "CP") {
    return appearance.strategy.bullpenUsage === "conservative"
      ? 1.04
      : appearance.strategy.bullpenUsage === "aggressive"
        ? 0.96
        : 1;
  }

  return appearance.strategy.bullpenUsage === "conservative"
    ? 1.08
    : appearance.strategy.bullpenUsage === "aggressive"
      ? 0.92
      : 1;
}

function fatigueLevel(appearance: PitchingAppearanceState): number {
  const { softLimit, hardLimit } = pitchLimits(appearance);
  const seasonPenalty = getPitcherFatiguePenalty(appearance.seasonFatigue);

  if (appearance.pitches <= softLimit) {
    return seasonPenalty;
  }

  return clamp(seasonPenalty + (appearance.pitches - softLimit) / Math.max(1, hardLimit - softLimit), 0, 1.5);
}

function relieverScore(player: Player): number {
  return player.stuff * 0.35 + player.control * 0.3 + player.movement * 0.25 + player.stamina * 0.1;
}

function fatigueLimitMultiplier(state: PitcherFatigueState): number {
  const status = getPitcherRestStatus(state);

  if (status === "fresh") {
    return 1;
  }

  if (status === "available") {
    return 0.9;
  }

  if (status === "tired") {
    return 0.75;
  }

  return 0.6;
}

function fatigueSelectionPenalty(state: PitcherFatigueState): number {
  const status = getPitcherRestStatus(state);

  if (status === "available") {
    return 5;
  }

  if (status === "tired") {
    return 18;
  }

  if (status === "exhausted") {
    return 40;
  }

  return 0;
}

function bullpenScore(state: PitchingTeamState, player: Player): number {
  return relieverScore(player) - fatigueSelectionPenalty(pitcherSeasonFatigue(state.pitcherFatigue, player));
}

function sortByBullpenAvailability(state: PitchingTeamState, players: Player[]): Player[] {
  return [...players].sort((a, b) => bullpenScore(state, b) - bullpenScore(state, a));
}

function nonExhaustedFirst(state: PitchingTeamState, players: Player[]): Player[] {
  const sorted = sortByBullpenAvailability(state, players);
  const usable = sorted.filter((player) => getPitcherRestStatus(pitcherSeasonFatigue(state.pitcherFatigue, player)) !== "exhausted");
  const exhausted = sorted.filter((player) => getPitcherRestStatus(pitcherSeasonFatigue(state.pitcherFatigue, player)) === "exhausted");
  return [...usable, ...exhausted];
}

function availablePitchers(state: PitchingTeamState, role: "SP" | "RP" | "CP" | "ANY"): Player[] {
  return state.team.players.filter(
    (player) =>
      player.rosterStatus === "major" &&
      player.role === "pitcher" &&
      !state.usedPitcherIds.has(player.id) &&
      (role === "ANY" || player.position === role),
  );
}

function chooseReliever(state: PitchingTeamState, preferCloser: boolean): Player | null {
  if (preferCloser) {
    const closer = nonExhaustedFirst(state, availablePitchers(state, "CP"))[0];

    if (closer && getPitcherRestStatus(pitcherSeasonFatigue(state.pitcherFatigue, closer)) !== "exhausted") {
      return closer;
    }

    const restedReliever = nonExhaustedFirst(state, availablePitchers(state, "RP"))[0];

    if (restedReliever) {
      return restedReliever;
    }

    if (closer) {
      return closer;
    }
  }

  const reliever = nonExhaustedFirst(state, availablePitchers(state, "RP"))[0];

  if (reliever) {
    return reliever;
  }

  const closer = nonExhaustedFirst(state, availablePitchers(state, "CP"))[0];

  if (closer) {
    return closer;
  }

  return nonExhaustedFirst(state, availablePitchers(state, "SP"))[0] ?? null;
}

function shouldChangePitcher(
  appearance: PitchingAppearanceState,
  inning: number,
  outs: number,
  defensiveTeam: Team,
  awayLine: TeamGameLine,
  homeLine: TeamGameLine,
): { shouldChange: boolean; reason: PitchingChangeReason; preferCloser: boolean } {
  const { softLimit, hardLimit } = pitchLimits(appearance);
  const lead = leadForTeam(defensiveTeam, awayLine, homeLine);
  const saveSituation = isSaveSituationForTeam(defensiveTeam, inning, awayLine, homeLine, appearance.strategy);
  const outsInAppearance = appearance.stats.outsPitched;
  const starterRoughRunLimit = appearance.strategy.starterHook === "conservative"
    ? 3
    : appearance.strategy.starterHook === "aggressive"
      ? 5
      : 4;
  const starterRoughBaserunnerLimit = appearance.strategy.starterHook === "conservative"
    ? 7
    : appearance.strategy.starterHook === "aggressive"
      ? 9
      : 8;
  const starterTotalRunLimit = appearance.strategy.starterHook === "conservative"
    ? 4
    : appearance.strategy.starterHook === "aggressive"
      ? 6
      : 5;
  const bullpenLeadThreshold = appearance.strategy.bullpenUsage === "aggressive" ? 0.75 : 0.85;

  if (saveSituation && appearance.pitcher.position !== "CP") {
    return { shouldChange: true, reason: inning >= 10 ? "extraInning" : "saveSituation", preferCloser: true };
  }

  if (appearance.pitcher.position === "CP") {
    if (appearance.runsAllowedThisAppearance >= 3 || appearance.pitches >= hardLimit) {
      return { shouldChange: true, reason: "roughOuting", preferCloser: false };
    }

    return { shouldChange: false, reason: "bullpen", preferCloser: false };
  }

  if (appearance.pitcher.position === "SP") {
    if (appearance.pitches >= hardLimit) {
      return { shouldChange: true, reason: "fatigue", preferCloser: false };
    }

    if (
      appearance.runsAllowedThisAppearance >= starterRoughRunLimit ||
      appearance.baserunnersThisAppearance >= starterRoughBaserunnerLimit ||
      appearance.stats.R >= starterTotalRunLimit
    ) {
      return { shouldChange: true, reason: "roughOuting", preferCloser: false };
    }

    if (inning >= 7 && lead > 0 && appearance.pitches >= softLimit * bullpenLeadThreshold) {
      return { shouldChange: true, reason: "bullpen", preferCloser: false };
    }

    if (inning >= 6 && appearance.pitches >= softLimit) {
      return { shouldChange: true, reason: "fatigue", preferCloser: false };
    }

    return { shouldChange: false, reason: "bullpen", preferCloser: false };
  }

  if (appearance.pitches >= hardLimit) {
    return { shouldChange: true, reason: "fatigue", preferCloser: false };
  }

  if (appearance.runsAllowedThisAppearance >= 3 || appearance.baserunnersThisAppearance >= 5) {
    return { shouldChange: true, reason: "roughOuting", preferCloser: false };
  }

  if (appearance.pitches >= softLimit && outsInAppearance >= 3 && outs === 0) {
    return { shouldChange: true, reason: "bullpen", preferCloser: false };
  }

  return { shouldChange: false, reason: "bullpen", preferCloser: false };
}

function pitchingChangeDescription(
  inning: number,
  half: HalfInningSide,
  team: Team,
  fromPitcher: Player,
  toPitcher: Player,
  reason: PitchingChangeReason,
): string {
  const prefix = `${inningLabel(inning, half)}，${team.name}更換投手`;

  if (reason === "saveSituation" || reason === "extraInning") {
    return `${inningLabel(inning, half)}，進入救援情境，${team.name}推出終結者 ${toPitcher.name} 登板。`;
  }

  if (reason === "fatigue") {
    return `${prefix}：${fromPitcher.name} 體力下滑，${toPitcher.name} 接替登板。`;
  }

  if (reason === "roughOuting") {
    return `${prefix}：${fromPitcher.name} 狀況不穩，${toPitcher.name} 接替登板。`;
  }

  return `${prefix}：${fromPitcher.name} 下場，${toPitcher.name} 接替登板。`;
}

function changePitcher(
  state: PitchingTeamState,
  toPitcher: Player,
  inning: number,
  half: HalfInningSide,
  outs: number,
  bases: BaseState,
  awayLine: TeamGameLine,
  homeLine: TeamGameLine,
  reason: PitchingChangeReason,
): GameEvent {
  const fromPitcher = state.current.pitcher;
  state.current.removed = true;
  state.current.leftWithLead = leadForTeam(state.team, awayLine, homeLine);
  const stats = createPitcherGameStats(state.team, toPitcher);
  const nextAppearance: PitchingAppearanceState = {
    pitcher: toPitcher,
    strategy: state.strategy,
    stats,
    seasonFatigue: pitcherSeasonFatigue(state.pitcherFatigue, toPitcher),
    pitches: 0,
    battersFaced: 0,
    runsAllowedThisAppearance: 0,
    baserunnersThisAppearance: 0,
    enteredInning: inning,
    enteredHalf: half,
    enteredWithLead: leadForTeam(state.team, awayLine, homeLine),
    enteredInSaveSituation: isSaveSituationForTeam(state.team, inning, awayLine, homeLine, state.strategy),
    recordedOutsAtEntry: state.appearances.reduce((sum, appearance) => sum + appearance.stats.outsPitched, 0),
  };

  state.current = nextAppearance;
  state.appearances.push(nextAppearance);
  state.usedPitcherIds.add(toPitcher.id);

  const score = getScore(awayLine, homeLine);
  const basesNow = basesSnapshot(bases);

  return {
    id: `${inning}-${half}-pitching-change-${fromPitcher.id}-${toPitcher.id}`,
    type: "pitchingChange",
    inningNumber: inning,
    topOrBottom: half,
    battingTeamId: state.team.id === awayLine.teamId ? homeLine.teamId : awayLine.teamId,
    pitchingTeamId: state.team.id,
    defensiveTeamId: state.team.id,
    fromPitcherId: fromPitcher.id,
    fromPitcherName: fromPitcher.name,
    toPitcherId: toPitcher.id,
    toPitcherName: toPitcher.name,
    reason,
    description: pitchingChangeDescription(inning, half, state.team, fromPitcher, toPitcher, reason),
    basesBefore: basesNow,
    basesAfter: basesNow,
    outsBefore: outs,
    outsAfter: outs,
    scoreBefore: sameScore(score),
    scoreAfter: sameScore(score),
  };
}

function maybeChangePitcher(
  context: HalfContext,
  outs: number,
  bases: BaseState,
  halfEvents: GameEvent[],
): void {
  const decision = shouldChangePitcher(
    context.pitchingState.current,
    context.inning,
    outs,
    context.defense,
    context.awayLine,
    context.homeLine,
  );

  if (!decision.shouldChange) {
    return;
  }

  const nextPitcher = chooseReliever(context.pitchingState, decision.preferCloser);

  if (!nextPitcher) {
    return;
  }

  halfEvents.push(
    changePitcher(
      context.pitchingState,
      nextPitcher,
      context.inning,
      context.half,
      outs,
      bases,
      context.awayLine,
      context.homeLine,
      decision.reason,
    ),
  );
}

function getLineupPlayer(team: Team, index: number): Player {
  const lineupEntry = team.lineup[index % team.lineup.length];
  const player = team.players.find((candidate) => candidate.id === lineupEntry.playerId);

  if (!player) {
    throw new Error(`Missing lineup player ${lineupEntry.playerId} for ${team.name}`);
  }

  if (player.rosterStatus !== "major" || player.role !== "batter") {
    throw new Error(`${team.name} 先發打線包含非一軍野手`);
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

function chooseBallInPlayOutcome(
  batter: Player,
  pitcher: Player,
  rng: Rng,
  fatigue = 0,
  offenseStyle: TeamStrategy["offenseStyle"] = "balanced",
): Exclude<PlateAppearanceResult, "walk" | "strikeout"> {
  const contactStyle = offenseStyle === "contact";
  const powerStyle = offenseStyle === "power";
  const hit = clamp(
    0.29 +
      (contactStyle ? 0.014 : powerStyle ? -0.008 : 0) +
      (batter.contact - pitcher.stuff) * 0.0015 +
      (batter.power - pitcher.movement) * 0.0007 +
      fatigue * 0.035,
    0.18,
    0.48,
  );

  if (rng.chance(hit)) {
    const xbh = clamp(
      0.2 + (contactStyle ? -0.025 : powerStyle ? 0.03 : 0) + (batter.power - pitcher.movement) * 0.0032,
      0.07,
      0.46,
    );
    const homerShare = clamp(
      0.065 +
        (contactStyle ? -0.012 : powerStyle ? 0.016 : 0) +
        (batter.power - pitcher.movement) * 0.0016 +
        fatigue * 0.015,
      0.012,
      0.22,
    );
    const tripleShare = clamp(0.016 + (batter.speed - 60) * 0.0004, 0.004, 0.04);
    const doubleShare = clamp(xbh - homerShare - tripleShare, 0.055, 0.27);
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

function createRunnerState(batter: Player, appearance: PitchingAppearanceState, team: Team): BaseRunnerState {
  return {
    runner: batter,
    responsiblePitcherId: appearance.pitcher.id,
    responsiblePitcherName: appearance.pitcher.name,
    responsiblePitcherTeamId: team.id,
  };
}

function walkAdvance(bases: BaseState, batterRunner: BaseRunnerState): AdvancementResult {
  const scored: BaseRunnerState[] = [];
  const next: BaseState = { ...bases };

  if (bases.first && bases.second && bases.third) {
    scored.push(bases.third);
    next.third = bases.second;
    next.second = bases.first;
    next.first = batterRunner;
    return { bases: next, scored };
  }

  if (bases.first && bases.second) {
    next.third = bases.second;
    next.second = bases.first;
    next.first = batterRunner;
    return { bases: next, scored };
  }

  if (bases.first) {
    next.second = bases.first;
    next.first = batterRunner;
    return { bases: next, scored };
  }

  next.first = batterRunner;
  return { bases: next, scored };
}

function speedChance(runner: BaseRunnerState, baseChance: number, risk: TeamStrategy["baserunningRisk"]): number {
  const riskAdjustment = risk === "conservative" ? -0.05 : risk === "aggressive" ? 0.05 : 0;
  return clamp(baseChance + riskAdjustment + (runner.runner.speed - 60) * 0.004, 0.18, 0.9);
}

function singleAdvance(
  bases: BaseState,
  batterRunner: BaseRunnerState,
  rng: Rng,
  risk: TeamStrategy["baserunningRisk"],
): AdvancementResult {
  const scored: BaseRunnerState[] = [];
  const next = emptyBases();

  if (bases.third) {
    scored.push(bases.third);
  }

  if (bases.second) {
    if (rng.chance(speedChance(bases.second, 0.72, risk))) {
      scored.push(bases.second);
    } else {
      next.third = bases.second;
    }
  }

  if (bases.first) {
    if (rng.chance(speedChance(bases.first, 0.43, risk)) && !next.third) {
      next.third = bases.first;
    } else {
      next.second = bases.first;
    }
  }

  next.first = batterRunner;
  return { bases: next, scored };
}

function doubleAdvance(
  bases: BaseState,
  batterRunner: BaseRunnerState,
  rng: Rng,
  risk: TeamStrategy["baserunningRisk"],
): AdvancementResult {
  const scored: BaseRunnerState[] = [];
  const next = emptyBases();

  if (bases.third) {
    scored.push(bases.third);
  }

  if (bases.second) {
    scored.push(bases.second);
  }

  if (bases.first) {
    if (rng.chance(speedChance(bases.first, 0.56, risk))) {
      scored.push(bases.first);
    } else {
      next.third = bases.first;
    }
  }

  next.second = batterRunner;
  return { bases: next, scored };
}

function tripleAdvance(bases: BaseState, batterRunner: BaseRunnerState): AdvancementResult {
  const scored = [bases.third, bases.second, bases.first].filter((runner): runner is BaseRunnerState =>
    Boolean(runner),
  );

  return {
    bases: {
      first: null,
      second: null,
      third: batterRunner,
    },
    scored,
  };
}

function homerunAdvance(bases: BaseState, batterRunner: BaseRunnerState): AdvancementResult {
  const scored = [bases.third, bases.second, bases.first, batterRunner].filter(
    (runner): runner is BaseRunnerState => Boolean(runner),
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
  appearance: PitchingAppearanceState,
  pitchingTeam: Team,
  rng: Rng,
  strategy: TeamStrategy,
): AdvancementResult {
  const batterRunner = createRunnerState(batter, appearance, pitchingTeam);

  switch (result) {
    case "walk":
      return walkAdvance(bases, batterRunner);
    case "single":
      return singleAdvance(bases, batterRunner, rng, strategy.baserunningRisk);
    case "double":
      return doubleAdvance(bases, batterRunner, rng, strategy.baserunningRisk);
    case "triple":
      return tripleAdvance(bases, batterRunner);
    case "homerun":
      return homerunAdvance(bases, batterRunner);
    default:
      return { bases, scored: [] };
  }
}

function inningLabel(inning: number, half: HalfInningSide): string {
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

function cloneBases(bases: BaseState): BaseState {
  return {
    first: bases.first,
    second: bases.second,
    third: bases.third,
  };
}

function basesSnapshot(bases: BaseState): BaseSnapshot {
  return {
    first: bases.first?.runner.name ?? null,
    second: bases.second?.runner.name ?? null,
    third: bases.third?.runner.name ?? null,
  };
}

function sameScore(score: ScoreSnapshot): ScoreSnapshot {
  return {
    away: score.away,
    home: score.home,
  };
}

function scoreAfterScoredRun(
  scoreBefore: ScoreSnapshot,
  half: HalfInningSide,
  runIndex: number,
): ScoreSnapshot {
  const runNumber = runIndex + 1;

  return {
    away: half === "top" ? scoreBefore.away + runNumber : scoreBefore.away,
    home: half === "bottom" ? scoreBefore.home + runNumber : scoreBefore.home,
  };
}

function pitchResultText(result: PitchResult): string {
  switch (result) {
    case "ball":
      return "外角壞球";
    case "calledStrike":
      return "主審拉弓好球";
    case "swingingStrike":
      return "揮棒落空";
    case "foul":
      return "界外球";
    case "ballInPlay":
      return "球進場內";
  }
}

function pitchDescription(
  pitchNumber: number,
  result: PitchResult,
  balls: number,
  strikes: number,
  finalResult?: PlateAppearanceResult,
  runsScored = 0,
): string {
  const countText = `球數 ${balls}-${strikes}`;

  if (finalResult) {
    return `第 ${pitchNumber} 球：${result === "ballInPlay" ? resultText(finalResult, runsScored) : pitchResultText(result)}，${countText}`;
  }

  return `第 ${pitchNumber} 球：${pitchResultText(result)}，${countText}`;
}

function choosePitchResult(
  batter: Player,
  pitcher: Player,
  balls: number,
  strikes: number,
  rng: Rng,
  fatigue = 0,
  offenseStyle: TeamStrategy["offenseStyle"] = "balanced",
): PitchResult {
  const contactStyle = offenseStyle === "contact";
  const powerStyle = offenseStyle === "power";
  const ballChance = clamp(
    0.36 + (contactStyle ? 0.004 : 0) + (batter.eye - pitcher.control) * 0.0022 + fatigue * 0.045,
    0.22,
    0.58,
  );
  const whiffChance = clamp(
    0.12 +
      (contactStyle ? -0.014 : powerStyle ? 0.014 : 0) +
      (pitcher.stuff - batter.contact) * 0.0024 -
      fatigue * 0.035,
    0.035,
    0.28,
  );
  const inPlayChance = clamp(
    0.19 +
      (contactStyle ? 0.012 : powerStyle ? -0.006 : 0) +
      (batter.contact - pitcher.stuff) * 0.0014 +
      (balls - strikes) * 0.018 +
      fatigue * 0.025,
    0.08,
    0.38,
  );
  const calledStrikeChance = clamp(
    0.18 + (pitcher.control - batter.eye) * 0.0015,
    0.08,
    0.3,
  );
  const foulChance = clamp(1 - ballChance - whiffChance - inPlayChance - calledStrikeChance, 0.08, 0.3);
  const total = ballChance + whiffChance + inPlayChance + calledStrikeChance + foulChance;
  const roll = rng.next() * total;

  if (roll < ballChance) {
    return "ball";
  }

  if (roll < ballChance + whiffChance) {
    return "swingingStrike";
  }

  if (roll < ballChance + whiffChance + inPlayChance) {
    return "ballInPlay";
  }

  if (roll < ballChance + whiffChance + inPlayChance + calledStrikeChance) {
    return "calledStrike";
  }

  return "foul";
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
}

function applyRunsToScoringPlayers(
  scoredPlayers: BaseRunnerState[],
  offenseBatterStats: Map<string, BatterGameStats>,
): void {
  for (const scoredPlayer of scoredPlayers) {
    const stats = offenseBatterStats.get(scoredPlayer.runner.id);

    if (stats) {
      stats.R += 1;
    }
  }
}

function chargeRunsToResponsiblePitchers(
  scoredRunners: BaseRunnerState[],
  pitchingState: PitchingTeamState,
): number {
  let currentPitcherRuns = 0;

  for (const scoredRunner of scoredRunners) {
    const appearance = pitchingState.appearances.find(
      (candidate) => candidate.pitcher.id === scoredRunner.responsiblePitcherId,
    );

    if (!appearance) {
      continue;
    }

    appearance.stats.R += 1;
    appearance.stats.ER += 1;

    if (appearance.pitcher.id === pitchingState.current.pitcher.id) {
      currentPitcherRuns += 1;
    }
  }

  return currentPitcherRuns;
}

function simulateHalfInning(context: HalfContext): number {
  let outs = 0;
  let bases = emptyBases();
  const scoringLine = context.half === "top" ? context.awayLine : context.homeLine;
  const halfEvents: GameEvent[] = [];
  const initialScore = getScore(context.awayLine, context.homeLine);
  const markerSnapshot = basesSnapshot(bases);

  halfEvents.push({
    id: `${context.inning}-${context.half}-start`,
    type: "inningStart",
    inningNumber: context.inning,
    topOrBottom: context.half,
    battingTeamId: context.offense.id,
    pitchingTeamId: context.defense.id,
    description: `${inningLabel(context.inning, context.half)}開始，${context.offense.name}進攻`,
    basesBefore: markerSnapshot,
    basesAfter: markerSnapshot,
    outsBefore: outs,
    outsAfter: outs,
    scoreBefore: sameScore(initialScore),
    scoreAfter: sameScore(initialScore),
  });

  while (outs < 3) {
    maybeChangePitcher(context, outs, bases, halfEvents);

    const batter = getLineupPlayer(context.offense, context.nextBatterIndex);
    const batterStats = context.batterStats.get(batter.id);
    const pitcherAppearance = context.pitchingState.current;
    const pitcher = pitcherAppearance.pitcher;
    const pitcherStats = pitcherAppearance.stats;

    if (!batterStats) {
      throw new Error(`Missing batter stats for ${batter.id}`);
    }

    let balls = 0;
    let strikes = 0;
    let pitchNumber = 1;
    let result: PlateAppearanceResult | null = null;
    const plateAppearanceStartBases = cloneBases(bases);
    const plateAppearanceStartOuts = outs;
    const scoreBeforePlateAppearance = getScore(context.awayLine, context.homeLine);
    const pendingPitchEvents: GameEvent[] = [];

    while (!result) {
      const fatigue = fatigueLevel(pitcherAppearance);
      const ballsBefore = balls;
      const strikesBefore = strikes;
      let pitchResult = choosePitchResult(
        batter,
        pitcher,
        balls,
        strikes,
        context.rng,
        fatigue,
        context.offenseStrategy.offenseStyle,
      );
      pitcherAppearance.pitches += 1;
      pitcherStats.pitches += 1;

      if (pitchResult === "ball") {
        balls += 1;
        pitcherStats.balls += 1;
        if (balls >= 4) {
          result = "walk";
        }
      } else if (pitchResult === "calledStrike" || pitchResult === "swingingStrike") {
        pitcherStats.strikes += 1;
        strikes += 1;
        if (strikes >= 3) {
          result = "strikeout";
        }
      } else if (pitchResult === "foul") {
        pitcherStats.strikes += 1;
        if (strikes < 2) {
          strikes += 1;
        }
      } else {
        pitcherStats.strikes += 1;
        result = chooseBallInPlayOutcome(
          batter,
          pitcher,
          context.rng,
          fatigue,
          context.offenseStrategy.offenseStyle,
        );
      }

      if (!result && pitchNumber >= 10) {
        pitchResult = "ballInPlay";
        result = chooseBallInPlayOutcome(
          batter,
          pitcher,
          context.rng,
          fatigue,
          context.offenseStrategy.offenseStyle,
        );
      }

      pendingPitchEvents.push({
        id: `${context.inning}-${context.half}-${context.playByPlay.length + 1}-p${pitchNumber}`,
        type: "pitch",
        inningNumber: context.inning,
        topOrBottom: context.half,
        battingTeamId: context.offense.id,
        pitchingTeamId: context.defense.id,
        batterId: batter.id,
        batterName: batter.name,
        pitcherId: pitcher.id,
        pitcherName: pitcher.name,
        pitchNumberInPlateAppearance: pitchNumber,
        ballsBefore,
        strikesBefore,
        ballsAfter: balls,
        strikesAfter: strikes,
        result: pitchResult,
        plateAppearanceResult: result ?? undefined,
        description: `${batter.name} 面對 ${pitcher.name}，${pitchDescription(
          pitchNumber,
          pitchResult,
          balls,
          strikes,
          result ?? undefined,
        )}`,
        basesBefore: basesSnapshot(plateAppearanceStartBases),
        basesAfter: basesSnapshot(plateAppearanceStartBases),
        outsBefore: plateAppearanceStartOuts,
        outsAfter: plateAppearanceStartOuts,
        scoreBefore: sameScore(scoreBeforePlateAppearance),
        scoreAfter: sameScore(scoreBeforePlateAppearance),
      });

      pitchNumber += 1;
    }

    const advancement = applyBaserunning(
      result,
      bases,
      batter,
      pitcherAppearance,
      context.defense,
      context.rng,
      context.offenseStrategy,
    );
    const runsScored = advancement.scored.length;
    const basesBeforeResult = basesSnapshot(bases);
    const outsBeforeResult = outs;
    const scoreBeforeResult = getScore(context.awayLine, context.homeLine);

    if (outResults.includes(result)) {
      outs += 1;
      pitcherStats.outsPitched += 1;
    } else {
      bases = advancement.bases;
    }

    if (runsScored > 0) {
      addRuns(scoringLine, context.inning, runsScored);
      applyRunsToScoringPlayers(advancement.scored, context.batterStats);
    }

    const runsChargedToCurrentPitcher = chargeRunsToResponsiblePitchers(advancement.scored, context.pitchingState);

    updateStatsForPlateAppearance(
      result,
      batterStats,
      pitcherStats,
      runsScored,
    );

    pitcherAppearance.battersFaced += 1;
    pitcherAppearance.runsAllowedThisAppearance += runsChargedToCurrentPitcher;

    if (hitResults.includes(result) || result === "walk") {
      pitcherAppearance.baserunnersThisAppearance += 1;
    }

    if (hitResults.includes(result)) {
      scoringLine.hits += 1;
    }

    const score = getScore(context.awayLine, context.homeLine);
    const basesAfterResult = basesSnapshot(bases);
    const finalPitch = pendingPitchEvents[pendingPitchEvents.length - 1];

    if (finalPitch?.type === "pitch") {
      finalPitch.basesAfter = basesAfterResult;
      finalPitch.outsAfter = outs;
      finalPitch.scoreAfter = sameScore(score);
      finalPitch.description = `${batter.name} 面對 ${pitcher.name}，${pitchDescription(
        finalPitch.pitchNumberInPlateAppearance,
        finalPitch.result,
        finalPitch.ballsAfter,
        finalPitch.strikesAfter,
        result,
        runsScored,
      )}`;
    }

    halfEvents.push(...pendingPitchEvents);
    halfEvents.push({
      id: `${context.inning}-${context.half}-${context.playByPlay.length + 1}-pa`,
      type: "plateAppearanceResult",
      inningNumber: context.inning,
      topOrBottom: context.half,
      battingTeamId: context.offense.id,
      pitchingTeamId: context.defense.id,
      batterId: batter.id,
      batterName: batter.name,
      pitcherId: pitcher.id,
      pitcherName: pitcher.name,
      result,
      runsScored,
      description: `${batter.name}${resultText(result, runsScored)}，${runsText(runsScored)}`,
      basesBefore: basesBeforeResult,
      basesAfter: basesAfterResult,
      outsBefore: outsBeforeResult,
      outsAfter: outs,
      scoreBefore: sameScore(scoreBeforeResult),
      scoreAfter: sameScore(score),
    });

    for (const [runIndex, scoredPlayer] of advancement.scored.entries()) {
      const runScoreBefore =
        runIndex === 0
          ? sameScore(scoreBeforeResult)
          : scoreAfterScoredRun(scoreBeforeResult, context.half, runIndex - 1);
      const runScoreAfter = scoreAfterScoredRun(scoreBeforeResult, context.half, runIndex);

      halfEvents.push({
        id: `${context.inning}-${context.half}-${context.playByPlay.length + 1}-run-${scoredPlayer.runner.id}`,
        type: "runScored",
        inningNumber: context.inning,
        topOrBottom: context.half,
        battingTeamId: context.offense.id,
        pitchingTeamId: context.defense.id,
        runnerId: scoredPlayer.runner.id,
        runnerName: scoredPlayer.runner.name,
        responsiblePitcherId: scoredPlayer.responsiblePitcherId,
        responsiblePitcherName: scoredPlayer.responsiblePitcherName,
        responsiblePitcherTeamId: scoredPlayer.responsiblePitcherTeamId,
        description: `${scoredPlayer.runner.name} 回本壘得分`,
        basesBefore: basesBeforeResult,
        basesAfter: basesAfterResult,
        outsBefore: outsBeforeResult,
        outsAfter: outs,
        scoreBefore: runScoreBefore,
        scoreAfter: runScoreAfter,
      });
    }

    if (runsScored > 0) {
      halfEvents.push({
        id: `${context.inning}-${context.half}-${context.playByPlay.length + 1}-score`,
        type: "scoreUpdate",
        inningNumber: context.inning,
        topOrBottom: context.half,
        battingTeamId: context.offense.id,
        pitchingTeamId: context.defense.id,
        description: `目前比分：${context.awayLine.teamName} ${score.away}：${score.home} ${context.homeLine.teamName}`,
        basesBefore: basesBeforeResult,
        basesAfter: basesAfterResult,
        outsBefore: outsBeforeResult,
        outsAfter: outs,
        scoreBefore: sameScore(scoreBeforeResult),
        scoreAfter: sameScore(score),
      });
    }

    const log: PlayLog = {
      id: `${context.inning}-${context.half}-${context.playByPlay.length + 1}`,
      inning: context.inning,
      half: context.half,
      offenseTeamId: context.offense.id,
      defenseTeamId: context.defense.id,
      batterId: batter.id,
      pitcherId: pitcher.id,
      result,
      runsScored,
      awayScore: score.away,
      homeScore: score.home,
      text: `${inningLabel(context.inning, context.half)}，${context.offense.name}進攻。${batter.name}面對投手${pitcher.name}，${resultText(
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

  const finalScore = getScore(context.awayLine, context.homeLine);
  const finalBases = basesSnapshot(bases);
  halfEvents.push({
    id: `${context.inning}-${context.half}-end`,
    type: "inningEnd",
    inningNumber: context.inning,
    topOrBottom: context.half,
    battingTeamId: context.offense.id,
    pitchingTeamId: context.defense.id,
    description: `${inningLabel(context.inning, context.half)}結束，${context.offense.name}${runsText(
      scoringLine.innings[context.inning - 1] ?? 0,
    )}`,
    basesBefore: finalBases,
    basesAfter: finalBases,
    outsBefore: outs,
    outsAfter: outs,
    scoreBefore: sameScore(finalScore),
    scoreAfter: sameScore(finalScore),
  });

  context.halfInnings.push({
    inningNumber: context.inning,
    topOrBottom: context.half,
    battingTeamId: context.offense.id,
    pitchingTeamId: context.defense.id,
    events: halfEvents,
  });
  context.events.push(...halfEvents);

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

function pitchingDecisionAppearances(state: PitchingTeamState): PitchingDecisionAppearance[] {
  return state.appearances.map((appearance, index) => ({
    pitcherId: appearance.pitcher.id,
    teamId: state.team.id,
    position: appearance.pitcher.position as PitcherPosition,
    isStarter: index === 0,
    outsPitched: appearance.stats.outsPitched,
    enteredWithLead: appearance.enteredWithLead,
    leftWithLead: appearance.leftWithLead,
  }));
}

function applyPitchingDecisionsFromEvents(
  events: GameEvent[],
  awayState: PitchingTeamState,
  homeState: PitchingTeamState,
  awayLine: TeamGameLine,
  homeLine: TeamGameLine,
): void {
  const decisions = assignPitchingDecisions({
    events,
    awayTeamId: awayLine.teamId,
    homeTeamId: homeLine.teamId,
    finalScore: getScore(awayLine, homeLine),
    appearancesByTeam: {
      [awayLine.teamId]: pitchingDecisionAppearances(awayState),
      [homeLine.teamId]: pitchingDecisionAppearances(homeState),
    },
  });

  for (const appearance of [...awayState.appearances, ...homeState.appearances]) {
    appearance.stats.decision = decisions[appearance.pitcher.id] ?? "ND";
  }
}

function lineupIdentity(player: Player, team: Team): LineupPlayerIdentity {
  return {
    playerId: player.id,
    playerName: player.name,
    teamId: team.id,
  };
}

function createLineup(
  team: Team,
  startingPitcher: Player,
): { batters: LineupPlayerIdentity[]; startingPitcher: LineupPlayerIdentity } {
  return {
    batters: team.lineup.map((_, index) => lineupIdentity(getLineupPlayer(team, index), team)),
    startingPitcher: lineupIdentity(startingPitcher, team),
  };
}

function ensureInningSlots(line: TeamGameLine, innings: number): void {
  while (line.innings.length < innings) {
    line.innings.push(0);
  }
}

export function simulateGame(
  awayTeam: Team,
  homeTeam: Team,
  seed: number,
  options: SimulateGameOptions = {},
): GameResult {
  const awayRosterError = validateMajorRoster(awayTeam);
  const homeRosterError = validateMajorRoster(homeTeam);

  if (awayRosterError) {
    throw new Error(`${awayTeam.name} ${awayRosterError}`);
  }

  if (homeRosterError) {
    throw new Error(`${homeTeam.name} ${homeRosterError}`);
  }

  const rng = createRng(seed);
  const awayLine = createLine(awayTeam);
  const homeLine = createLine(homeTeam);
  const awayPitcher = getStarter(awayTeam);
  const homePitcher = getStarter(homeTeam);
  const awayBattingStats = createBatterStats(awayTeam);
  const homeBattingStats = createBatterStats(homeTeam);
  const awayPitchingState = createPitchingState(
    awayTeam,
    awayPitcher,
    1,
    "bottom",
    awayLine,
    homeLine,
    options.pitcherFatigue,
  );
  const homePitchingState = createPitchingState(
    homeTeam,
    homePitcher,
    1,
    "top",
    awayLine,
    homeLine,
    options.pitcherFatigue,
  );
  const awayBatterMap = new Map(awayBattingStats.map((stats) => [stats.playerId, stats]));
  const homeBatterMap = new Map(homeBattingStats.map((stats) => [stats.playerId, stats]));
  const playByPlay: PlayLog[] = [];
  const halfInnings: HalfInning[] = [];
  const events: GameEvent[] = [];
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
      pitchingState: homePitchingState,
      offenseStrategy: getTeamStrategy(awayTeam),
      batterStats: awayBatterMap,
      rng,
      nextBatterIndex: awayBatterIndex,
      awayLine,
      homeLine,
      playByPlay,
      halfInnings,
      events,
    });

    if (inning >= 9 && homeLine.runs > awayLine.runs) {
      break;
    }

    homeBatterIndex = simulateHalfInning({
      inning,
      half: "bottom",
      offense: homeTeam,
      defense: awayTeam,
      pitchingState: awayPitchingState,
      offenseStrategy: getTeamStrategy(homeTeam),
      batterStats: homeBatterMap,
      rng,
      nextBatterIndex: homeBatterIndex,
      awayLine,
      homeLine,
      playByPlay,
      halfInnings,
      events,
    });

    if (inning >= 9 && awayLine.runs !== homeLine.runs) {
      break;
    }

    inning += 1;
  }

  const isTie = awayLine.runs === homeLine.runs;
  const winnerTeamId = isTie ? null : awayLine.runs > homeLine.runs ? awayTeam.id : homeTeam.id;
  const inningsPlayed = Math.max(awayLine.innings.length, homeLine.innings.length);
  const battingStats = {
    [awayTeam.id]: awayBattingStats,
    [homeTeam.id]: homeBattingStats,
  };
  applyPitchingDecisionsFromEvents(events, awayPitchingState, homePitchingState, awayLine, homeLine);
  const awayPitchingStats = awayPitchingState.appearances.map((appearance) => appearance.stats);
  const homePitchingStats = homePitchingState.appearances.map((appearance) => appearance.stats);
  const pitchingStats = {
    [awayTeam.id]: awayPitchingStats,
    [homeTeam.id]: homePitchingStats,
  };

  return {
    id: `game-${seed}`,
    seed,
    awayTeamId: awayTeam.id,
    homeTeamId: homeTeam.id,
    awayTeamName: awayTeam.name,
    homeTeamName: homeTeam.name,
    winnerTeamId,
    isTie,
    inningsPlayed,
    innings: inningsPlayed,
    halfInnings,
    events,
    lineups: {
      away: createLineup(awayTeam, awayPitcher),
      home: createLineup(homeTeam, homePitcher),
    },
    finalScore: {
      away: awayLine.runs,
      home: homeLine.runs,
    },
    boxScore: {
      away: awayLine,
      home: homeLine,
    },
    playerStats: {
      batting: battingStats,
      pitching: pitchingStats,
    },
    lines: {
      away: awayLine,
      home: homeLine,
    },
    battingStats,
    pitchingStats,
    playByPlay,
  };
}
