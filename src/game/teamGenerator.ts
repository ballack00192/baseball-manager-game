import { fictionalTeams } from "../data/namePools";
import type { League, Team } from "../types/baseball";
import { createRng, createSeed } from "./random";
import { generateTeamPlayers } from "./playerGenerator";

export function createTeam(index: number, seed: number, usedNames: Set<string>): Team {
  const rng = createRng(seed + index * 997);
  const source = fictionalTeams[index];
  const id = `team-${index + 1}`;
  const players = generateTeamPlayers(rng, id, usedNames);
  const lineup = players.filter((player) => player.role === "batter").map((player) => player.id);
  const pitchers = players.filter((player) => player.role === "pitcher").map((player) => player.id);

  return {
    id,
    city: source.city,
    nickname: source.nickname,
    name: `${source.city}${source.nickname}`,
    shortName: source.shortName,
    players,
    lineup,
    pitchers,
    record: {
      wins: 0,
      losses: 0,
      ties: 0,
    },
  };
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
    nextOpponentIndex: 0,
    createdAt: new Date().toISOString(),
    gameRecords: [],
    playerSeasonStats: {
      batting: {},
      pitching: {},
    },
  };
}
