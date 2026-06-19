import type { FieldingPosition, LineupEntry, LineupSlot, PitcherPosition, Player, Team } from "../types/baseball";

export const MAJOR_ROSTER_SIZE = 28;
export const MINOR_ROSTER_SIZE = 12;
export const LINEUP_SLOTS: LineupSlot[] = ["C", "1B", "2B", "3B", "SS", "LF", "CF", "RF", "DH"];

const fallbackPositions: Record<FieldingPosition, FieldingPosition[]> = {
  C: ["C"],
  "1B": ["1B", "3B", "LF", "RF"],
  "2B": ["2B", "SS"],
  "3B": ["3B", "SS", "1B"],
  SS: ["SS", "2B", "3B"],
  LF: ["LF", "RF", "CF", "1B"],
  CF: ["CF", "LF", "RF"],
  RF: ["RF", "LF", "CF", "1B"],
};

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

export function getMajorStartingPitchers(team: Team): Player[] {
  return getMajorPitchers(team).filter((player) => player.position === "SP");
}

export function getMajorReliefPitchers(team: Team): Player[] {
  return getMajorPitchers(team).filter((player) => player.position === "RP");
}

export function getMajorClosers(team: Team): Player[] {
  return getMajorPitchers(team).filter((player) => player.position === "CP");
}

export function getLineupSlotForPlayer(team: Team, playerId: string): LineupSlot | null {
  return team.lineup.find((entry) => entry.playerId === playerId)?.slot ?? null;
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

  const pitcherRoleError = validatePitcherRoles(team);

  if (pitcherRoleError) {
    return pitcherRoleError;
  }

  if (majorBatters.some((player) => (player.position as string) === "DH")) {
    return "球員守備位置不得為 DH";
  }

  if (team.lineup.length !== 9) {
    return "先發打線必須剛好 9 人";
  }

  const slotSet = new Set(team.lineup.map((entry) => entry.slot));
  const playerIdSet = new Set(team.lineup.map((entry) => entry.playerId));

  if (LINEUP_SLOTS.some((slot) => !slotSet.has(slot))) {
    return "先發打線缺少必要 slot";
  }

  if (slotSet.size !== 9 || playerIdSet.size !== 9) {
    return "先發打線 slot 或球員不可重複";
  }

  if (team.lineup.some((entry) => !majorBatters.some((player) => player.id === entry.playerId))) {
    return "先發打線包含非一軍野手";
  }

  for (const entry of team.lineup) {
    const player = majorBatters.find((candidate) => candidate.id === entry.playerId);

    if (!player) {
      return "先發打線包含不存在球員";
    }

    if (entry.slot !== "DH" && !isPositionCompatibleWithSlot(player.position as FieldingPosition, entry.slot)) {
      return `${entry.slot} slot 守位不合法`;
    }
  }

  if (team.pitchers.some((playerId) => !majorPitchers.some((player) => player.id === playerId))) {
    return "投手名單包含非一軍投手";
  }

  if (team.pitchers.length < 1) {
    return "投手名單不足 1 人";
  }

  return null;
}

export function buildStartingRotation(team: Team): string[] {
  const majorStartingPitchers = getMajorStartingPitchers(team);
  const majorStarterIds = new Set(majorStartingPitchers.map((player) => player.id));
  const retainedRotation = (team.startingRotation ?? []).filter(
    (playerId, index, rotation) => majorStarterIds.has(playerId) && rotation.indexOf(playerId) === index,
  );
  const retainedIds = new Set(retainedRotation);
  const supplementalStarters = majorStartingPitchers
    .filter((player) => !retainedIds.has(player.id))
    .map((player) => player.id);

  return [...retainedRotation, ...supplementalStarters];
}

export function resolveNextRotationIndex(previousTeam: Team, nextRotation: string[]): number {
  if (nextRotation.length === 0) {
    return 0;
  }

  const previousRotation = previousTeam.startingRotation ?? [];

  if (previousRotation.length === 0) {
    return 0;
  }

  const previousRotationIndex = (previousTeam.rotationIndex ?? 0) % previousRotation.length;
  const previousNextStarterId = previousRotation[previousRotationIndex];
  const retainedStarterIndex = nextRotation.indexOf(previousNextStarterId);

  if (retainedStarterIndex >= 0) {
    return retainedStarterIndex;
  }

  return previousRotationIndex % nextRotation.length;
}

