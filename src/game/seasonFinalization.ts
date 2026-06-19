import type {
  AwardAttributeGain,
  DevelopmentAttribute,
  League,
  Player,
  PlayerBattingGameStats,
  PlayerPitchingGameStats,
  PlayerSeasonBattingStats,
  PlayerSeasonPitchingStats,
  SeasonAward,
  SeasonAwardId,
  SeasonSummary,
  Team,
} from "../types/baseball";
import { rebuildLineupAndPitchers } from "./rosterManagement";
import { calculateStandings, generateRegularSeasonSchedule } from "./schedule";
import {
  calculateBatterRates,
  calculatePitcherRates,
  formatAverage,
  formatDecimal,
} from "./seasonStatFormatters";

interface AwardCandidate<TStats> {
  player: Player;
  team: Team;
  stats: TStats;
  score: number;
}

export function finalizeCompletedSeason(league: League): League {
  if (!league.postseasonState?.championTeamId || league.postseasonState.status !== "complete") {
    return league;
  }

  if (
    league.seasonAwardsAppliedYear === league.seasonYear ||
    league.seasonSummaries.some((summary) => summary.seasonYear === league.seasonYear)
  ) {
    return league;
  }

  const awards = buildSeasonAwards(league);
  const teams = applyAwardGrowth(league.teams, awards);
  const championTeam = teams.find((team) => team.id === league.postseasonState?.championTeamId);
  const standings = calculateStandings({
    ...league,
    teams,
  });
  const summary: SeasonSummary = {
    seasonYear: league.seasonYear,
    championTeamId: championTeam?.id,
    championTeamName: championTeam?.name,
    firstHalfChampionTeamId: league.postseasonState.firstHalfChampionTeamId,
    secondHalfChampionTeamId: league.postseasonState.secondHalfChampionTeamId,
    annualStandings: standings.map((standing) => ({
      teamId: standing.teamId,
      teamName: standing.teamName,
      wins: standing.record.wins,
      losses: standing.record.losses,
      ties: standing.record.ties,
      winningPercentage: standing.winningPercentage,
      rank: standing.rank,
    })),
    awards,
    createdAt: new Date().toISOString(),
  };

  return {
    ...league,
    teams,
    seasonSummaries: [...league.seasonSummaries, summary],
    awardHistory: [...league.awardHistory, ...awards],
    seasonAwardsAppliedYear: league.seasonYear,
  };
}

export function startNextSeason(league: League): League {
  const finalizedLeague = finalizeCompletedSeason(league);
  const teams = finalizedLeague.teams.map((team) =>
    rebuildLineupAndPitchers({
      ...team,
      record: {
        wins: 0,
        losses: 0,
        ties: 0,
      },
      players: team.players.map((player) => ({
        ...player,
        rosterLockedUntilGame: undefined,
      })),
    }),
  );

  return {
    ...finalizedLeague,
    teams,
    gamesPlayed: 0,
    seasonYear: finalizedLeague.seasonYear + 1,
    seasonPhase: "regular",
    currentGameDay: 1,
    schedule: generateRegularSeasonSchedule(teams),
    postseasonPreview: undefined,
    postseasonState: undefined,
    gameRecords: [],
    playerSeasonStats: {
      batting: {},
      pitching: {},
    },
    minorLeagueSeasonStats: {
      batting: {},
      pitching: {},
    },
    pitcherFatigue: {},
    developmentLog: [],
    rosterTransactionLog: [],
  };
}

function buildSeasonAwards(league: League): SeasonAward[] {
  const regularBatting = aggregateBattingStats(league, "regular");
  const regularPitching = aggregatePitchingStats(league, "regular");
  const taiwanSeriesBatting = aggregateBattingStats(league, "postseason", "taiwanSeries");
  const taiwanSeriesPitching = aggregatePitchingStats(league, "postseason", "taiwanSeries");
  const postseasonBatting = aggregateBattingStats(league, "postseason");
  const postseasonPitching = aggregatePitchingStats(league, "postseason");
  const awards: Array<SeasonAward | null> = [
    buildAnnualMvp(league, regularBatting),
    buildBattingChampion(league, regularBatting),
    buildHomerunChampion(league, regularBatting),
    buildRbiChampion(league, regularBatting),
    buildBestPitcher(league, regularPitching),
    buildEraChampion(league, regularPitching),
    buildStrikeoutChampion(league, regularPitching),
    buildSavesChampion(league, regularPitching),
    buildTaiwanSeriesMvp(
      league,
      taiwanSeriesBatting.size > 0 ? taiwanSeriesBatting : postseasonBatting,
      taiwanSeriesPitching.size > 0 ? taiwanSeriesPitching : postseasonPitching,
    ),
  ];

  return awards.filter((award): award is SeasonAward => Boolean(award));
}

