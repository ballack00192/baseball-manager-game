import type {
  League,
  MinorLeagueSeasonBattingStats,
  MinorLeagueSeasonPitchingStats,
  Player,
} from "../types/baseball";
import { clamp, createRng, type Rng } from "./random";

function stableHash(input: string): number {
  let hash = 2_166_136_261;

  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }

  return Math.abs(hash) % 2_147_483_646 || 1;
}

function rngFor(seed: number, leagueGamesPlayed: number, teamId: string, playerId: string, role: string): Rng {
  return createRng(
    stableHash(`minor-league-day|${seed}|${leagueGamesPlayed}|${teamId}|${playerId}|${role}`),
  );
}

function getBattingRow(
  batting: Record<string, MinorLeagueSeasonBattingStats>,
  player: Player,
  teamId: string,
): MinorLeagueSeasonBattingStats {
  const row = batting[player.id] ?? {
    playerId: player.id,
    playerName: player.name,
    teamId,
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

  batting[player.id] = row;
  return row;
}

function getPitchingRow(
  pitching: Record<string, MinorLeagueSeasonPitchingStats>,
  player: Player,
  teamId: string,
): MinorLeagueSeasonPitchingStats {
  const row = pitching[player.id] ?? {
    playerId: player.id,
    playerName: player.name,
    teamId,
    G: 0,
    GS: 0,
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

  pitching[player.id] = row;
  return row;
}

function countSuccesses(rng: Rng, attempts: number, probability: number): number {
  let successes = 0;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (rng.chance(probability)) {
      successes += 1;
    }
  }

  return successes;
}

function simulateMinorBatterDay(
  batting: Record<string, MinorLeagueSeasonBattingStats>,
  player: Player,
  teamId: string,
  rng: Rng,
): void {
  const row = getBattingRow(batting, player, teamId);
  const PA = rng.int(3, 5);
  const walkChance = clamp(0.075 + (player.eye - 55) * 0.0012, 0.035, 0.15);
  const strikeoutChance = clamp(
    0.21 + (55 - player.contact) * 0.0018 + (55 - player.eye) * 0.001,
    0.08,
    0.36,
  );
  const hitChance = clamp(0.245 + (player.contact - 55) * 0.0021, 0.16, 0.36);
  const homerChanceOnContact = clamp(0.012 + (player.power - 55) * 0.00075, 0.004, 0.055);
  const doubleChanceOnHit = clamp(0.15 + (player.power - 55) * 0.001, 0.09, 0.24);
  const tripleChanceOnHit = clamp(0.015 + (player.speed - 55) * 0.00045, 0.004, 0.04);

  let AB = 0;
  let H = 0;
  let singles = 0;
  let doubles = 0;
  let triples = 0;
  let homeruns = 0;
  let BB = 0;
  let SO = 0;

  for (let plateAppearance = 0; plateAppearance < PA; plateAppearance += 1) {
    if (rng.chance(walkChance)) {
      BB += 1;
      continue;
    }

    AB += 1;

    if (rng.chance(strikeoutChance)) {
      SO += 1;
      continue;
    }

    if (!rng.chance(hitChance)) {
      continue;
    }

    H += 1;

    if (rng.chance(homerChanceOnContact)) {
      homeruns += 1;
    } else if (rng.chance(tripleChanceOnHit)) {
      triples += 1;
    } else if (rng.chance(doubleChanceOnHit)) {
      doubles += 1;
    } else {
      singles += 1;
    }
  }

  const SB = countSuccesses(rng, rng.int(0, 1), clamp((player.speed - 50) * 0.006, 0.01, 0.24));
  const CS = SB > 0 && rng.chance(clamp(0.22 - (player.speed - 55) * 0.002, 0.08, 0.32)) ? 1 : 0;
  const RBI = homeruns + countSuccesses(rng, singles + doubles * 2 + triples * 2, 0.24);
  const R = homeruns + countSuccesses(rng, H + BB, 0.28);

  row.G += 1;
  row.PA += PA;
  row.AB += AB;
  row.H += H;
  row.single += singles;
  row.double += doubles;
  row.triple += triples;
  row.HR += homeruns;
  row.RBI += RBI;
  row.R += R;
  row.BB += BB;
  row.SO += SO;
  row.SB += SB;
  row.CS += CS;
}

function simulateMinorPitcherDay(
  pitching: Record<string, MinorLeagueSeasonPitchingStats>,
  player: Player,
  teamId: string,
  rng: Rng,
  isStarter: boolean,
): void {
  const row = getPitchingRow(pitching, player, teamId);
  const outsPitched = rng.int(3, 9);
  const innings = outsPitched / 3;
  const pitches = Math.max(outsPitched * 3, Math.round(innings * rng.int(13, 22)));
  const strikeRate = clamp(0.615 + (player.control - 55) * 0.002, 0.52, 0.71);
  const strikes = Math.round(pitches * strikeRate);
  const balls = pitches - strikes;
  const battersFaced = Math.max(outsPitched + 1, Math.ceil(outsPitched / 0.72));
  const hitChance = clamp(0.235 - (player.stuff - 55) * 0.0012 - (player.movement - 55) * 0.001, 0.13, 0.34);
  const walkChance = clamp(0.085 - (player.control - 55) * 0.0012, 0.025, 0.16);
  const strikeoutChance = clamp(0.205 + (player.stuff - 55) * 0.0021, 0.09, 0.38);
  const homerChanceOnHit = clamp(0.08 - (player.movement - 55) * 0.0009 - (player.stuff - 55) * 0.00035, 0.018, 0.13);
  const H = countSuccesses(rng, battersFaced, hitChance);
  const BB = countSuccesses(rng, battersFaced, walkChance);
  const SO = Math.min(outsPitched, countSuccesses(rng, battersFaced, strikeoutChance));
  const HR = countSuccesses(rng, H, homerChanceOnHit);
  const baseDamage = H * 0.32 + BB * 0.2 + HR * 1.15;
  const R = Math.max(0, Math.round(baseDamage * rng.next()));

  row.G += 1;
  row.GS += isStarter ? 1 : 0;
  row.outsPitched += outsPitched;
  row.pitches += pitches;
  row.strikes += strikes;
  row.balls += balls;
  row.H += H;
  row.R += R;
  row.ER += R;
  row.BB += BB;
  row.SO += SO;
  row.HR += HR;
}

export function simulateMinorLeagueDay(league: League, seed: number): League {
  const batting = { ...league.minorLeagueSeasonStats.batting };
  const pitching = { ...league.minorLeagueSeasonStats.pitching };

  for (const team of league.teams) {
    const minorBatters = team.players.filter(
      (player) => player.rosterStatus === "minor" && player.role === "batter",
    );
    const minorPitchers = team.players.filter(
      (player) => player.rosterStatus === "minor" && player.role === "pitcher",
    );
    const startingPitcherId =
      minorPitchers.find((player) => player.position === "SP")?.id ?? minorPitchers[0]?.id;

    for (const player of minorBatters) {
      simulateMinorBatterDay(
        batting,
        player,
        team.id,
        rngFor(seed, league.gamesPlayed, team.id, player.id, "batter"),
      );
      batting[player.id].teamId = team.id;
    }

    for (const player of minorPitchers) {
      simulateMinorPitcherDay(
        pitching,
        player,
        team.id,
        rngFor(seed, league.gamesPlayed, team.id, player.id, "pitcher"),
        player.id === startingPitcherId,
      );
      pitching[player.id].teamId = team.id;
    }
  }

  return {
    ...league,
    minorLeagueSeasonStats: {
      batting,
      pitching,
    },
  };
}
