import { useEffect, useMemo, useRef, useState } from "react";
import type {
  BaseSnapshot,
  GameEvent,
  GameResult as GameResultType,
  PitchEvent,
  PlaybackMode,
  PlaybackSpeed,
} from "../types/baseball";
import { formatInningsPitched } from "../game/statCalculator";

interface GameResultProps {
  result: GameResultType;
  playerTeamId: string;
  onBack: () => void;
  onPlaybackComplete: () => void;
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

export function GameResult({ result, playerTeamId, onBack, onPlaybackComplete }: GameResultProps) {
  const awayBatting = result.battingStats[result.awayTeamId] ?? [];
  const homeBatting = result.battingStats[result.homeTeamId] ?? [];
  const awayPitching = result.pitchingStats[result.awayTeamId] ?? [];
  const homePitching = result.pitchingStats[result.homeTeamId] ?? [];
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
  const currentCount = latestPitch ? `${latestPitch.ballsAfter}壞${latestPitch.strikesAfter}好` : "-";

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
        </div>
      </section>

      <section className="score-panel">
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
        <div>
          <span>出局數 / 壘包</span>
          <strong>
            {currentOuts} 出局，{basesLabel(currentBases)}
          </strong>
        </div>
        <div>
          <span>目前球數</span>
          <strong>{activePlaybackMode === "pitch" ? currentCount : "逐半局模式"}</strong>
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
          <span>{isComplete ? "失誤目前固定為 0" : "比賽結束後顯示"}</span>
        </div>
        {isComplete ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>球隊</th>
                  {Array.from({ length: result.inningsPlayed }, (_, index) => (
                    <th key={index + 1}>{index + 1}</th>
                  ))}
                  <th>R</th>
                  <th>H</th>
                  <th>E</th>
                </tr>
              </thead>
              <tbody>
                {[result.lines.away, result.lines.home].map((line) => (
                  <tr key={line.teamId}>
                    <td>{line.teamName}</td>
                    {Array.from({ length: result.inningsPlayed }, (_, index) => (
                      <td key={index + 1}>{line.innings[index] ?? 0}</td>
                    ))}
                    <td>{line.runs}</td>
                    <td>{line.hits}</td>
                    <td>{line.errors}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty-message">比賽進行中，完整 Box Score 將於比賽結束後顯示。</p>
        )}
      </section>

      <section className="section">
        <div className="section-heading">
          <h2>打者統計</h2>
          <span>{isComplete ? "AB / H / HR / RBI / BB / SO / R" : "比賽結束後顯示"}</span>
        </div>
        {isComplete ? (
          <div className="stat-columns">
            <BattingTable title={result.awayTeamName} rows={awayBatting} />
            <BattingTable title={result.homeTeamName} rows={homeBatting} />
          </div>
        ) : (
          <p className="empty-message">球員統計將於比賽結束後顯示。</p>
        )}
      </section>

      <section className="section">
        <div className="section-heading">
          <h2>投手統計</h2>
          <span>{isComplete ? "IP / H / R / ER / BB / SO / HR" : "比賽結束後顯示"}</span>
        </div>
        {isComplete ? (
          <div className="stat-columns">
            <PitchingTable title={result.awayTeamName} rows={awayPitching} />
            <PitchingTable title={result.homeTeamName} rows={homePitching} />
          </div>
        ) : (
          <p className="empty-message">球員統計將於比賽結束後顯示。</p>
        )}
      </section>

      {isComplete ? (
        <section className="page-actions">
          <button className="primary-button" onClick={onBack} type="button">
            返回球隊總覽
          </button>
        </section>
      ) : null}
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

function basesLabel(bases: BaseSnapshot): string {
  const occupied = [
    bases.first ? "一壘" : null,
    bases.second ? "二壘" : null,
    bases.third ? "三壘" : null,
  ].filter(Boolean);

  return occupied.length > 0 ? occupied.join("、") : "壘上無人";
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
              <th>IP</th>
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
                <td>{formatInningsPitched(row.outsPitched)}</td>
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
