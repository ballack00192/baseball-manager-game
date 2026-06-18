import type { Player, Team } from "../types/baseball";

export const MAJOR_ROSTER_SIZE = 28;
export const MINOR_ROSTER_SIZE = 12;

export function getMajorPlayers(team: Team): Player[] {
  return team.players.filter((player) => player.rosterStatus === "major");
}

export function getMinorPlayers(team: Team): Player[] {
  return team.players.filter((player) => player.rosterStatus === "minor");
}

export function getMajorBatters(team: Team): Player[] {
  return getMajorPlayers(team).filter((player) => player.role === "batter");
}

export function getMajorPitchers(team: Team): Player[] {
  return getMajorPlayers(team).filter((player) => player.role === "pitcher");
}

export function getRosterLockRemaining(player: Player, currentGamesPlayed: number): number {
  return Math.max(0, (player.rosterLockedUntilGame ?? currentGamesPlayed) - currentGamesPlayed);
}

export function isRosterLocked(player: Player, currentGamesPlayed: number): boolean {
  return getRosterLockRemaining(player, currentGamesPlayed) > 0;
}

export function validateMajorRoster(team: Team): string | null {
  const majorPlayers = getMajorPlayers(team);
  const minorPlayers = getMinorPlayers(team);
  const majorBatters = getMajorBatters(team);
  const majorPitchers = getMajorPitchers(team);

  if (majorPlayers.length !== MAJOR_ROSTER_SIZE) {
    return `一軍人數必須是 ${MAJOR_ROSTER_SIZE} 人`;
  }

  if (minorPlayers.length !== MINOR_ROSTER_SIZE) {
    return `二軍人數必須是 ${MINOR_ROSTER_SIZE} 人`;
  }

  if (majorBatters.length < 9) {
    return "一軍野手不足 9 人";
  }

  if (majorPitchers.length < 1) {
    return "一軍投手不足 1 人";
  }

  if (team.lineup.some((playerId) => !majorBatters.some((player) => player.id === playerId))) {
    return "先發打線包含非一軍野手";
  }

  if (team.pitchers.some((playerId) => !majorPitchers.some((player) => player.id === playerId))) {
    return "投手名單包含非一軍投手";
  }

  if (team.lineup.length < 9) {
    return "先發打線不足 9 人";
  }

  if (team.pitchers.length < 1) {
    return "投手名單不足 1 人";
  }

  return null;
}

export function swapRosterStatus(
  team: Team,
  majorPlayerId: string,
  minorPlayerId: string,
  currentGamesPlayed: number,
): { team: Team | null; error: string | null } {
  const majorPlayer = team.players.find((player) => player.id === majorPlayerId);
  const minorPlayer = team.players.find((player) => player.id === minorPlayerId);

  if (!majorPlayer || majorPlayer.rosterStatus !== "major") {
    return { team: null, error: "請選擇一名一軍球員下放" };
  }

  if (!minorPlayer || minorPlayer.rosterStatus !== "minor") {
    return { team: null, error: "請選擇一名二軍球員升上一軍" };
  }

  if (majorPlayer.role !== minorPlayer.role) {
    return { team: null, error: "第一階段僅允許同角色交換" };
  }

  if (isRosterLocked(majorPlayer, currentGamesPlayed)) {
    return { team: null, error: "該一軍球員仍在升降冷卻中" };
  }

  if (isRosterLocked(minorPlayer, currentGamesPlayed)) {
    return { team: null, error: "該二軍球員仍在升降冷卻中" };
  }

  const rosterLockedUntilGame = currentGamesPlayed + 3;

  const players = team.players.map((player) => {
    if (player.id === majorPlayerId) {
      return { ...player, rosterStatus: "minor" as const, rosterLockedUntilGame };
    }

    if (player.id === minorPlayerId) {
      return { ...player, rosterStatus: "major" as const, rosterLockedUntilGame };
    }

    return player;
  });
  const nextTeam = rebuildLineupAndPitchers({
    ...team,
    players,
  });
  const error = validateMajorRoster(nextTeam);

  if (error) {
    return { team: null, error };
  }

  return { team: nextTeam, error: null };
}

export function rebuildLineupAndPitchers(team: Team): Team {
  const majorBatters = getMajorBatters(team);
  const retainedLineup = team.lineup
    .map((playerId) => majorBatters.find((player) => player.id === playerId))
    .filter((player): player is Player => Boolean(player));
  const retainedIds = new Set(retainedLineup.map((player) => player.id));
  const supplementalBatters = majorBatters.filter((player) => !retainedIds.has(player.id));
  const lineup = [...retainedLineup, ...supplementalBatters]
    .slice(0, 9)
    .map((player) => player.id);

  return {
    ...team,
    lineup,
    pitchers: getMajorPitchers(team).map((player) => player.id),
  };
}