function buildAnnualMvp(
  league: League,
  battingStats: Map<string, PlayerSeasonBattingStats>,
): SeasonAward | null {
  const candidate = bestCandidate(
    league,
    [...battingStats.values()],
    (stats) => stats.PA >= 180,
    (stats) => stats.PA > 0,
    (stats) => {
      const rates = calculateBatterRates(stats);
      return stats.H * 0.5 + stats.HR * 4 + stats.RBI * 1.2 + stats.R + stats.BB * 0.8 + rates.OPS * 100;
    },
  );

  return candidate
    ? createAward(league, "annualMvp", "年度 MVP", candidate, batterKeyStats(candidate.stats), gainsForAward("annualMvp", candidate.player))
    : null;
}

function buildBattingChampion(
  league: League,
  battingStats: Map<string, PlayerSeasonBattingStats>,
): SeasonAward | null {
  const candidate = bestCandidate(
    league,
    [...battingStats.values()],
    (stats) => stats.PA >= 180,
    (stats) => stats.PA > 0,
    (stats) => calculateBatterRates(stats).AVG,
  );

  return candidate
    ? createAward(
        league,
        "battingChampion",
        "打擊王",
        candidate,
        `AVG ${formatAverage(calculateBatterRates(candidate.stats).AVG)} / PA ${candidate.stats.PA}`,
        gainsForAward("battingChampion", candidate.player),
      )
    : null;
}

function buildHomerunChampion(
  league: League,
  battingStats: Map<string, PlayerSeasonBattingStats>,
): SeasonAward | null {
  const candidate = bestCandidate(league, [...battingStats.values()], () => true, (stats) => stats.PA > 0, (stats) => stats.HR);

  return candidate
    ? createAward(league, "homerunChampion", "全壘打王", candidate, `HR ${candidate.stats.HR}`, gainsForAward("homerunChampion", candidate.player))
    : null;
}

function buildRbiChampion(
  league: League,
  battingStats: Map<string, PlayerSeasonBattingStats>,
): SeasonAward | null {
  const candidate = bestCandidate(league, [...battingStats.values()], () => true, (stats) => stats.PA > 0, (stats) => stats.RBI);

  return candidate
    ? createAward(league, "rbiChampion", "打點王", candidate, `RBI ${candidate.stats.RBI}`, gainsForAward("rbiChampion", candidate.player))
    : null;
}

function buildBestPitcher(
  league: League,
  pitchingStats: Map<string, PlayerSeasonPitchingStats>,
): SeasonAward | null {
  const candidate = bestCandidate(
    league,
    [...pitchingStats.values()],
    (stats) => stats.outsPitched >= 90,
    (stats) => stats.outsPitched > 0,
    (stats) => {
      const rates = calculatePitcherRates(stats);
      return (
        stats.outsPitched * 0.08 +
        stats.SO * 1.5 +
        stats.W * 8 +
        stats.SV * 4 +
        stats.HLD * 2 -
        rates.ERA * 8 -
        rates.WHIP * 12
      );
    },
  );

  return candidate
    ? createAward(league, "bestPitcher", "年度最佳投手", candidate, pitcherKeyStats(candidate.stats), gainsForAward("bestPitcher", candidate.player))
    : null;
}

function buildEraChampion(
  league: League,
  pitchingStats: Map<string, PlayerSeasonPitchingStats>,
): SeasonAward | null {
  const candidate = bestCandidate(
    league,
    [...pitchingStats.values()],
    (stats) => stats.outsPitched >= 180,
    (stats) => stats.outsPitched > 0,
    (stats) => -calculatePitcherRates(stats).ERA,
  );

  return candidate
    ? createAward(
        league,
        "eraChampion",
        "防禦率王",
        candidate,
        `ERA ${formatDecimal(calculatePitcherRates(candidate.stats).ERA, 2)} / IP ${formatDecimal(candidate.stats.outsPitched / 3, 1)}`,
        gainsForAward("eraChampion", candidate.player),
      )
    : null;
}

function buildStrikeoutChampion(
  league: League,
  pitchingStats: Map<string, PlayerSeasonPitchingStats>,
): SeasonAward | null {
  const candidate = bestCandidate(league, [...pitchingStats.values()], () => true, (stats) => stats.outsPitched > 0, (stats) => stats.SO);

  return candidate
    ? createAward(league, "strikeoutChampion", "三振王", candidate, `SO ${candidate.stats.SO}`, gainsForAward("strikeoutChampion", candidate.player))
    : null;
}

