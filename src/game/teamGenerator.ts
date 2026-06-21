import { fictionalTeams } from "../data/namePools";
import type { League, Team } from "../types/baseball";
import { createRng, createSeed } from "./random";
import { generateTeamPlayers } from "./playerGenerator";
import { buildDefaultLineup, buildStartingRotation, validateMajorRoster } from "./rosterManagement";
import { generateRegularSeasonSchedule, REGULAR_SEASON_GAMES_PER_TEAM } from "./schedule";
import { DEFAULT_TEAM_STRATEGY } from "./teamStrategy";

export function createTeam(index: number, seed: number, usedNames: Set<string>): Team {
  const rng = createRng(seed + index * 997);
  const source = fictionalTeams[index];
  const id = `team-${index + 1}`;
  const players = generateTeamPlayers(rng, id, usedNames);
  const lineup = buildDefaultLineup(players);
  const pitchers = players
    .filter((player) => player.rosterStatus === "major" && player.role === "pitcher")
    .map((player) => player.id);
  const team: Team = {
    id,
    city: source.city,
    nickname: source.nickname,
    name: `${source.city}${source.nickname}`,
    shortName: source.shortName,
    players,
    lineup,
    pitchers,
    startingRotation: [],
    rotationIndex: 0,
    record: {
      wins: 0,
      losses: 0,
      ties: 0,
    },
    strategy: DEFAULT_TEAM_STRATEGY,
  };
  team.startingRotation = buildStartingRotation(team);
  const rosterError = validateMajorRoster(team);

  if (rosterError) {
    throw new Error(`Invalid generated roster for ${team.name}: ${rosterError}`);
  }

  return team;
}

export function createLeague(seed = createSeed()): League {
  const usedNames = new Set<string>();
  const teams = fictionalTeams.map((_, index) => createTeam(index, seed, usedNames));

  return {
    id: `league-${seed}`,
    name: "未來棒球聯盟 Neo Baseball League",
    playerTeamId: teams[0].id,
    teams,
    gamesPlayed: 0,
    seasonYear: 1,
    seasonPhase: "regular",
    currentGameDay: 1,
    regularSeasonGamesPerTeam: REGULAR_SEASON_GAMES_PER_TEAM,
    schedule: generateRegularSeasonSchedule(teams),
    createdAt: new Date().toISOString(),
    gameRecords: [],
    playerSeasonStats: {
      batting: {},
      pitching: {},
    },
    careerRegularStats: {
      batting: {},
      pitching: {},
    },
    careerPostseasonStats: {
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
    seasonSummaries: [],
    awardHistory: [],
  };
}
