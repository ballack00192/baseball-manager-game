export type BattingHand = "L" | "R" | "S";
export type ThrowingHand = "L" | "R";
export type PlayerRole = "batter" | "pitcher";
export type HalfInningSide = "top" | "bottom";
export type PlaybackMode = "halfInning" | "pitch";
export type PlaybackSpeed = "slow" | "normal" | "fast" | "instant";
export type PitchingDecision = "W" | "L" | "ND" | "SV" | "HLD";
export type RosterStatus = "major" | "minor";
export type PitcherRestStatus = "fresh" | "available" | "tired" | "exhausted";
export type SeasonPhase = "regular" | "regularComplete" | "playoff" | "offseason";
export type HalfSeason = "first" | "second";
export type GameType = "regular" | "postseason";
export type PostseasonRound = "challenge" | "taiwanSeries";
export type PostseasonSeriesStatus = "pending" | "active" | "complete";
export type PostseasonStatus = "notStarted" | "challenge" | "taiwanSeries" | "complete";
export type PostseasonFormat = "splitChampions" | "halfSweep";
export type PitcherUsageStrategy = "conservative" | "balanced" | "aggressive";
export type CloserUsageStrategy = "saveOnly" | "ninthLead" | "flexible";
export type OffenseStyleStrategy = "balanced" | "contact" | "power";
export type BaserunningRiskStrategy = "conservative" | "balanced" | "aggressive";
export type SeasonAwardId =
  | "annualMvp"
  | "battingChampion"
  | "homerunChampion"
  | "rbiChampion"
  | "bestPitcher"
  | "eraChampion"
  | "strikeoutChampion"
  | "savesChampion"
  | "taiwanSeriesMvp";
export type DevelopmentAttribute =
  | "contact"
  | "power"
  | "eye"
  | "speed"
  | "defense"
  | "stuff"
  | "control"
  | "stamina"
  | "movement";

export type FieldingPosition =
  | "C"
  | "1B"
  | "2B"
  | "3B"
  | "SS"
  | "LF"
  | "CF"
  | "RF";

export type PitcherPosition = "SP" | "RP" | "CP";
export type Position = FieldingPosition | PitcherPosition;
export type LineupSlot = FieldingPosition | "DH";

export interface LineupEntry {
  slot: LineupSlot;
  playerId: string;
}

export type PlateAppearanceResult =
  | "strikeout"
  | "walk"
  | "groundout"
  | "flyout"
  | "single"
  | "double"
  | "triple"
  | "homerun";

export type PitchResult = "ball" | "calledStrike" | "swingingStrike" | "foul" | "ballInPlay";
export type GameEventType =
  | "pitch"
  | "plateAppearanceResult"
  | "runScored"
  | "inningStart"
  | "inningEnd"
  | "scoreUpdate"
  | "pitchingChange";

export type PitchingChangeReason =
  | "fatigue"
  | "roughOuting"
  | "bullpen"
  | "saveSituation"
  | "extraInning"
  | "emergency";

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
  rosterStatus: RosterStatus;
  rosterLockedUntilGame?: number;
  developmentProgress?: PlayerDevelopmentProgress;
}

export interface PlayerDevelopmentProgress {
  contact?: number;
  power?: number;
  eye?: number;
  speed?: number;
  defense?: number;
  stuff?: number;
  control?: number;
  stamina?: number;
  movement?: number;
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
  lineup: LineupEntry[];
  pitchers: string[];
  startingRotation: string[];
  rotationIndex: number;
  record: TeamRecord;
  strategy: TeamStrategy;
}

export interface TeamStrategy {
  starterHook: PitcherUsageStrategy;
  bullpenUsage: PitcherUsageStrategy;
  closerUsage: CloserUsageStrategy;
  offenseStyle: OffenseStyleStrategy;
  baserunningRisk: BaserunningRiskStrategy;
}

