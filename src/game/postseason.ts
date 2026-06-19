import type {
  GameResult,
  League,
  PlayedGameBundle,
  PostseasonGame,
  PostseasonRound,
  PostseasonSeries,
  PostseasonState,
  Team,
} from "../types/baseball";
import { simulateGame } from "./gameEngine";
import { applyPitcherFatigueForGameDay } from "./pitcherFatigue";
import { applyGameRecordToSeasonStats, buildPlayedGameRecord } from "./playerStatsPersistence";
import { createSeed } from "./random";
import { advanceRotationsForResult } from "./seasonEngine";
import { finalizeCompletedSeason } from "./seasonFinalization";
import { buildPostseasonPreview, calculateStandings, getTeamById } from "./schedule";

interface PostseasonSimulationResult {
  league: League;
  result: GameResult;
}

export function startPostseason(league: League): League {
  if (league.seasonPhase !== "regularComplete" && league.seasonPhase !== "playoff") {
    throw new Error("例行賽尚未結束，不能建立季後賽");
  }

  if (league.postseasonState && league.postseasonState.status !== "notStarted") {
    return league;
  }

  const preview = league.postseasonPreview ?? buildPostseasonPreview(league);
  const annualStandings = calculateStandings(league);

  if (!preview || annualStandings.length < 3) {
    throw new Error("季後賽資格資料不足");
  }

  const firstHalfChampionTeamId = preview.firstHalfChampionTeamId;
  const secondHalfChampionTeamId = preview.secondHalfChampionTeamId;
  const isHalfSweep = firstHalfChampionTeamId === secondHalfChampionTeamId;
  const annualTopSeedTeamId = annualStandings[0].teamId;
  let directFinalistTeamId: string;
  let challengeSeries: PostseasonSeries;

  if (isHalfSweep) {
    directFinalistTeamId = firstHalfChampionTeamId;
    const challengers = annualStandings.filter((standing) => standing.teamId !== directFinalistTeamId);
    const rankTwoTeamId = challengers[0]?.teamId;
    const rankThreeTeamId = challengers[1]?.teamId;

    if (!rankTwoTeamId || !rankThreeTeamId) {
      throw new Error("挑戰賽資格隊不足");
    }

    challengeSeries = createChallengeSeries({
      teamAId: rankTwoTeamId,
      teamBId: rankThreeTeamId,
      winsNeeded: 3,
      teamAInitialWins: 0,
      teamBInitialWins: 0,
      homeAdvantageTeamId: rankTwoTeamId,
      homePattern: [rankTwoTeamId, rankTwoTeamId, rankThreeTeamId, rankThreeTeamId, rankTwoTeamId],
    });
  } else {
    const firstHalfRank = annualStandings.find((standing) => standing.teamId === firstHalfChampionTeamId)?.rank ?? 99;
    const secondHalfRank = annualStandings.find((standing) => standing.teamId === secondHalfChampionTeamId)?.rank ?? 99;
    directFinalistTeamId =
      firstHalfRank <= secondHalfRank ? firstHalfChampionTeamId : secondHalfChampionTeamId;
    const lowerSeasonChampionTeamId =
      directFinalistTeamId === firstHalfChampionTeamId ? secondHalfChampionTeamId : firstHalfChampionTeamId;
    const halfChampionIds = new Set([firstHalfChampionTeamId, secondHalfChampionTeamId]);
    const wildcardTeamId = annualStandings.find((standing) => !halfChampionIds.has(standing.teamId))?.teamId;

    if (!wildcardTeamId) {
      throw new Error("外卡資格隊不足");
    }

    challengeSeries = createChallengeSeries({
      teamAId: lowerSeasonChampionTeamId,
      teamBId: wildcardTeamId,
      winsNeeded: 3,
      teamAInitialWins: 1,
      teamBInitialWins: 0,
      homeAdvantageTeamId: lowerSeasonChampionTeamId,
      homePattern: [
        lowerSeasonChampionTeamId,
        wildcardTeamId,
        lowerSeasonChampionTeamId,
        lowerSeasonChampionTeamId,
      ],
    });
  }

  const postseasonState: PostseasonState = {
    status: "challenge",
    format: isHalfSweep ? "halfSweep" : "splitChampions",
    firstHalfChampionTeamId,
    secondHalfChampionTeamId,
    annualTopSeedTeamId,
    directFinalistTeamId,
    challengeSeries,
  };

  return {
    ...league,
    seasonPhase: "playoff",
    postseasonPreview: preview,
    postseasonState,
  };
}

export function getNextPostseasonGame(league: League): PostseasonGame | null {
  const series = getActiveSeries(league.postseasonState);
  return series?.games.find((game) => !game.played) ?? null;
}

