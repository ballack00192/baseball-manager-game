import type {
  HalfSeason,
  League,
  PostseasonPreview,
  ScheduledGame,
  Team,
  TeamRecord,
} from "../types/baseball";
import { winningPercentage } from "./statCalculator";

export const REGULAR_SEASON_GAME_DAYS = 60;
export const REGULAR_SEASON_GAMES_PER_TEAM = 60;

export interface TeamStanding {
  teamId: string;
  teamName: string;
  record: TeamRecord;
  winningPercentage: number;
  gamesBack: number;
  rank: number;
}

export function generateRegularSeasonSchedule(teams: Team[]): ScheduledGame[] {
  if (teams.length !== 6) {
    throw new Error("例行賽賽程需要固定 6 隊");
  }

  const baseRounds = buildRoundRobinRounds(teams.map((team) => team.id));
  const schedule: ScheduledGame[] = [];

  for (let cycle = 0; cycle < 12; cycle += 1) {
    for (let round = 0; round < baseRounds.length; round += 1) {
      const gameDay = cycle * baseRounds.length + round + 1;
      const half: HalfSeason = gameDay <= 30 ? "first" : "second";
      const games = baseRounds[round];

      games.forEach(([firstTeamId, secondTeamId], index) => {
        const shouldSwapHome = cycle % 2 === 1;
        const awayTeamId = shouldSwapHome ? secondTeamId : firstTeamId;
        const homeTeamId = shouldSwapHome ? firstTeamId : secondTeamId;

        schedule.push({
          id: `day-${gameDay}-game-${index + 1}`,
          gameDay,
          half,
          awayTeamId,
          homeTeamId,
          played: false,
        });
      });
    }
  }

  return schedule;
}

export function getScheduledGamesForDay(league: League, gameDay = league.currentGameDay): ScheduledGame[] {
  return league.schedule.filter((game) => game.gameDay === gameDay);
}

export function getPlayerScheduledGame(league: League, gameDay = league.currentGameDay): ScheduledGame | null {
  return (
    getScheduledGamesForDay(league, gameDay).find(
      (game) => game.awayTeamId === league.playerTeamId || game.homeTeamId === league.playerTeamId,
    ) ?? null
  );
}

export function getTeamById(league: League, teamId: string): Team {
  const team = league.teams.find((candidate) => candidate.id === teamId);

  if (!team) {
    throw new Error(`Missing team ${teamId}`);
  }

  return team;
}

export function scheduleGameLabel(league: League, game: ScheduledGame): string {
  const awayTeam = getTeamById(league, game.awayTeamId);
  const homeTeam = getTeamById(league, game.homeTeamId);
  return `${awayTeam.name} @ ${homeTeam.name}`;
}

export function currentHalfSeason(gameDay: number): HalfSeason {
  return gameDay <= 30 ? "first" : "second";
}

export function halfSeasonLabel(half: HalfSeason): string {
  return half === "first" ? "上半季" : "下半季";
}

export function calculateStandings(league: League, half?: HalfSeason): TeamStanding[] {
  const records = new Map<string, TeamRecord>();

  for (const team of league.teams) {
    records.set(team.id, { wins: 0, losses: 0, ties: 0 });
  }

  const playedScheduleIds = new Set(
    league.schedule
      .filter((game) => game.played && (!half || game.half === half))
      .map((game) => game.id),
  );

  for (const record of league.gameRecords) {
    const scheduledGame = league.schedule.find((game) => game.resultGameId === record.gameId);

    if (half && scheduledGame?.half !== half) {
      continue;
    }

    if (!scheduledGame || !playedScheduleIds.has(scheduledGame.id)) {
      continue;
    }

    const awayRecord = records.get(record.awayTeamId);
    const homeRecord = records.get(record.homeTeamId);

    if (!awayRecord || !homeRecord) {
      continue;
    }

    if (record.isTie) {
      awayRecord.ties += 1;
      homeRecord.ties += 1;
    } else if (record.winnerTeamId === record.awayTeamId) {
      awayRecord.wins += 1;
      homeRecord.losses += 1;
    } else {
      homeRecord.wins += 1;
      awayRecord.losses += 1;
    }
  }

  const sorted = league.teams
    .map((team) => {
      const record = records.get(team.id) ?? { wins: 0, losses: 0, ties: 0 };
      return {
        teamId: team.id,
        teamName: team.name,
        record,
        winningPercentage: winningPercentage(record),
        gamesBack: 0,
        rank: 0,
      };
    })
    .sort((a, b) => {
      if (b.winningPercentage !== a.winningPercentage) {
        return b.winningPercentage - a.winningPercentage;
      }

      if (b.record.wins !== a.record.wins) {
        return b.record.wins - a.record.wins;
      }

      return a.record.losses - b.record.losses;
    });

  const leader = sorted[0];

  return sorted.map((standing, index) => ({
    ...standing,
    rank: index + 1,
    gamesBack: leader
      ? ((leader.record.wins - standing.record.wins) + (standing.record.losses - leader.record.losses)) / 2
      : 0,
  }));
}

export function buildPostseasonPreview(league: League): PostseasonPreview | undefined {
  const firstHalfChampion = calculateStandings(league, "first")[0];
  const secondHalfChampion = calculateStandings(league, "second")[0];
  const annualStandings = calculateStandings(league);

  if (!firstHalfChampion || !secondHalfChampion || annualStandings.length === 0) {
    return undefined;
  }

  const halfChampionIds = new Set([firstHalfChampion.teamId, secondHalfChampion.teamId]);
  const annualTopSeedTeamId = annualStandings[0].teamId;
  let qualifiers: string[];
  let description: string;

  if (firstHalfChampion.teamId === secondHalfChampion.teamId) {
    qualifiers = [
      firstHalfChampion.teamId,
      ...annualStandings
        .filter((standing) => standing.teamId !== firstHalfChampion.teamId)
        .slice(0, 2)
        .map((standing) => standing.teamId),
    ];
    description = "同一隊包辦上下半季，全年第 2、3 名取得挑戰賽資格預覽。";
  } else {
    const wildcard = annualStandings.find((standing) => !halfChampionIds.has(standing.teamId));
    qualifiers = [firstHalfChampion.teamId, secondHalfChampion.teamId];

    if (wildcard) {
      qualifiers.push(wildcard.teamId);
    }

    description = "上下半季冠軍不同，另取全年勝率最高的非半季冠軍作為外卡資格預覽。";
  }

  return {
    firstHalfChampionTeamId: firstHalfChampion.teamId,
    secondHalfChampionTeamId: secondHalfChampion.teamId,
    annualTopSeedTeamId,
    qualifiers,
    description,
  };
}

function buildRoundRobinRounds(teamIds: string[]): Array<Array<[string, string]>> {
  const rotating = [...teamIds];
  const rounds: Array<Array<[string, string]>> = [];

  for (let round = 0; round < teamIds.length - 1; round += 1) {
    const games: Array<[string, string]> = [];

    for (let index = 0; index < teamIds.length / 2; index += 1) {
      const first = rotating[index];
      const second = rotating[rotating.length - 1 - index];
      games.push(round % 2 === 0 ? [first, second] : [second, first]);
    }

    rounds.push(games);
    const fixed = rotating[0];
    const rest = rotating.slice(1);
    rest.unshift(rest.pop() as string);
    rotating.splice(0, rotating.length, fixed, ...rest);
  }

  return rounds;
}