export interface League {
  id: string;
  name: string;
  playerTeamId: string;
  teams: Team[];
  gamesPlayed: number;
  nextOpponentIndex?: number;
  seasonYear: number;
  seasonPhase: SeasonPhase;
  currentGameDay: number;
  regularSeasonGamesPerTeam: number;
  schedule: ScheduledGame[];
  postseasonPreview?: PostseasonPreview;
  postseasonState?: PostseasonState;
  createdAt: string;
  gameRecords: PlayedGameRecord[];
  playerSeasonStats: {
    batting: Record<string, PlayerSeasonBattingStats>;
    pitching: Record<string, PlayerSeasonPitchingStats>;
  };
  careerRegularStats: {
    batting: Record<string, PlayerSeasonBattingStats>;
    pitching: Record<string, PlayerSeasonPitchingStats>;
  };
  careerPostseasonStats: {
    batting: Record<string, PlayerSeasonBattingStats>;
    pitching: Record<string, PlayerSeasonPitchingStats>;
  };
  minorLeagueSeasonStats: {
    batting: Record<string, MinorLeagueSeasonBattingStats>;
    pitching: Record<string, MinorLeagueSeasonPitchingStats>;
  };
  pitcherFatigue: Record<string, PitcherFatigueState>;
  developmentLog: DevelopmentLogEntry[];
  rosterTransactionLog: RosterTransactionLogEntry[];
  seasonSummaries: SeasonSummary[];
  awardHistory: SeasonAward[];
  seasonAwardsAppliedYear?: number;
}

export interface ScheduledGame {
  id: string;
  gameDay: number;
  half: HalfSeason;
  awayTeamId: string;
  homeTeamId: string;
  played: boolean;
  resultGameId?: string;
}

export interface PostseasonPreview {
  firstHalfChampionTeamId: string;
  secondHalfChampionTeamId: string;
  annualTopSeedTeamId: string;
  qualifiers: string[];
  description: string;
}

export interface PostseasonGame {
  id: string;
  round: PostseasonRound;
  seriesGameNumber: number;
  awayTeamId: string;
  homeTeamId: string;
  played: boolean;
  resultGameId?: string;
  winnerTeamId?: string;
}

export interface PostseasonSeries {
  id: string;
  round: PostseasonRound;
  status: PostseasonSeriesStatus;
  teamAId: string;
  teamBId: string;
  teamAWins: number;
  teamBWins: number;
  winsNeeded: number;
  teamAInitialWins?: number;
  teamBInitialWins?: number;
  homeAdvantageTeamId: string;
  games: PostseasonGame[];
  winnerTeamId?: string;
}

export interface PostseasonState {
  status: PostseasonStatus;
  format: PostseasonFormat;
  firstHalfChampionTeamId: string;
  secondHalfChampionTeamId: string;
  annualTopSeedTeamId: string;
  directFinalistTeamId: string;
  challengeSeries?: PostseasonSeries;
  taiwanSeries?: PostseasonSeries;
  championTeamId?: string;
}

export interface PitcherFatigueState {
  playerId: string;
  fatigue: number;
  restDays: number;
  pitchesLastGame: number;
  lastPitchedGame?: number;
  consecutiveGames: number;
}

export interface DevelopmentLogEntry {
  id: string;
  gameNumber: number;
  teamId: string;
  teamName: string;
  playerId: string;
  playerName: string;
  rosterStatus: RosterStatus;
  attribute: DevelopmentAttribute;
  oldValue: number;
  newValue: number;
  reason: string;
}

export interface RosterTransactionLogEntry {
  id: string;
  gameNumber: number;
  teamId: string;
  teamName: string;
  promotedPlayerId: string;
  promotedPlayerName: string;
  demotedPlayerId: string;
  demotedPlayerName: string;
  role: PlayerRole;
  reason: string;
  isAuto: boolean;
}

export interface RosterRecommendation {
  id: string;
  type: PlayerRole;
  promotedPlayerId: string;
  promotedPlayerName: string;
  demotedPlayerId: string;
  demotedPlayerName: string;
  score: number;
  reasons: string[];
}

