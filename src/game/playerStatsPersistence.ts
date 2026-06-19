import type {
  GameType,
  GameEvent,
  GameResult,
  League,
  LineupPlayerIdentity,
  PlayerBaserunningGameStats,
  PlayerBattingGameStats,
  PlayerPitchingGameStats,
  PlayerSeasonBattingStats,
  PlayerSeasonPitchingStats,
  PlayedGameRecord,
  PostseasonRound,
} from "../types/baseball";

const hitResults = new Set(["single", "double", "triple", "homerun"]);
const atBatResults = new Set([
  "single",
  "double",
  "triple",
  "homerun",
  "strikeout",
  "groundout",
  "flyout",
]);

export function buildPlayedGameRecord(
  result: GameResult,
  playedAt = new Date().toISOString(),
  meta: {
    gameType?: GameType;
    postseasonRound?: PostseasonRound;
    postseasonSeriesId?: string;
    postseasonGameId?: string;
  } = {},
): PlayedGameRecord {
  const battingRows = new Map<string, PlayerBattingGameStats>();
  const baserunningRows = new Map<string, PlayerBaserunningGameStats>();
  const pitchingRows = new Map<string, PlayerPitchingGameStats>();

  seedBatters(result.lineups.away.batters, result, playedAt, battingRows, baserunningRows);
  seedBatters(result.lineups.home.batters, result, playedAt, battingRows, baserunningRows);
  seedPitcher(result.lineups.away.startingPitcher, result, playedAt, pitchingRows, true);
  seedPitcher(result.lineups.home.startingPitcher, result, playedAt, pitchingRows, true);

  for (const event of result.events) {
    if (event.type === "pitch") {
      const row = getPitchingRow(
        pitchingRows,
        {
          playerId: event.pitcherId,
          playerName: event.pitcherName,
          teamId: event.pitchingTeamId,
        },
        result,
        playedAt,
        false,
      );

      row.pitches += 1;

      if (event.result === "ball") {
        row.balls += 1;
      } else {
        row.strikes += 1;
      }
    }

    if (event.type === "plateAppearanceResult") {
      const battingRow = getBattingRow(
        battingRows,
        {
          playerId: event.batterId,
          playerName: event.batterName,
          teamId: event.battingTeamId,
        },
        result,
        playedAt,
      );
      const pitchingRow = getPitchingRow(
        pitchingRows,
        {
          playerId: event.pitcherId,
          playerName: event.pitcherName,
          teamId: event.pitchingTeamId,
        },
        result,
        playedAt,
        false,
      );

      battingRow.PA += 1;

      if (atBatResults.has(event.result)) {
        battingRow.AB += 1;
      }

      if (hitResults.has(event.result)) {
        battingRow.H += 1;
        pitchingRow.H += 1;
      }

      if (event.result === "single") {
        battingRow.single += 1;
      } else if (event.result === "double") {
        battingRow.double += 1;
      } else if (event.result === "triple") {
        battingRow.triple += 1;
      } else if (event.result === "homerun") {
        battingRow.HR += 1;
        pitchingRow.HR += 1;
      } else if (event.result === "walk") {
        battingRow.BB += 1;
        pitchingRow.BB += 1;
      } else if (event.result === "strikeout") {
        battingRow.SO += 1;
        pitchingRow.SO += 1;
      }

      battingRow.RBI += event.runsScored;
      pitchingRow.outsPitched += Math.max(0, event.outsAfter - event.outsBefore);
    }

    if (event.type === "runScored") {
      const battingRow = getBattingRow(
        battingRows,
        {
          playerId: event.runnerId,
          playerName: event.runnerName,
          teamId: event.battingTeamId,
        },
        result,
        playedAt,
      );
      const baserunningRow = getBaserunningRow(
        baserunningRows,
        {
          playerId: event.runnerId,
          playerName: event.runnerName,
          teamId: event.battingTeamId,
        },
        result,
        playedAt,
      );

      battingRow.R += 1;
      baserunningRow.R += 1;

      const responsiblePitchingRow = getPitchingRow(
        pitchingRows,
        {
          playerId: event.responsiblePitcherId,
          playerName: event.responsiblePitcherName,
          teamId: event.responsiblePitcherTeamId,
        },
        result,
        playedAt,
        false,
      );

      responsiblePitchingRow.R += 1;
      responsiblePitchingRow.ER += 1;
    }
  }

  for (const row of battingRows.values()) {
    applyBattingRates(row);
  }

  for (const row of pitchingRows.values()) {
    applyPitchingRatesAndDecision(row, result);
  }

  return {
    gameId: result.id,
    gameType: meta.gameType ?? "regular",
    postseasonRound: meta.postseasonRound,
    postseasonSeriesId: meta.postseasonSeriesId,
    postseasonGameId: meta.postseasonGameId,
    playedAt,
    awayTeamId: result.awayTeamId,
    homeTeamId: result.homeTeamId,
    awayTeamName: result.awayTeamName,
    homeTeamName: result.homeTeamName,
    finalScore: result.finalScore,
    winnerTeamId: result.winnerTeamId,
    isTie: result.isTie,
    inningsPlayed: result.inningsPlayed,
    battingStats: [...battingRows.values()],
    pitchingStats: [...pitchingRows.values()],
    baserunningStats: [...baserunningRows.values()],
  };
}