function buildSavesChampion(
  league: League,
  pitchingStats: Map<string, PlayerSeasonPitchingStats>,
): SeasonAward | null {
  const candidate = bestCandidate(league, [...pitchingStats.values()], () => true, (stats) => stats.outsPitched > 0, (stats) => stats.SV);

  return candidate
    ? createAward(league, "savesChampion", "救援王", candidate, `SV ${candidate.stats.SV}`, gainsForAward("savesChampion", candidate.player))
    : null;
}

function buildTaiwanSeriesMvp(
  league: League,
  battingStats: Map<string, PlayerSeasonBattingStats>,
  pitchingStats: Map<string, PlayerSeasonPitchingStats>,
): SeasonAward | null {
  const championTeamId = league.postseasonState?.championTeamId;

  if (!championTeamId) {
    return null;
  }

  const batterCandidate = bestCandidate(
    league,
    [...battingStats.values()].filter((stats) => stats.teamId === championTeamId),
    () => true,
    (stats) => stats.PA > 0,
    (stats) => {
      const rates = calculateBatterRates(stats);
      return stats.H + stats.HR * 4 + stats.RBI + stats.R + rates.OPS * 50;
    },
  );
  const pitcherCandidate = bestCandidate(
    league,
    [...pitchingStats.values()].filter((stats) => stats.teamId === championTeamId),
    () => true,
    (stats) => stats.outsPitched > 0,
    (stats) => {
      const rates = calculatePitcherRates(stats);
      return stats.outsPitched * 0.35 + stats.SO * 2 + stats.W * 8 + stats.SV * 5 + stats.HLD * 2 - stats.ER * 4 - stats.BB - stats.H * 0.8 - rates.WHIP * 2;
    },
  );
  if (batterCandidate && (!pitcherCandidate || batterCandidate.score >= pitcherCandidate.score)) {
    return createAward(
      league,
      "taiwanSeriesMvp",
      "總冠軍賽 MVP",
      batterCandidate,
      batterKeyStats(batterCandidate.stats),
      gainsForAward("taiwanSeriesMvp", batterCandidate.player),
    );
  }

  if (pitcherCandidate) {
    return createAward(
      league,
      "taiwanSeriesMvp",
      "總冠軍賽 MVP",
      pitcherCandidate,
      pitcherKeyStats(pitcherCandidate.stats),
      gainsForAward("taiwanSeriesMvp", pitcherCandidate.player),
    );
  }

  return null;
}

function bestCandidate<TStats extends { playerId: string; teamId: string }>(
  league: League,
  statsRows: TStats[],
  primaryFilter: (stats: TStats) => boolean,
  fallbackFilter: (stats: TStats) => boolean,
  score: (stats: TStats) => number,
): AwardCandidate<TStats> | null {
  const primary = statsRows.filter(primaryFilter);
  const rows = primary.length > 0 ? primary : statsRows.filter(fallbackFilter);
  let best: AwardCandidate<TStats> | null = null;

  for (const stats of rows) {
    const player = findPlayer(league, stats.playerId);
    const team = league.teams.find((candidate) => candidate.id === stats.teamId);

    if (!player || !team) {
      continue;
    }

    const candidate = {
      player,
      team,
      stats,
      score: score(stats),
    };

    if (!best || candidate.score > best.score) {
      best = candidate;
    }
  }

  return best;
}

function createAward<TStats extends { playerId: string; teamId: string }>(
  league: League,
  awardId: SeasonAwardId,
  awardName: string,
  candidate: AwardCandidate<TStats>,
  keyStats: string,
  attributeGains: AwardAttributeGain[],
): SeasonAward {
  return {
    id: `season-${league.seasonYear}-${awardId}`,
    seasonYear: league.seasonYear,
    awardId,
    awardName,
    playerId: candidate.player.id,
    playerName: candidate.player.name,
    teamId: candidate.team.id,
    teamName: candidate.team.name,
    keyStats,
    attributeGains,
  };
}

function gainsForAward(awardId: SeasonAwardId, player: Player): AwardAttributeGain[] {
  const batterMvp = gains({ contact: 1, power: 1, eye: 1 });
  const pitcherMvp = gains({ stuff: 1, control: 1, movement: 1 });

  if (awardId === "annualMvp") {
    return player.role === "pitcher" ? pitcherMvp : batterMvp;
  }

  if (awardId === "battingChampion") {
    return gains({ contact: 1, eye: 1 });
  }

  if (awardId === "homerunChampion") {
    return gains({ power: 2 });
  }

  if (awardId === "rbiChampion") {
    return gains({ power: 1, contact: 1 });
  }

  if (awardId === "bestPitcher") {
    return pitcherMvp;
  }

  if (awardId === "eraChampion") {
    return gains({ control: 1, movement: 1 });
  }

  if (awardId === "strikeoutChampion") {
    return gains({ stuff: 2 });
  }

  if (awardId === "savesChampion") {
    return gains({ stuff: 1, control: 1 });
  }

  return player.role === "pitcher" ? gains({ stuff: 1, control: 1 }) : gains({ contact: 1, power: 1 });
}

