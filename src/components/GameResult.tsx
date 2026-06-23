import { useEffect, useMemo, useRef, useState } from "react";
import type {
  BatterGameStats,
  BaseSnapshot,
  GameEvent,
  GameResult as GameResultType,
  LineupPlayerIdentity,
  PitchEvent,
  PitcherGameStats,
  PlaybackMode,
  PlaybackSpeed,
} from "../types/baseball";
import { BaseDiamond } from "./BaseDiamond";
import { CountBoard } from "./CountBoard";
import { MatchupCard, type MatchupPlayer } from "./MatchupCard";
import { formatInningsPitched } from "../game/statCalculator";

interface GameResultProps {
  result: GameResultType;
  playerTeamId: string;
  onBack: () => void;
  onPlaybackComplete: () => void;
}

interface DisplayGameLine {
  teamId: string;
  teamName: string;
  runs: number;
  hits: number;
  errors: number;
  innings: Array<number | null>;
}

interface LiveBoxScore {
  inningsToShow: number;
  lines: {
    away: DisplayGameLine;
    home: DisplayGameLine;
  };
}

function teamResultLabel(result: GameResultType): string {
  if (result.isTie) {
    return "和局";
  }

  const winnerName =
    result.winnerTeamId === result.awayTeamId ? result.awayTeamName : result.homeTeamName;
  return `${winnerName} 獲勝`;
}

const playbackSpeedMs: Record<PlaybackSpeed, number> = {
  slow: 2000,
  normal: 1000,
  fast: 500,
  instant: 150,
};

const playbackModeLabels: Record<PlaybackMode, string> = {
  halfInning: "逐半局",
  pitch: "逐球",
};

const playbackSpeedLabels: Record<PlaybackSpeed, string> = {
  slow: "慢速",
  normal: "正常",
  fast: "快速",
  instant: "極速",
};
const hitResults = new Set(["single", "double", "triple", "homerun"]);
const atBatResults = new Set([
  "single",
  "double",
  "triple",
  "homerun",
  "strikeout",
  "groundout",
  "flyout",
]);