export function applyGameRecordToSeasonStats(league: League, record: PlayedGameRecord): League {
  const batting = { ...league.playerSeasonStats.batting };
  const pitching = { ...league.playerSeasonStats.pitching };
  const careerRegularBatting = { ...(league.careerRegularStats?.batting ?? {}) };
  const careerRegularPitching = { ...(league.careerRegularStats?.pitching ?? {}) };
  const careerPostseasonBatting = { ...(league.careerPostseasonStats?.batting ?? {}) };
  const careerPostseasonPitching = { ...(league.careerPostseasonStats?.pitching ?? {}) };
  const careerBatting = record.gameType === "postseason" ? careerPostseasonBatting : careerRegularBatting;
  const careerPitching = record.gameType === "postseason" ? careerPostseasonPitching : careerRegularPitching;

  for (const gameStats of record.battingStats) {
    const seasonStats = batting[gameStats.playerId] ?? createSeasonBattingStats(gameStats);
    const careerStats = careerBatting[gameStats.playerId] ?? createSeasonBattingStats(gameStats);

    if (gameStats.PA > 0) {
      seasonStats.G += 1;
      careerStats.G += 1;
    }

    addBattingTotals(seasonStats, gameStats);
    addBattingTotals(careerStats, gameStats);
    batting[gameStats.playerId] = seasonStats;
    careerBatting[gameStats.playerId] = careerStats;
  }

  for (const gameStats of record.pitchingStats) {
    const seasonStats = pitching[gameStats.playerId] ?? createSeasonPitchingStats(gameStats);
    const careerStats = careerPitching[gameStats.playerId] ?? createSeasonPitchingStats(gameStats);

    if (gameStats.outsPitched > 0 || gameStats.pitches > 0) {
      seasonStats.G += 1;
      careerStats.G += 1;
    }

    if (gameStats.isStarter) {
      seasonStats.GS += 1;
      careerStats.GS += 1;
    }

    addPitchingTotals(seasonStats, gameStats);
    addPitchingTotals(careerStats, gameStats);
    pitching[gameStats.playerId] = seasonStats;
    careerPitching[gameStats.playerId] = careerStats;
  }

  return {
    ...league,
    gameRecords: [...league.gameRecords, record],
    playerSeasonStats: {
      batting,
      pitching,
    },
    careerRegularStats: {
      batting: careerRegularBatting,
      pitching: careerRegularPitching,
    },
    careerPostseasonStats: {
      batting: careerPostseasonBatting,
      pitching: careerPostseasonPitching,
    },
  };
}

function addBattingTotals(
  seasonStats: PlayerSeasonBattingStats,
  gameStats: PlayerBattingGameStats,
): void {
  seasonStats.PA += gameStats.PA;
  seasonStats.AB += gameStats.AB;
  seasonStats.H += gameStats.H;
  seasonStats.single += gameStats.single;
  seasonStats.double += gameStats.double;
  seasonStats.triple += gameStats.triple;
  seasonStats.HR += gameStats.HR;
  seasonStats.RBI += gameStats.RBI;
  seasonStats.R += gameStats.R;
  seasonStats.BB += gameStats.BB;
  seasonStats.SO += gameStats.SO;
  seasonStats.SB += gameStats.SB;
  seasonStats.CS += gameStats.CS;
}

function addPitchingTotals(
  seasonStats: PlayerSeasonPitchingStats,
  gameStats: PlayerPitchingGameStats,
): void {
  seasonStats.W += gameStats.W;
  seasonStats.L += gameStats.L;
  seasonStats.ND += gameStats.ND;
  seasonStats.SV = (seasonStats.SV ?? 0) + gameStats.SV;
  seasonStats.HLD = (seasonStats.HLD ?? 0) + gameStats.HLD;
  seasonStats.outsPitched += gameStats.outsPitched;
  seasonStats.pitches += gameStats.pitches;
  seasonStats.strikes += gameStats.strikes;
  seasonStats.balls += gameStats.balls;
  seasonStats.H += gameStats.H;
  seasonStats.R += gameStats.R;
  seasonStats.ER += gameStats.ER;
  seasonStats.BB += gameStats.BB;
  seasonStats.SO += gameStats.SO;
  seasonStats.HR += gameStats.HR;
}

export function battingAverage(H: number, AB: number): number {
  return safeDivide(H, AB);
}

export function onBasePercentage(H: number, BB: number, AB: number): number {
  return safeDivide(H + BB, AB + BB);
}

export function sluggingPercentage(
  singles: number,
  doubles: number,
  triples: number,
  homeruns: number,
  AB: number,
): number {
  return safeDivide(singles + doubles * 2 + triples * 3 + homeruns * 4, AB);
}