export function isPlayerTeamInNextPostseasonGame(league: League): boolean {
  const nextGame = getNextPostseasonGame(league);
  return Boolean(
    nextGame &&
      (nextGame.awayTeamId === league.playerTeamId || nextGame.homeTeamId === league.playerTeamId),
  );
}

export function playNextPostseasonGame(league: League, seed = createSeed()): PlayedGameBundle {
  const preparedLeague = league.postseasonState ? league : startPostseason(league);
  const nextGame = getNextPostseasonGame(preparedLeague);

  if (!nextGame) {
    throw new Error("沒有下一場季後賽");
  }

  if (nextGame.awayTeamId !== preparedLeague.playerTeamId && nextGame.homeTeamId !== preparedLeague.playerTeamId) {
    throw new Error("下一場季後賽沒有玩家球隊");
  }

  const { league: updatedLeague, result } = simulateAndApplyPostseasonGame(preparedLeague, nextGame, seed);

  return {
    playerGame: result,
    aiGames: [],
    league: updatedLeague,
  };
}

export function simulateNextAiPostseasonGame(league: League, seed = createSeed()): League {
  const preparedLeague = league.postseasonState ? league : startPostseason(league);
  const nextGame = getNextPostseasonGame(preparedLeague);

  if (!nextGame) {
    return preparedLeague;
  }

  if (nextGame.awayTeamId === preparedLeague.playerTeamId || nextGame.homeTeamId === preparedLeague.playerTeamId) {
    throw new Error("下一場季後賽有玩家球隊，必須進入播放頁");
  }

  return simulateAndApplyPostseasonGame(preparedLeague, nextGame, seed).league;
}

export function simulateRemainingPostseason(league: League, seed = createSeed()): League {
  let updatedLeague = league.postseasonState ? league : startPostseason(league);
  let safety = 0;

  while (updatedLeague.postseasonState?.status !== "complete" && safety < 20) {
    const nextGame = getNextPostseasonGame(updatedLeague);

    if (!nextGame) {
      break;
    }

    updatedLeague = simulateAndApplyPostseasonGame(updatedLeague, nextGame, seed + safety * 409).league;
    safety += 1;
  }

  return updatedLeague;
}

function createChallengeSeries({
  teamAId,
  teamBId,
  winsNeeded,
  teamAInitialWins,
  teamBInitialWins,
  homeAdvantageTeamId,
  homePattern,
}: {
  teamAId: string;
  teamBId: string;
  winsNeeded: number;
  teamAInitialWins: number;
  teamBInitialWins: number;
  homeAdvantageTeamId: string;
  homePattern: string[];
}): PostseasonSeries {
  return {
    id: "postseason-challenge",
    round: "challenge",
    status: "active",
    teamAId,
    teamBId,
    teamAWins: teamAInitialWins,
    teamBWins: teamBInitialWins,
    winsNeeded,
    teamAInitialWins,
    teamBInitialWins,
    homeAdvantageTeamId,
    games: homePattern.map((homeTeamId, index) =>
      createPostseasonGame("challenge", index + 1, teamAId, teamBId, homeTeamId),
    ),
  };
}

function createTaiwanSeries(directFinalistTeamId: string, challengeWinnerTeamId: string): PostseasonSeries {
  const homePattern = [
    directFinalistTeamId,
    directFinalistTeamId,
    challengeWinnerTeamId,
    challengeWinnerTeamId,
    challengeWinnerTeamId,
    directFinalistTeamId,
    directFinalistTeamId,
  ];

  return {
    id: "postseason-taiwan-series",
    round: "taiwanSeries",
    status: "active",
    teamAId: directFinalistTeamId,
    teamBId: challengeWinnerTeamId,
    teamAWins: 0,
    teamBWins: 0,
    winsNeeded: 4,
    teamAInitialWins: 0,
    teamBInitialWins: 0,
    homeAdvantageTeamId: directFinalistTeamId,
    games: homePattern.map((homeTeamId, index) =>
      createPostseasonGame("taiwanSeries", index + 1, directFinalistTeamId, challengeWinnerTeamId, homeTeamId),
    ),
  };
}

function createPostseasonGame(
  round: PostseasonRound,
  seriesGameNumber: number,
  teamAId: string,
  teamBId: string,
  homeTeamId: string,
): PostseasonGame {
  const awayTeamId = homeTeamId === teamAId ? teamBId : teamAId;

  return {
    id: `${round}-g${seriesGameNumber}`,
    round,
    seriesGameNumber,
    awayTeamId,
    homeTeamId,
    played: false,
  };
}

