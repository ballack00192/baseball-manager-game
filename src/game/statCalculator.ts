import type { BatterGameStats, PitcherGameStats, Player, Team, TeamRecord } from "../types/baseball";

export function createBatterStats(team: Team): BatterGameStats[] {
  return team.lineup.map((entry) => {
    const player = team.players.find((candidate) => candidate.id === entry.playerId);

    if (!player) {
      throw new Error(`Missing batter ${entry.playerId} for team ${team.id}`);
    }

    return {
      playerId: player.id,
      playerName: player.name,
      teamId: team.id,
      AB: 0,
      H: 0,
      HR: 0,
      RBI: 0,
      BB: 0,
      SO: 0,
      R: 0,
    };
  });
}

export function createPitcherStats(team: Team, pitcher: Player): PitcherGameStats[] {
  return [
    {
      playerId: pitcher.id,
      playerName: pitcher.name,
      teamId: team.id,
      pitches: 0,
      strikes: 0,
      balls: 0,
      outsPitched: 0,
      H: 0,
      R: 0,
      ER: 0,
      BB: 0,
      SO: 0,
      HR: 0,
      decision: "ND",
    },
  ];
}

export function formatInningsPitched(outsPitched: number): string {
  const innings = Math.floor(outsPitched / 3);
  const outs = outsPitched % 3;
  return `${innings}.${outs}`;
}

export function winningPercentage(record: TeamRecord): number {
  const decisions = record.wins + record.losses;
  return decisions === 0 ? 0 : record.wins / decisions;
}

export function recordLabel(record: TeamRecord): string {
  return `${record.wins} 勝 ${record.losses} 敗 ${record.ties} 和`;
}

export function sortTeamsByStanding<T extends { record: TeamRecord }>(teams: T[]): T[] {
  return [...teams].sort((a, b) => {
    const pctGap = winningPercentage(b.record) - winningPercentage(a.record);

    if (pctGap !== 0) {
      return pctGap;
    }

    if (b.record.wins !== a.record.wins) {
      return b.record.wins - a.record.wins;
    }

    return a.record.losses - b.record.losses;
  });
}