export function GameResult({ result, playerTeamId, onBack, onPlaybackComplete }: GameResultProps) {
  const playerWon = !result.isTie && result.winnerTeamId === playerTeamId;
  const [eventCursor, setEventCursor] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activePlaybackMode, setActivePlaybackMode] = useState<PlaybackMode>("halfInning");
  const [requestedPlaybackMode, setRequestedPlaybackMode] = useState<PlaybackMode>("halfInning");
  const [pendingPlaybackMode, setPendingPlaybackMode] = useState<PlaybackMode | null>(null);
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>("normal");
  const completionNotifiedRef = useRef(false);
  const visibleEvents = useMemo(
    () => result.events.slice(0, eventCursor),
    [eventCursor, result.events],
  );
  const displayedEvents = useMemo(() => [...visibleEvents].reverse(), [visibleEvents]);
  const latestEvent = visibleEvents.at(-1);
  const latestPitch = [...visibleEvents].reverse().find(isPitchEvent);
  const isComplete = eventCursor >= result.events.length;
  const currentScore = latestEvent?.scoreAfter ?? { away: 0, home: 0 };
  const currentBases = latestEvent?.basesAfter ?? emptyBaseSnapshot();
  const currentOuts = latestEvent?.outsAfter ?? 0;
  const currentInning = latestEvent
    ? `${latestEvent.inningNumber}局${latestEvent.topOrBottom === "top" ? "上" : "下"}`
    : "賽前";
  const currentBalls = latestPitch?.ballsAfter ?? 0;
  const currentStrikes = latestPitch?.strikesAfter ?? 0;
  const currentMatchup = useMemo(
    () => getCurrentMatchup(visibleEvents, result),
    [result, visibleEvents],
  );
  const liveBoxScore = useMemo(
    () =>
      buildLiveBoxScore(
        visibleEvents,
        result.awayTeamId,
        result.homeTeamId,
        result.awayTeamName,
        result.homeTeamName,
      ),
    [result.awayTeamId, result.awayTeamName, result.homeTeamId, result.homeTeamName, visibleEvents],
  );
  const liveBattingStats = useMemo(
    () =>
      buildLiveBattingStats({
        events: visibleEvents,
        awayTeamId: result.awayTeamId,
        homeTeamId: result.homeTeamId,
        awayStartingBatters: result.lineups.away.batters,
        homeStartingBatters: result.lineups.home.batters,
      }),
    [
      result.awayTeamId,
      result.homeTeamId,
      result.lineups.away.batters,
      result.lineups.home.batters,
      visibleEvents,
    ],
  );
  const livePitchingStats = useMemo(
    () =>
      buildLivePitchingStats({
        events: visibleEvents,
        awayTeamId: result.awayTeamId,
        homeTeamId: result.homeTeamId,
        awayStartingPitcher: result.lineups.away.startingPitcher,
        homeStartingPitcher: result.lineups.home.startingPitcher,
      }),
    [
      result.awayTeamId,
      result.homeTeamId,
      result.lineups.away.startingPitcher,
      result.lineups.home.startingPitcher,
      visibleEvents,
    ],
  );
  const boxScore = isComplete
    ? finalBoxScore(result.lines.away, result.lines.home, result.inningsPlayed)
    : liveBoxScore;
  const awayBatting = isComplete
    ? (result.battingStats[result.awayTeamId] ?? [])
    : (liveBattingStats[result.awayTeamId] ?? []);
  const homeBatting = isComplete
    ? (result.battingStats[result.homeTeamId] ?? [])
    : (liveBattingStats[result.homeTeamId] ?? []);
  const awayPitching = isComplete
    ? (result.pitchingStats[result.awayTeamId] ?? [])
    : (livePitchingStats[result.awayTeamId] ?? []);
  const homePitching = isComplete
    ? (result.pitchingStats[result.homeTeamId] ?? [])
    : (livePitchingStats[result.homeTeamId] ?? []);

  const advanceOneUnit = (mode: PlaybackMode) => {
    setEventCursor((current) => nextCursor(result.events, current, mode));

    if (pendingPlaybackMode) {
      setActivePlaybackMode(pendingPlaybackMode);
      setPendingPlaybackMode(null);
    }
  };

  useEffect(() => {
    if (!isPlaying || isComplete) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      advanceOneUnit(activePlaybackMode);
    }, playbackSpeedMs[playbackSpeed]);

    return () => window.clearTimeout(timeoutId);
  }, [activePlaybackMode, eventCursor, isComplete, isPlaying, playbackSpeed, result.events]);

  useEffect(() => {
    if (isComplete) {
      setIsPlaying(false);

      if (!completionNotifiedRef.current) {
        completionNotifiedRef.current = true;
        onPlaybackComplete();
      }
    }
  }, [isComplete, onPlaybackComplete]);

  const handleModeChange = (mode: PlaybackMode) => {
    setRequestedPlaybackMode(mode);

    if (mode === activePlaybackMode) {
      setPendingPlaybackMode(null);
      return;
    }

    if (isSafePlaybackModeSwitchPoint(result.events, eventCursor)) {
      setActivePlaybackMode(mode);
      setPendingPlaybackMode(null);
      return;
    }

    setPendingPlaybackMode(mode);
  };

  const handleStep = () => {
    setIsPlaying(false);
    advanceOneUnit(activePlaybackMode);
  };

  const handlePlayToEnd = () => {
    setIsPlaying(false);
    setEventCursor(result.events.length);
    setPendingPlaybackMode(null);
    setActivePlaybackMode(requestedPlaybackMode);
  };

  const handleReplay = () => {
    setIsPlaying(false);
    setEventCursor(0);
    setActivePlaybackMode("halfInning");
    setRequestedPlaybackMode("halfInning");
    setPendingPlaybackMode(null);
    setPlaybackSpeed("normal");
  };

  return (
    <main className="layout">
      <header className="topbar">
        <div>
          <p className="eyebrow">{isComplete ? "比賽結果" : "現場比賽"}</p>
          <h1>
            {isComplete
              ? `${result.awayTeamName} ${result.lines.away.runs}：${result.lines.home.runs} ${result.homeTeamName}`
              : `${result.awayTeamName} vs ${result.homeTeamName}`}
          </h1>
          {isComplete ? (
            <p className="subtle">
              {teamResultLabel(result)}，{result.inningsPlayed} 局完成
              {playerWon ? "，你的球隊拿下勝利" : ""}
            </p>
          ) : (
            <p className="subtle">
              {eventCursor === 0
                ? "比賽尚未開始，請選擇播放模式與速度後按開始播放。"
                : "比賽進行中，完整結果將於比賽結束後顯示。"}
            </p>
          )}
        </div>
      </header>

      <section className="section playback-panel">
        <div className="section-heading">
          <h2>比賽播放控制</h2>
          <span>
            實際模式：{playbackModeLabels[activePlaybackMode]}
            {pendingPlaybackMode ? `，等待切換為${playbackModeLabels[pendingPlaybackMode]}` : ""}
          </span>
        </div>
        <div className="playback-controls">
          <label>
            播放模式
            <select
              value={requestedPlaybackMode}
              onChange={(event) => handleModeChange(event.target.value as PlaybackMode)}
            >
              {Object.entries(playbackModeLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            速度
            <select
              value={playbackSpeed}
              onChange={(event) => setPlaybackSpeed(event.target.value as PlaybackSpeed)}
            >
              {Object.entries(playbackSpeedLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button className="primary-button" disabled={isComplete} onClick={() => setIsPlaying(true)} type="button">
            {eventCursor === 0 ? "開始播放" : "繼續播放"}
          </button>
          <button className="ghost-button" disabled={!isPlaying} onClick={() => setIsPlaying(false)} type="button">
            暫停
          </button>
          <button className="ghost-button" disabled={isComplete} onClick={handleStep} type="button">
            {activePlaybackMode === "pitch" ? "下一球" : "下一段"}
          </button>
          <button className="ghost-button" disabled={isComplete} onClick={handlePlayToEnd} type="button">
            直接播放到比賽結束
          </button>
          <button className="ghost-button" onClick={handleReplay} type="button">
            重新播放本場比賽
          </button>
          {isComplete ? (
            <button className="primary-button" onClick={onBack} type="button">
              返回球隊總覽
            </button>
          ) : null}
        </div>
      </section>

      <section className="game-status-panel">
        <div className="status-summary">
          <div>
            <span>目前局數</span>
            <strong>{currentInning}</strong>
          </div>
          <div>
            <span>目前比分</span>
            <strong>
              {result.awayTeamName} {currentScore.away}：{currentScore.home} {result.homeTeamName}
            </strong>
          </div>
        </div>
        <div className="status-visuals">
          <div className="status-card field-status-card">
            <h3>場上狀態</h3>
            <BaseDiamond bases={currentBases} />
            <div className="field-status-divider" />
            <CountBoard balls={currentBalls} outs={currentOuts} strikes={currentStrikes} />
          </div>
          <MatchupCard batter={currentMatchup.batter} pitcher={currentMatchup.pitcher} />
        </div>
      </section>

      <section className="section">
        <div className="section-heading">
          <h2>戰報文字區</h2>
          <span>
            已播放 {visibleEvents.length} / {result.events.length} 個事件，最新事件在最上方
          </span>
        </div>
        {displayedEvents.length > 0 ? (
          <ol className="play-log">
            {displayedEvents.map((event) => (
              <li key={event.id}>{event.description}</li>
            ))}
          </ol>
        ) : (
          <p className="empty-message">比賽尚未開始，請選擇播放模式與速度後按開始播放。</p>
        )}
      </section>

      <section className="section">
        <div className="section-heading">
          <h2>Box Score</h2>
          <span>{isComplete ? "最終 Box Score，失誤目前固定為 0" : "Live Box Score"}</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>球隊</th>
                {Array.from({ length: boxScore.inningsToShow }, (_, index) => (
                  <th key={index + 1}>{index + 1}</th>
                ))}
                <th>R</th>
                <th>H</th>
                <th>E</th>
              </tr>
            </thead>
            <tbody>
              {[boxScore.lines.away, boxScore.lines.home].map((line) => (
                <tr key={line.teamId}>
                  <td>{line.teamName}</td>
                  {Array.from({ length: boxScore.inningsToShow }, (_, index) => (
                    <td key={index + 1}>{line.innings[index] ?? "-"}</td>
                  ))}
                  <td>{line.runs}</td>
                  <td>{line.hits}</td>
                  <td>{line.errors}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section">
        <div className="section-heading">
          <h2>打者統計</h2>
          <span>{isComplete ? "最終 AB / H / HR / RBI / BB / SO / R" : "Live AB / H / HR / RBI / BB / SO / R"}</span>
        </div>
        <div className="stat-columns">
          <BattingTable title={result.awayTeamName} rows={awayBatting} />
          <BattingTable title={result.homeTeamName} rows={homeBatting} />
        </div>
      </section>

      <section className="section">
        <div className="section-heading">
          <h2>投手統計</h2>
          <span>{isComplete ? "最終 IP / H / R / ER / BB / SO / HR" : "Live IP / H / R / ER / BB / SO / HR"}</span>
        </div>
        <div className="stat-columns">
          <PitchingTable title={result.awayTeamName} rows={awayPitching} />
          <PitchingTable title={result.homeTeamName} rows={homePitching} />
        </div>
      </section>
    </main>
  );
}

function emptyBaseSnapshot(): BaseSnapshot {
  return {
    first: null,
    second: null,
    third: null,
  };
}

function isPitchEvent(event: GameEvent): event is PitchEvent {
  return event.type === "pitch";
}

function nextCursor(events: GameEvent[], current: number, mode: PlaybackMode): number {
  if (current >= events.length) {
    return current;
  }

  if (mode === "halfInning") {
    const event = events[current];
    let next = current + 1;

    while (
      next < events.length &&
      events[next].inningNumber === event.inningNumber &&
      events[next].topOrBottom === event.topOrBottom
    ) {
      next += 1;
    }

    return next;
  }

  let next = current;
  let sawPitch = false;

  while (next < events.length) {
    const event = events[next];
    next += 1;

    if (event.type === "pitch") {
      sawPitch = true;
    }

    if (sawPitch && (next >= events.length || events[next].type === "pitch")) {
      break;
    }
  }

  return next;
}

function isSafePlaybackModeSwitchPoint(events: GameEvent[], eventCursor: number): boolean {
  if (eventCursor === 0) {
    return true;
  }

  if (eventCursor >= events.length) {
    return true;
  }

  const nextEvent = events[eventCursor];
  const previousEvent = events[eventCursor - 1];

  if (nextEvent?.type === "inningStart") {
    return true;
  }

  if (previousEvent?.type === "inningEnd") {
    return true;
  }

  return false;
}

function getCurrentMatchup(
  visibleEvents: GameEvent[],
  result: GameResultType,
): { batter: MatchupPlayer | null; pitcher: MatchupPlayer | null } {
  const latestMatchupEvent = [...visibleEvents]
    .reverse()
    .find((event) => event.type === "pitch" || event.type === "plateAppearanceResult" || event.type === "pitchingChange");

  if (latestMatchupEvent?.type === "pitchingChange") {
    return {
      batter: null,
      pitcher: {
        name: latestMatchupEvent.toPitcherName,
        teamName: teamNameById(latestMatchupEvent.defensiveTeamId, result),
      },
    };
  }

  if (latestMatchupEvent?.type === "pitch" || latestMatchupEvent?.type === "plateAppearanceResult") {
    return {
      batter: {
        name: latestMatchupEvent.batterName,
        teamName: teamNameById(latestMatchupEvent.battingTeamId, result),
      },
      pitcher: {
        name: latestMatchupEvent.pitcherName,
        teamName: teamNameById(latestMatchupEvent.pitchingTeamId, result),
      },
    };
  }

  const openingBatter = result.lineups.away.batters[0];
  const openingPitcher = result.lineups.home.startingPitcher;

  if (!openingBatter || !openingPitcher) {
    return {
      batter: null,
      pitcher: null,
    };
  }

  return {
    batter: {
      name: openingBatter.playerName,
      teamName: teamNameById(openingBatter.teamId, result),
    },
    pitcher: {
      name: openingPitcher.playerName,
      teamName: teamNameById(openingPitcher.teamId, result),
    },
  };
}

function teamNameById(teamId: string, result: GameResultType): string {
  if (teamId === result.awayTeamId) {
    return result.awayTeamName;
  }

  if (teamId === result.homeTeamId) {
    return result.homeTeamName;
  }

  return "未知球隊";
}

function finalBoxScore(
  awayLine: GameResultType["lines"]["away"],
  homeLine: GameResultType["lines"]["home"],
  inningsPlayed: number,
): LiveBoxScore {
  const inningsToShow = Math.max(9, inningsPlayed);

  return {
    inningsToShow,
    lines: {
      away: {
        ...awayLine,
        innings: Array.from({ length: inningsToShow }, (_, index) => awayLine.innings[index] ?? 0),
      },
      home: {
        ...homeLine,
        innings: Array.from({ length: inningsToShow }, (_, index) => homeLine.innings[index] ?? 0),
      },
    },
  };
}

function buildLiveBoxScore(
  events: GameEvent[],
  awayTeamId: string,
  homeTeamId: string,
  awayTeamName: string,
  homeTeamName: string,
): LiveBoxScore {
  const maxVisibleInning = Math.max(1, ...events.map((event) => event.inningNumber));
  const inningsToShow = Math.max(9, maxVisibleInning);
  const awayLine = createLiveLine(awayTeamId, awayTeamName, inningsToShow);
  const homeLine = createLiveLine(homeTeamId, homeTeamName, inningsToShow);
  let previousAwayScore = 0;
  let previousHomeScore = 0;

  for (const event of events) {
    const battingLine = event.battingTeamId === awayTeamId ? awayLine : homeLine;
    const inningIndex = event.inningNumber - 1;

    battingLine.innings[inningIndex] ??= 0;

    const nextAwayScore = Math.max(previousAwayScore, event.scoreAfter.away);
    const awayRuns = nextAwayScore - previousAwayScore;

    if (awayRuns > 0) {
      const runs = awayRuns;
      awayLine.runs += runs;
      awayLine.innings[inningIndex] = (awayLine.innings[inningIndex] ?? 0) + runs;
    }

    const nextHomeScore = Math.max(previousHomeScore, event.scoreAfter.home);
    const homeRuns = nextHomeScore - previousHomeScore;

    if (homeRuns > 0) {
      const runs = homeRuns;
      homeLine.runs += runs;
      homeLine.innings[inningIndex] = (homeLine.innings[inningIndex] ?? 0) + runs;
    }

    if (event.type === "plateAppearanceResult" && hitResults.has(event.result)) {
      battingLine.hits += 1;
    }

    previousAwayScore = nextAwayScore;
    previousHomeScore = nextHomeScore;
  }

  return {
    inningsToShow,
    lines: {
      away: awayLine,
      home: homeLine,
    },
  };
}

function createLiveLine(teamId: string, teamName: string, inningsToShow: number): DisplayGameLine {
  return {
    teamId,
    teamName,
    runs: 0,
    hits: 0,
    errors: 0,
    innings: Array.from({ length: inningsToShow }, () => null),
  };
}

function buildLiveBattingStats({
  events,
  awayTeamId,
  homeTeamId,
  awayStartingBatters,
  homeStartingBatters,
}: {
  events: GameEvent[];
  awayTeamId: string;
  homeTeamId: string;
  awayStartingBatters: LineupPlayerIdentity[];
  homeStartingBatters: LineupPlayerIdentity[];
}): Record<string, BatterGameStats[]> {
  const rows = new Map<string, BatterGameStats>();

  for (const batter of [...awayStartingBatters, ...homeStartingBatters]) {
    getLiveBatterRow(rows, batter.playerId, batter.playerName, batter.teamId);
  }

  for (const event of events) {
    if (event.type === "plateAppearanceResult") {
      const row = getLiveBatterRow(rows, event.batterId, event.batterName, event.battingTeamId);

      if (atBatResults.has(event.result)) {
        row.AB += 1;
      }

      if (hitResults.has(event.result)) {
        row.H += 1;
      }

      if (event.result === "homerun") {
        row.HR += 1;
      }

      if (event.result === "walk") {
        row.BB += 1;
      }

      if (event.result === "strikeout") {
        row.SO += 1;
      }

      row.RBI += event.runsScored;
    }

    if (event.type === "runScored") {
      const row = getLiveBatterRow(rows, event.runnerId, event.runnerName, event.battingTeamId);
      row.R += 1;
    }
  }

  return rowsByTeam(rows, awayTeamId, homeTeamId);
}

function buildLivePitchingStats({
  events,
  awayTeamId,
  homeTeamId,
  awayStartingPitcher,
  homeStartingPitcher,
}: {
  events: GameEvent[];
  awayTeamId: string;
  homeTeamId: string;
  awayStartingPitcher: LineupPlayerIdentity;
  homeStartingPitcher: LineupPlayerIdentity;
}): Record<string, PitcherGameStats[]> {
  const rows = new Map<string, PitcherGameStats>();

  for (const pitcher of [awayStartingPitcher, homeStartingPitcher]) {
    getLivePitcherRow(rows, pitcher.playerId, pitcher.playerName, pitcher.teamId);
  }

  for (const event of events) {
    if (event.type === "pitchingChange") {
      getLivePitcherRow(rows, event.toPitcherId, event.toPitcherName, event.pitchingTeamId);
      continue;
    }

    if (event.type === "pitch") {
      const row = getLivePitcherRow(rows, event.pitcherId, event.pitcherName, event.pitchingTeamId);
      row.pitches += 1;

      if (event.result === "ball") {
        row.balls += 1;
      } else {
        row.strikes += 1;
      }

      continue;
    }

    if (event.type === "runScored") {
      const row = getLivePitcherRow(
        rows,
        event.responsiblePitcherId,
        event.responsiblePitcherName,
        event.responsiblePitcherTeamId,
      );
      row.R += 1;
      row.ER += 1;
      continue;
    }

    if (event.type !== "plateAppearanceResult") {
      continue;
    }

    const row = getLivePitcherRow(rows, event.pitcherId, event.pitcherName, event.pitchingTeamId);
    row.outsPitched += Math.max(0, event.outsAfter - event.outsBefore);

    if (hitResults.has(event.result)) {
      row.H += 1;
    }

    if (event.result === "homerun") {
      row.HR += 1;
    }

    if (event.result === "walk") {
      row.BB += 1;
    }

    if (event.result === "strikeout") {
      row.SO += 1;
    }

  }

  return rowsByTeam(rows, awayTeamId, homeTeamId);
}

function getLiveBatterRow(
  rows: Map<string, BatterGameStats>,
  playerId: string,
  playerName: string,
  teamId: string,
): BatterGameStats {
  const existing = rows.get(playerId);

  if (existing) {
    return existing;
  }

  const row: BatterGameStats = {
    playerId,
    playerName,
    teamId,
    AB: 0,
    H: 0,
    HR: 0,
    RBI: 0,
    BB: 0,
    SO: 0,
    R: 0,
  };
  rows.set(playerId, row);
  return row;
}

function getLivePitcherRow(
  rows: Map<string, PitcherGameStats>,
  playerId: string,
  playerName: string,
  teamId: string,
): PitcherGameStats {
  const existing = rows.get(playerId);

  if (existing) {
    return existing;
  }

  const row: PitcherGameStats = {
    playerId,
    playerName,
    teamId,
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
  };
  rows.set(playerId, row);
  return row;
}

function rowsByTeam<T extends { teamId: string }>(
  rows: Map<string, T>,
  awayTeamId: string,
  homeTeamId: string,
): Record<string, T[]> {
  return {
    [awayTeamId]: [...rows.values()].filter((row) => row.teamId === awayTeamId),
    [homeTeamId]: [...rows.values()].filter((row) => row.teamId === homeTeamId),
  };
}

function BattingTable({
  title,
  rows,
}: {
  title: string;
  rows: GameResultType["battingStats"][string];
}) {
  return (
    <div>
      <h3>{title}</h3>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>球員</th>
              <th>AB</th>
              <th>H</th>
              <th>HR</th>
              <th>RBI</th>
              <th>BB</th>
              <th>SO</th>
              <th>R</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.playerId}>
                <td>{row.playerName}</td>
                <td>{row.AB}</td>
                <td>{row.H}</td>
                <td>{row.HR}</td>
                <td>{row.RBI}</td>
                <td>{row.BB}</td>
                <td>{row.SO}</td>
                <td>{row.R}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PitchingTable({
  title,
  rows,
}: {
  title: string;
  rows: GameResultType["pitchingStats"][string];
}) {
  return (
    <div>
      <h3>{title}</h3>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>投手</th>
              <th>DEC</th>
              <th>IP</th>
              <th>P</th>
              <th>H</th>
              <th>R</th>
              <th>ER</th>
              <th>BB</th>
              <th>SO</th>
              <th>HR</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.playerId}>
                <td>{row.playerName}</td>
                <td>{row.decision}</td>
                <td>{formatInningsPitched(row.outsPitched)}</td>
                <td>{row.pitches}</td>
                <td>{row.H}</td>
                <td>{row.R}</td>
                <td>{row.ER}</td>
                <td>{row.BB}</td>
                <td>{row.SO}</td>
                <td>{row.HR}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