function gains(values: Partial<Record<DevelopmentAttribute, number>>): AwardAttributeGain[] {
  return Object.entries(values).map(([attribute, amount]) => ({
    attribute: attribute as DevelopmentAttribute,
    amount: amount ?? 0,
  }));
}

function applyAwardGrowth(teams: Team[], awards: SeasonAward[]): Team[] {
  const gainsByPlayer = new Map<string, AwardAttributeGain[]>();

  for (const award of awards) {
    gainsByPlayer.set(award.playerId, [...(gainsByPlayer.get(award.playerId) ?? []), ...award.attributeGains]);
  }

  return teams.map((team) => ({
    ...team,
    players: team.players.map((player) => {
      const playerGains = gainsByPlayer.get(player.id);

      if (!playerGains) {
        return player;
      }

      const updatedPlayer = { ...player };

      for (const gain of playerGains) {
        updatedPlayer[gain.attribute] += gain.amount;
      }

      return updatedPlayer;
    }),
  }));
}

function aggregateBattingStats(
  league: League,
  gameType: "regular" | "postseason",
  postseasonRound?: "challenge" | "taiwanSeries",
): Map<string, PlayerSeasonBattingStats> {
  const rows = new Map<string, PlayerSeasonBattingStats>();

  for (const record of league.gameRecords) {
    if ((record.gameType ?? "regular") !== gameType) {
      continue;
    }

    if (postseasonRound && record.postseasonRound !== postseasonRound) {
      continue;
    }

    for (const gameStats of record.battingStats) {
      const row = rows.get(gameStats.playerId) ?? createBattingAggregate(gameStats);

      if (gameStats.PA > 0) {
        row.G += 1;
      }

      row.PA += gameStats.PA;
      row.AB += gameStats.AB;
      row.H += gameStats.H;
      row.single += gameStats.single;
      row.double += gameStats.double;
      row.triple += gameStats.triple;
      row.HR += gameStats.HR;
      row.RBI += gameStats.RBI;
      row.R += gameStats.R;
      row.BB += gameStats.BB;
      row.SO += gameStats.SO;
      row.SB += gameStats.SB;
      row.CS += gameStats.CS;
      rows.set(gameStats.playerId, row);
    }
  }

  return rows;
}

function aggregatePitchingStats(
  league: League,
  gameType: "regular" | "postseason",
  postseasonRound?: "challenge" | "taiwanSeries",
): Map<string, PlayerSeasonPitchingStats> {
  const rows = new Map<string, PlayerSeasonPitchingStats>();

  for (const record of league.gameRecords) {
    if ((record.gameType ?? "regular") !== gameType) {
      continue;
    }

    if (postseasonRound && record.postseasonRound !== postseasonRound) {
      continue;
    }

    for (const gameStats of record.pitchingStats) {
      const row = rows.get(gameStats.playerId) ?? createPitchingAggregate(gameStats);

      if (gameStats.outsPitched > 0 || gameStats.pitches > 0) {
        row.G += 1;
      }

      if (gameStats.isStarter) {
        row.GS += 1;
      }

      row.W += gameStats.W;
      row.L += gameStats.L;
      row.ND += gameStats.ND;
      row.SV += gameStats.SV;
      row.HLD += gameStats.HLD;
      row.outsPitched += gameStats.outsPitched;
      row.pitches += gameStats.pitches;
      row.strikes += gameStats.strikes;
      row.balls += gameStats.balls;
      row.H += gameStats.H;
      row.R += gameStats.R;
      row.ER += gameStats.ER;
      row.BB += gameStats.BB;
      row.SO += gameStats.SO;
      row.HR += gameStats.HR;
      rows.set(gameStats.playerId, row);
    }
  }

  return rows;
}

function createBattingAggregate(gameStats: PlayerBattingGameStats): PlayerSeasonBattingStats {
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

function createPitchingAggregate(gameStats: PlayerPitchingGameStats): PlayerSeasonPitchingStats {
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

function batterKeyStats(stats: PlayerSeasonBattingStats): string {
  const rates = calculateBatterRates(stats);
  return `AVG ${formatAverage(rates.AVG)} / OPS ${formatAverage(rates.OPS)} / HR ${stats.HR} / RBI ${stats.RBI}`;
}

function pitcherKeyStats(stats: PlayerSeasonPitchingStats): string {
  const rates = calculatePitcherRates(stats);
  return `ERA ${formatDecimal(rates.ERA, 2)} / WHIP ${formatDecimal(rates.WHIP, 2)} / SO ${stats.SO} / SV ${stats.SV}`;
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
