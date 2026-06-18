export type BattingHand = "L" | "R" | "S";
export type ThrowingHand = "L" | "R";
export type PlayerRole = "batter" | "pitcher";
export type HalfInning = "top" | "bottom";

export type Position =
  | "C"
  | "1B"
  | "2B"
  | "3B"
  | "SS"
  | "LF"
  | "CF"
  | "RF"
  | "DH"
  | "SP"
  | "RP";

export type PlateAppearanceResult =
  | "strikeout"
  | "walk"
  | "groundout"
  | "flyout"
  | "single"
  | "double"
  | "triple"
  | "homerun";

export interface Player {
  id: string;
  name: string;
  age: number;
  position: Position;
  role: PlayerRole;
  battingHand: BattingHand;
  throwingHand: ThrowingHand;
  contact: number;
  power: number;
  eye: number;
  speed: number;
  defense: number;
  stuff: number;
  control: number;
  stamina: number;
  movement: number;
  potential: number;
}

export interface TeamRecord {
  wins: number;
  losses: number;
  ties: number;
}

export interface Team {
  id: string;
  city: string;
  nickname: string;
  name: string;
  shortName: string;
  players: Player[];
  lineup: string[];
  pitchers: string[];
  record: TeamRecord;
}

export interface League {
  id: string;
  name: string;
  playerTeamId: string;
  teams: Team[];
  gamesPlayed: number;
  nextOpponentIndex: number;
  createdAt: string;
}

export interface BatterGameStats {
  playerId: string;
  playerName: string;
  teamId: string;
  AB: number;
  H: number;
  HR: number;
  RBI: number;
  BB: number;
  SO: number;
  R: number;
}

export interface PitcherGameStats {
  playerId: string;
  playerName: string;
  teamId: string;
  outsPitched: number;
  H: number;
  R: number;
  ER: number;
  BB: number;
  SO: number;
  HR: number;
}

export interface TeamGameLine {
  teamId: string;
  teamName: string;
  runs: number;
  hits: number;
  errors: number;
  innings: number[];
}

export interface PlayLog {
  id: string;
  inning: number;
  half: HalfInning;
  offenseTeamId: string;
  defenseTeamId: string;
  batterId: string;
  pitcherId: string;
  result: PlateAppearanceResult;
  runsScored: number;
  awayScore: number;
  homeScore: number;
  text: string;
}

export interface GameResult {
  id: string;
  seed: number;
  awayTeamId: string;
  homeTeamId: string;
  awayTeamName: string;
  homeTeamName: string;
  winnerTeamId: string | null;
  isTie: boolean;
  inningsPlayed: number;
  lines: {
    away: TeamGameLine;
    home: TeamGameLine;
  };
  battingStats: Record<string, BatterGameStats[]>;
  pitchingStats: Record<string, PitcherGameStats[]>;
  playByPlay: PlayLog[];
}

export interface PlayedGameBundle {
  playerGame: GameResult;
  aiGame: GameResult | null;
  league: League;
}