export interface AwardAttributeGain {
  attribute: DevelopmentAttribute;
  amount: number;
}

export interface SeasonAward {
  id: string;
  seasonYear: number;
  awardId: SeasonAwardId;
  awardName: string;
  playerId: string;
  playerName: string;
  teamId: string;
  teamName: string;
  keyStats: string;
  attributeGains: AwardAttributeGain[];
}

export interface SeasonSummaryStanding {
  teamId: string;
  teamName: string;
  wins: number;
  losses: number;
  ties: number;
  winningPercentage: number;
  rank: number;
}

export interface SeasonSummary {
  seasonYear: number;
  championTeamId?: string;
  championTeamName?: string;
  firstHalfChampionTeamId?: string;
  secondHalfChampionTeamId?: string;
  annualStandings: SeasonSummaryStanding[];
  awards: SeasonAward[];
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
  pitches: number;
  strikes: number;
  balls: number;
  outsPitched: number;
  H: number;
  R: number;
  ER: number;
  BB: number;
  SO: number;
  HR: number;
  decision: PitchingDecision;
}

export interface TeamGameLine {
  teamId: string;
  teamName: string;
  runs: number;
  hits: number;
  errors: number;
  innings: number[];
}

export interface PlayerBattingGameStats {
  gameId: string;
  teamId: string;
  opponentTeamId: string;
  playerId: string;
  playerName: string;
  playedAt: string;
  battingOrder?: number;
  PA: number;
  AB: number;
  H: number;
  single: number;
  double: number;
  triple: number;
  HR: number;
  RBI: number;
  R: number;
  BB: number;
  SO: number;
  SB: number;
  CS: number;
  AVG: number;
  OBP: number;
  SLG: number;
  OPS: number;
}

export interface PlayerPitchingGameStats {
  gameId: string;
  teamId: string;
  opponentTeamId: string;
  playerId: string;
  playerName: string;
  playedAt: string;
  isStarter: boolean;
  decision: PitchingDecision;
  W: number;
  L: number;
  ND: number;
  SV: number;
  HLD: number;
  outsPitched: number;
  pitches: number;
  strikes: number;
  balls: number;
  H: number;
  R: number;
  ER: number;
  BB: number;
  SO: number;
  HR: number;
  ERA: number;
  WHIP: number;
}

export interface PlayerBaserunningGameStats {
  gameId: string;
  teamId: string;
  opponentTeamId: string;
  playerId: string;
  playerName: string;
  playedAt: string;
  R: number;
  SB: number;
  CS: number;
}

export interface PlayerSeasonBattingStats {
  playerId: string;
  playerName: string;
  teamId: string;
  G: number;
  PA: number;
  AB: number;
  H: number;
  single: number;
  double: number;
  triple: number;
  HR: number;
  RBI: number;
  R: number;
  BB: number;
  SO: number;
  SB: number;
  CS: number;
}

export interface PlayerSeasonPitchingStats {
  playerId: string;
  playerName: string;
  teamId: string;
  G: number;
  GS: number;
  W: number;
  L: number;
  ND: number;
  SV: number;
  HLD: number;
  outsPitched: number;
  pitches: number;
  strikes: number;
  balls: number;
  H: number;
  R: number;
  ER: number;
  BB: number;
  SO: number;
  HR: number;
}

export interface MinorLeagueSeasonBattingStats {
  playerId: string;
  playerName: string;
  teamId: string;
  G: number;
  PA: number;
  AB: number;
  H: number;
  single: number;
  double: number;
  triple: number;
  HR: number;
  RBI: number;
  R: number;
  BB: number;
  SO: number;
  SB: number;
  CS: number;
}

export interface MinorLeagueSeasonPitchingStats {
  playerId: string;
  playerName: string;
  teamId: string;
  G: number;
  GS: number;
  outsPitched: number;
  pitches: number;
  strikes: number;
  balls: number;
  H: number;
  R: number;
  ER: number;
  BB: number;
  SO: number;
  HR: number;
}