export function earnedRunAverage(ER: number, outsPitched: number): number {
  return outsPitched === 0 ? 0 : (ER * 27) / outsPitched;
}

export function whip(BB: number, H: number, outsPitched: number): number {
  return outsPitched === 0 ? 0 : (BB + H) / (outsPitched / 3);
}

function seedBatters(
  batters: LineupPlayerIdentity[],
  result: GameResult,
  playedAt: string,
  battingRows: Map<string, PlayerBattingGameStats>,
  baserunningRows: Map<string, PlayerBaserunningGameStats>,
): void {
  batters.forEach((batter, index) => {
    getBattingRow(battingRows, batter, result, playedAt).battingOrder = index + 1;
    getBaserunningRow(baserunningRows, batter, result, playedAt);
  });
}

function seedPitcher(
  pitcher: LineupPlayerIdentity,
  result: GameResult,
  playedAt: string,
  rows: Map<string, PlayerPitchingGameStats>,
  isStarter: boolean,
): void {
  getPitchingRow(rows, pitcher, result, playedAt, isStarter);
}

function getBattingRow(
  rows: Map<string, PlayerBattingGameStats>,
  player: LineupPlayerIdentity,
  result: GameResult,
  playedAt: string,
): PlayerBattingGameStats {
  const existing = rows.get(player.playerId);

  if (existing) {
    return existing;
  }

  const row: PlayerBattingGameStats = {
    gameId: result.id,
    teamId: player.teamId,
    opponentTeamId: opponentTeamId(player.teamId, result),
    playerId: player.playerId,
    playerName: player.playerName,
    playedAt,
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
    AVG: 0,
    OBP: 0,
    SLG: 0,
    OPS: 0,
  };
  rows.set(player.playerId, row);
  return row;
}

function getBaserunningRow(
  rows: Map<string, PlayerBaserunningGameStats>,
  player: LineupPlayerIdentity,
  result: GameResult,
  playedAt: string,
): PlayerBaserunningGameStats {
  const existing = rows.get(player.playerId);

  if (existing) {
    return existing;
  }

  const row: PlayerBaserunningGameStats = {
    gameId: result.id,
    teamId: player.teamId,
    opponentTeamId: opponentTeamId(player.teamId, result),
    playerId: player.playerId,
    playerName: player.playerName,
    playedAt,
    R: 0,
    SB: 0,
    CS: 0,
  };
  rows.set(player.playerId, row);
  return row;
}

function getPitchingRow(
  rows: Map<string, PlayerPitchingGameStats>,
  player: LineupPlayerIdentity,
  result: GameResult,
  playedAt: string,
  isStarter: boolean,
): PlayerPitchingGameStats {
  const existing = rows.get(player.playerId);

  if (existing) {
    existing.isStarter = existing.isStarter || isStarter;
    return existing;
  }

  const row: PlayerPitchingGameStats = {
    gameId: result.id,
    teamId: player.teamId,
    opponentTeamId: opponentTeamId(player.teamId, result),
    playerId: player.playerId,
    playerName: player.playerName,
    playedAt,
    isStarter,
    decision: "ND",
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
    ERA: 0,
    WHIP: 0,
  };
  rows.set(player.playerId, row);
  return row;
}

function applyBattingRates(row: PlayerBattingGameStats): void {
  row.AVG = battingAverage(row.H, row.AB);
  row.OBP = onBasePercentage(row.H, row.BB, row.AB);
  row.SLG = sluggingPercentage(row.single, row.double, row.triple, row.HR, row.AB);
  row.OPS = row.OBP + row.SLG;
}

function applyPitchingRatesAndDecision(row: PlayerPitchingGameStats, result: GameResult): void {
  row.ERA = earnedRunAverage(row.ER, row.outsPitched);
  row.WHIP = whip(row.BB, row.H, row.outsPitched);
  const resultRow = result.pitchingStats[row.teamId]?.find((stats) => stats.playerId === row.playerId);
  const decision = resultRow?.decision ?? "ND";

  row.decision = decision;

  if (decision === "W") {
    row.W = 1;
  } else if (decision === "L") {
    row.L = 1;
  } else if (decision === "SV") {
    row.SV = 1;
  } else if (decision === "HLD") {
    row.HLD = 1;
  } else {
    row.ND = 1;
  }
}

function createSeasonBattingStats(gameStats: PlayerBattingGameStats): PlayerSeasonBattingStats {
  return {
    playerId: gameStats.playerId,
    playerName: gameStats.playerName,
    teamId: gameStats.teamId,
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
}

function createSeasonPitchingStats(gameStats: PlayerPitchingGameStats): PlayerSeasonPitchingStats {
  return {
    playerId: gameStats.playerId,
    playerName: gameStats.playerName,
    teamId: gameStats.teamId,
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
}

function opponentTeamId(teamId: string, result: GameResult): string {
  return teamId === result.awayTeamId ? result.homeTeamId : result.awayTeamId;
}

function safeDivide(numerator: number, denominator: number): number {
  return denominator === 0 ? 0 : numerator / denominator;
}