function getActiveSeries(state: PostseasonState | undefined): PostseasonSeries | null {
  if (!state || state.status === "notStarted" || state.status === "complete") {
    return null;
  }

  if (state.status === "challenge") {
    return state.challengeSeries?.status === "active" ? state.challengeSeries : null;
  }

  return state.taiwanSeries?.status === "active" ? state.taiwanSeries : null;
}

function simulateAndApplyPostseasonGame(
  league: League,
  postseasonGame: PostseasonGame,
  seed: number,
): PostseasonSimulationResult {
  const awayTeam = getTeamById(league, postseasonGame.awayTeamId);
  const homeTeam = getTeamById(league, postseasonGame.homeTeamId);
  const result = simulateNonTieGame(awayTeam, homeTeam, seed, league.pitcherFatigue);
  const playedAt = new Date().toISOString();
  const nextGamesPlayed = league.gamesPlayed + 1;
  let updatedLeague: League = {
    ...league,
    gamesPlayed: nextGamesPlayed,
    teams: advanceRotationsForResult(league.teams, result),
  };

  updatedLeague = applyGameRecordToSeasonStats(
    updatedLeague,
    buildPlayedGameRecord(result, playedAt, {
      gameType: "postseason",
      postseasonRound: postseasonGame.round,
      postseasonSeriesId: getActiveSeries(league.postseasonState)?.id,
      postseasonGameId: postseasonGame.id,
    }),
  );
  updatedLeague = applyPitcherFatigueForGameDay(updatedLeague, [result]);
  updatedLeague = applyPostseasonResult(updatedLeague, postseasonGame, result);

  return {
    league: updatedLeague,
    result,
  };
}

function simulateNonTieGame(
  awayTeam: Team,
  homeTeam: Team,
  seed: number,
  pitcherFatigue: League["pitcherFatigue"],
): GameResult {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const result = simulateGame(awayTeam, homeTeam, seed + attempt * 9973, { pitcherFatigue });

    if (!result.isTie) {
      return result;
    }
  }

  throw new Error("季後賽無法產生非和局結果");
}

function applyPostseasonResult(league: League, postseasonGame: PostseasonGame, result: GameResult): League {
  const state = league.postseasonState;

  if (!state) {
    throw new Error("季後賽狀態不存在");
  }

  if (state.status === "challenge" && state.challengeSeries?.status === "active") {
    const challengeSeries = updateSeriesWithResult(state.challengeSeries, postseasonGame, result);

    if (challengeSeries.status === "complete" && challengeSeries.winnerTeamId) {
      return {
        ...league,
        postseasonState: {
          ...state,
          status: "taiwanSeries",
          challengeSeries,
          taiwanSeries: createTaiwanSeries(state.directFinalistTeamId, challengeSeries.winnerTeamId),
        },
      };
    }

    return {
      ...league,
      postseasonState: {
        ...state,
        challengeSeries,
      },
    };
  }

  if (state.status === "taiwanSeries" && state.taiwanSeries?.status === "active") {
    const taiwanSeries = updateSeriesWithResult(state.taiwanSeries, postseasonGame, result);

    if (taiwanSeries.status === "complete" && taiwanSeries.winnerTeamId) {
      return finalizeCompletedSeason({
        ...league,
        seasonPhase: "offseason",
        postseasonState: {
          ...state,
          status: "complete",
          taiwanSeries,
          championTeamId: taiwanSeries.winnerTeamId,
        },
      });
    }

    return {
      ...league,
      postseasonState: {
        ...state,
        taiwanSeries,
      },
    };
  }

  throw new Error("沒有進行中的季後賽系列賽");
}

function updateSeriesWithResult(
  series: PostseasonSeries,
  postseasonGame: PostseasonGame,
  result: GameResult,
): PostseasonSeries {
  if (!result.winnerTeamId) {
    throw new Error("季後賽不可和局");
  }

  const nextTeamAWins = series.teamAWins + (result.winnerTeamId === series.teamAId ? 1 : 0);
  const nextTeamBWins = series.teamBWins + (result.winnerTeamId === series.teamBId ? 1 : 0);
  const winnerTeamId =
    nextTeamAWins >= series.winsNeeded
      ? series.teamAId
      : nextTeamBWins >= series.winsNeeded
        ? series.teamBId
        : undefined;

  return {
    ...series,
    teamAWins: nextTeamAWins,
    teamBWins: nextTeamBWins,
    status: winnerTeamId ? "complete" : series.status,
    winnerTeamId,
    games: series.games.map((game) =>
      game.id === postseasonGame.id
        ? {
            ...game,
            played: true,
            resultGameId: result.id,
            winnerTeamId: result.winnerTeamId ?? undefined,
          }
        : game,
    ),
  };
}