export function validatePitcherRoles(team: Team): string | null {
  const majorPitchers = getMajorPitchers(team);
  const majorStartingPitchers = getMajorStartingPitchers(team);
  const majorClosers = getMajorClosers(team);
  const majorPitcherIds = new Set(majorPitchers.map((player) => player.id));
  const majorStarterIds = new Set(majorStartingPitchers.map((player) => player.id));

  if (majorPitchers.length < 1) {
    return "一軍投手不足 1 人";
  }

  if (majorStartingPitchers.length < 4) {
    return "一軍先發投手不足 4 人";
  }

  if (majorClosers.length < 1) {
    return "一軍終結者不足 1 人";
  }

  if (team.pitchers.some((playerId) => !majorPitcherIds.has(playerId))) {
    return "投手名單包含非一軍投手";
  }

  if (!team.startingRotation || team.startingRotation.length < 4) {
    return "先發輪值不足 4 人";
  }

  if (team.startingRotation.some((playerId) => !majorStarterIds.has(playerId))) {
    return "先發輪值包含非一軍先發投手";
  }

  const rotationIds = new Set(team.startingRotation);

  if (rotationIds.size !== team.startingRotation.length) {
    return "先發輪值不可包含重複投手";
  }

  if (rotationIds.size !== majorStarterIds.size) {
    return "先發輪值必須包含所有一軍先發投手";
  }

  if (majorStartingPitchers.some((player) => !rotationIds.has(player.id))) {
    return "先發輪值缺少一軍先發投手";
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
  let nextTeam: Team;

  try {
    nextTeam = rebuildLineupAndPitchers({
      ...team,
      players,
    });
  } catch (error) {
    return {
      team: null,
      error: error instanceof Error ? error.message : "升降後無法建立合法名單",
    };
  }

  const error = validateMajorRoster(nextTeam);

  if (error) {
    return { team: null, error };
  }

  return { team: nextTeam, error: null };
}

export function isPositionCompatibleWithSlot(position: FieldingPosition, slot: LineupSlot): boolean {
  if (slot === "DH") {
    return true;
  }

  return fallbackPositions[slot].includes(position);
}

function pickForSlot(
  slot: FieldingPosition,
  majorBatters: Player[],
  usedPlayerIds: Set<string>,
): Player | null {
  for (const position of fallbackPositions[slot]) {
    const player = majorBatters.find(
      (candidate) => !usedPlayerIds.has(candidate.id) && candidate.position === position,
    );

    if (player) {
      return player;
    }
  }

  return null;
}

export function buildDefaultLineup(players: Player[]): LineupEntry[] {
  const majorBatters = players.filter(
    (player) => player.rosterStatus === "major" && player.role === "batter",
  );
  const usedPlayerIds = new Set<string>();
  const lineup: LineupEntry[] = [];

  for (const slot of LINEUP_SLOTS) {
    if (slot === "DH") {
      const player = majorBatters.find((candidate) => !usedPlayerIds.has(candidate.id));

      if (!player) {
        throw new Error("無法建立 DH slot：一軍野手不足");
      }

      usedPlayerIds.add(player.id);
      lineup.push({ slot, playerId: player.id });
      continue;
    }

    const player = pickForSlot(slot, majorBatters, usedPlayerIds);

    if (!player) {
      throw new Error(`無法建立 ${slot} slot：缺少相容一軍野手`);
    }

    usedPlayerIds.add(player.id);
    lineup.push({ slot, playerId: player.id });
  }

  return lineup;
}

export function buildLineupPreservingExisting(team: Team): LineupEntry[] {
  const majorBatters = getMajorBatters(team);
  const usedPlayerIds = new Set<string>();
  const usedSlots = new Set<LineupSlot>();
  const lineup: LineupEntry[] = [];

  for (const entry of team.lineup ?? []) {
    if (!LINEUP_SLOTS.includes(entry.slot) || usedSlots.has(entry.slot)) {
      continue;
    }

    const currentPlayer = majorBatters.find((player) => player.id === entry.playerId);

    if (currentPlayer && !usedPlayerIds.has(currentPlayer.id) && isLineupPlayerValidForSlot(currentPlayer, entry.slot)) {
      usedPlayerIds.add(currentPlayer.id);
      usedSlots.add(entry.slot);
      lineup.push(entry);
      continue;
    }

    const replacement = pickReplacementForLineupSlot(entry.slot, majorBatters, usedPlayerIds);

    if (!replacement) {
      continue;
    }

    usedPlayerIds.add(replacement.id);
    usedSlots.add(entry.slot);
    lineup.push({
      slot: entry.slot,
      playerId: replacement.id,
    });
  }

  for (const slot of LINEUP_SLOTS) {
    if (usedSlots.has(slot)) {
      continue;
    }

    const player = pickReplacementForLineupSlot(slot, majorBatters, usedPlayerIds);

    if (!player) {
      throw new Error(`無法建立 ${slot} slot：缺少合法一軍野手`);
    }

    usedPlayerIds.add(player.id);
    usedSlots.add(slot);
    lineup.push({
      slot,
      playerId: player.id,
    });
  }

  return lineup;
}

export function rebuildLineupAndPitchers(team: Team): Team {
  const nextTeam = {
    ...team,
    lineup: buildLineupPreservingExisting(team),
    pitchers: getMajorPitchers(team).map((player) => player.id),
  };
  const startingRotation = buildStartingRotation(nextTeam);
  const rotationIndex = resolveNextRotationIndex(team, startingRotation);

  return {
    ...nextTeam,
    startingRotation,
    rotationIndex,
  };
}

export function updateTeamLineup(
  team: Team,
  lineup: LineupEntry[],
): { team: Team | null; error: string | null } {
  const nextTeam = {
    ...team,
    lineup,
  };
  const error = validateMajorRoster(nextTeam);

  if (error) {
    return { team: null, error };
  }

  return { team: nextTeam, error: null };
}

function isLineupPlayerValidForSlot(player: Player, slot: LineupSlot): boolean {
  return player.rosterStatus === "major" &&
    player.role === "batter" &&
    (slot === "DH" || isPositionCompatibleWithSlot(player.position as FieldingPosition, slot));
}

function pickReplacementForLineupSlot(
  slot: LineupSlot,
  majorBatters: Player[],
  usedPlayerIds: Set<string>,
): Player | null {
  if (slot === "DH") {
    return majorBatters.find((player) => !usedPlayerIds.has(player.id)) ?? null;
  }

  return pickForSlot(slot, majorBatters, usedPlayerIds);
}

export function updatePitcherRole(
  team: Team,
  playerId: string,
  position: PitcherPosition,
): { team: Team | null; error: string | null; message?: string | null } {
  const targetPlayer = team.players.find((player) => player.id === playerId);

  if (!targetPlayer || targetPlayer.role !== "pitcher") {
    return { team: null, error: "請選擇投手調整角色" };
  }

  if (targetPlayer.position === position) {
    return { team, error: null, message: "已更新投手角色" };
  }

  const players = team.players.map((player) =>
    player.id === playerId ? { ...player, position } : player,
  );
  const nextTeam = rebuildLineupAndPitchers({
    ...team,
    players,
  });
  const error = validateMajorRoster(nextTeam);

  if (error) {
    return { team: null, error };
  }

  const wasStarter = targetPlayer.position === "SP";
  const isStarter = position === "SP";
  const isMajorPitcher = targetPlayer.rosterStatus === "major";
  const message = isMajorPitcher && !wasStarter && isStarter
    ? "已更新投手角色，並加入先發輪值"
    : isMajorPitcher && wasStarter && !isStarter
      ? "已更新投手角色，並移出先發輪值"
      : "已更新投手角色";

  return { team: nextTeam, error: null, message };
}

export function updateStartingRotationOrder(
  team: Team,
  nextRotation: string[],
): { team: Team | null; error: string | null } {
  const majorStartingPitchers = getMajorStartingPitchers(team);
  const majorStarterIds = new Set(majorStartingPitchers.map((player) => player.id));

  if (nextRotation.length !== majorStartingPitchers.length) {
    return { team: null, error: "先發輪值必須包含所有一軍先發投手" };
  }

  const rotationIds = new Set(nextRotation);

  if (rotationIds.size !== nextRotation.length) {
    return { team: null, error: "先發輪值不可包含重複投手" };
  }

  if (nextRotation.some((playerId) => !majorStarterIds.has(playerId))) {
    return { team: null, error: "先發輪值只能包含一軍先發投手" };
  }

  if (majorStartingPitchers.some((player) => !rotationIds.has(player.id))) {
    return { team: null, error: "先發輪值缺少一軍先發投手" };
  }

  const rotationIndex = resolveNextRotationIndex(team, nextRotation);
  const nextTeam = {
    ...team,
    startingRotation: nextRotation,
    rotationIndex,
  };
  const error = validateMajorRoster(nextTeam);

  if (error) {
    return { team: null, error };
  }

  return { team: nextTeam, error: null };
}

export function advanceRotationIndex(team: Team): Team {
  const nextTeam = rebuildLineupAndPitchers(team);
  const rotationLength = nextTeam.startingRotation.length;

  if (rotationLength === 0) {
    return {
      ...nextTeam,
      rotationIndex: 0,
    };
  }

  return {
    ...nextTeam,
    rotationIndex: ((nextTeam.rotationIndex ?? 0) + 1) % rotationLength,
  };
}
