import {
  japanInspiredFirstNames,
  japanInspiredLastNames,
  taiwanInspiredGivenNames,
  taiwanInspiredSurnames,
  usInspiredFirstNames,
  usInspiredLastNames,
} from "../data/namePools";
import type {
  BattingHand,
  FieldingPosition,
  PitcherPosition,
  Player,
  RosterStatus,
  ThrowingHand,
} from "../types/baseball";
import type { Rng } from "./random";
import { clamp } from "./random";

const batterPositions: FieldingPosition[] = [
  "C",
  "1B",
  "2B",
  "3B",
  "SS",
  "LF",
  "CF",
  "RF",
  "C",
  "1B",
  "2B",
  "3B",
  "SS",
  "LF",
  "CF",
  "RF",
  "LF",
  "RF",
  "1B",
  "CF",
];
const pitcherPositions: PitcherPosition[] = [
  "SP",
  "SP",
  "SP",
  "SP",
  "SP",
  "CP",
  "RP",
  "RP",
  "RP",
  "RP",
  "RP",
  "RP",
  "RP",
  "RP",
  "SP",
  "SP",
  "CP",
  "RP",
  "RP",
  "RP",
];

function rating(rng: Rng, floor = 20, ceiling = 100): number {
  const blended = (rng.next() + rng.next() + rng.next()) / 3;
  return Math.round(clamp(floor + blended * (ceiling - floor), 20, 100));
}

function hand<T extends BattingHand | ThrowingHand>(rng: Rng, values: readonly T[]): T {
  return rng.pick(values);
}

export function generatePlayerName(rng: Rng, usedNames: Set<string>): string {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const style = rng.pick(["taiwan", "japan", "us"] as const);
    const name =
      style === "taiwan"
        ? `${rng.pick(taiwanInspiredSurnames)}${rng.pick(taiwanInspiredGivenNames)}`
        : style === "japan"
          ? `${rng.pick(japanInspiredFirstNames)} ${rng.pick(japanInspiredLastNames)}`
          : `${rng.pick(usInspiredFirstNames)} ${rng.pick(usInspiredLastNames)}`;

    if (!usedNames.has(name)) {
      usedNames.add(name);
      return name;
    }
  }

  const fallbackName = `Neo Prospect ${usedNames.size + 1}`;
  usedNames.add(fallbackName);
  return fallbackName;
}

export function generateBatter(
  rng: Rng,
  teamId: string,
  index: number,
  position: FieldingPosition,
  rosterStatus: RosterStatus,
  usedNames: Set<string>,
): Player {
  return {
    id: `${teamId}-b-${index}`,
    name: generatePlayerName(rng, usedNames),
    age: rng.int(18, 36),
    position,
    role: "batter",
    battingHand: hand<BattingHand>(rng, ["L", "R", "S"]),
    throwingHand: hand<ThrowingHand>(rng, ["L", "R"]),
    contact: rating(rng, 35, 92),
    power: rating(rng, 28, 95),
    eye: rating(rng, 28, 90),
    speed: rating(rng, 25, 95),
    defense: rating(rng, 30, 95),
    stuff: rating(rng, 20, 45),
    control: rating(rng, 20, 45),
    stamina: rating(rng, 20, 55),
    movement: rating(rng, 20, 45),
    potential: rating(rng, 45, 100),
    rosterStatus,
  };
}

export function generatePitcher(
  rng: Rng,
  teamId: string,
  index: number,
  position: PitcherPosition,
  rosterStatus: RosterStatus,
  usedNames: Set<string>,
): Player {
  return {
    id: `${teamId}-p-${index}`,
    name: generatePlayerName(rng, usedNames),
    age: rng.int(18, 36),
    position,
    role: "pitcher",
    battingHand: hand<BattingHand>(rng, ["L", "R", "S"]),
    throwingHand: hand<ThrowingHand>(rng, ["L", "R"]),
    contact: rating(rng, 20, 45),
    power: rating(rng, 20, 45),
    eye: rating(rng, 20, 45),
    speed: rating(rng, 20, 55),
    defense: rating(rng, 25, 70),
    stuff: rating(rng, 35, 96),
    control: rating(rng, 32, 94),
    stamina: rating(rng, 35, 96),
    movement: rating(rng, 35, 96),
    potential: rating(rng, 45, 100),
    rosterStatus,
  };
}

export function generateTeamPlayers(rng: Rng, teamId: string, usedNames: Set<string>): Player[] {
  const batters = batterPositions.map((position, index) =>
    generateBatter(rng, teamId, index + 1, position, index < 14 ? "major" : "minor", usedNames),
  );
  const pitchers = pitcherPositions.map((position, index) =>
    generatePitcher(rng, teamId, index + 1, position, index < 14 ? "major" : "minor", usedNames),
  );

  return [...batters, ...pitchers];
}