export interface PlayedGameRecord {
  gameId: string;
  gameType?: GameType;
  postseasonRound?: PostseasonRound;
  postseasonSeriesId?: string;
  postseasonGameId?: string;
  playedAt: string;
  awayTeamId: string;
  homeTeamId: string;
  awayTeamName: string;
  homeTeamName: string;
  finalScore: ScoreSnapshot;
  winnerTeamId: string | null;
  isTie: boolean;
  inningsPlayed: number;
  battingStats: PlayerBattingGameStats[];
  pitchingStats: PlayerPitchingGameStats[];
  baserunningStats: PlayerBaserunningGameStats[];
}

export interface LineupPlayerIdentity {
  playerId: string;
  playerName: string;
  teamId: string;
}

export interface GameLineup {
  batters: LineupPlayerIdentity[];
  startingPitcher: LineupPlayerIdentity;
}

export interface BaseSnapshot {
  first: string | null;
  second: string | null;
  third: string | null;
}

export interface ScoreSnapshot {
  away: number;
  home: number;
}

export interface PlayLog {
  id: string;
  inning: number;
  half: HalfInningSide;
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

interface GameEventBase {
  id: string;
  type: GameEventType;
  inningNumber: number;
  topOrBottom: HalfInningSide;
  battingTeamId: string;
  pitchingTeamId: string;
  description: string;
  basesBefore: BaseSnapshot;
  basesAfter: BaseSnapshot;
  outsBefore: number;
  outsAfter: number;
  scoreBefore: ScoreSnapshot;
  scoreAfter: ScoreSnapshot;
}

export interface PitchEvent extends GameEventBase {
  type: "pitch";
  batterId: string;
  batterName: string;
  pitcherId: string;
  pitcherName: string;
  pitchNumberInPlateAppearance: number;
  ballsBefore: number;
  strikesBefore: number;
  ballsAfter: number;
  strikesAfter: number;
  result: PitchResult;
  plateAppearanceResult?: PlateAppearanceResult;
}

export interface PlateAppearanceResultEvent extends GameEventBase {
  type: "plateAppearanceResult";
  batterId: string;
  batterName: string;
  pitcherId: string;
  pitcherName: string;
  result: PlateAppearanceResult;
  runsScored: number;
}

export interface RunScoredEvent extends GameEventBase {
  type: "runScored";
  runnerId: string;
  runnerName: string;
  responsiblePitcherId: string;
  responsiblePitcherName: string;
  responsiblePitcherTeamId: string;
}

export interface InningMarkerEvent extends GameEventBase {
  type: "inningStart" | "inningEnd" | "scoreUpdate";
}

export interface PitchingChangeEvent extends GameEventBase {
  type: "pitchingChange";
  defensiveTeamId: string;
  fromPitcherId: string;
  fromPitcherName: string;
  toPitcherId: string;
  toPitcherName: string;
  reason: PitchingChangeReason;
}

export type GameEvent =
  | PitchEvent
  | PlateAppearanceResultEvent
  | RunScoredEvent
  | InningMarkerEvent
  | PitchingChangeEvent;

export interface HalfInning {
  inningNumber: number;
  topOrBottom: HalfInningSide;
  battingTeamId: string;
  pitchingTeamId: string;
  events: GameEvent[];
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
  innings: number;
  halfInnings: HalfInning[];
  events: GameEvent[];
  lineups: {
    away: GameLineup;
    home: GameLineup;
  };
  finalScore: ScoreSnapshot;
  boxScore: {
    away: TeamGameLine;
    home: TeamGameLine;
  };
  playerStats: {
    batting: Record<string, BatterGameStats[]>;
    pitching: Record<string, PitcherGameStats[]>;
  };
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
  aiGames: GameResult[];
  league: League;
}
