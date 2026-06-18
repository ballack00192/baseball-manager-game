import type { GameResult as GameResultType } from "../types/baseball";
import { formatInningsPitched } from "../game/statCalculator";

interface GameResultProps {
  result: GameResultType;
  playerTeamId: string;
  onBack: () => void;
}

function teamResultLabel(result: GameResultType): string {
  if (result.isTie) {
    return "和局";
  }

  const winnerName =
    result.winnerTeamId === result.awayTeamId ? result.awayTeamName : result.homeTeamName;
  return `${winnerName} 獲勝`;
}

export function GameResult({ result, playerTeamId, onBack }: GameResultProps) {
  const awayBatting = result.battingStats[result.awayTeamId] ?? [];
  const homeBatting = result.battingStats[result.homeTeamId] ?? [];
  const awayPitching = result.pitchingStats[result.awayTeamId] ?? [];
  const homePitching = result.pitchingStats[result.homeTeamId] ?? [];
  const playerWon = !result.isTie && result.winnerTeamId === playerTeamId;

  return (
    <main className="layout">
      <header className="topbar">
        <div>
          <p className="eyebrow">比賽結果</p>
          <h1>
            {result.awayTeamName} {result.lines.away.runs}：{result.lines.home.runs}{" "}
            {result.homeTeamName}
          </h1>
          <p className="subtle">
            {teamResultLabel(result)}，{result.inningsPlayed} 局完成
            {playerWon ? "，你的球隊拿下勝利" : ""}
          </p>
        </div>
        <button className="primary-button" onClick={onBack} type="button">
          返回球隊總覽
        </button>
      </header>

      <section className="section">
        <div className="section-heading">
          <h2>Box Score</h2>
          <span>失誤目前固定為 0</span>
        </div>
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
      </section>

      <section className="section">
        <div className="section-heading">
          <h2>打者統計</h2>
          <span>AB / H / HR / RBI / BB / SO / R</span>
        </div>
        <div className="stat-columns">
          <BattingTable title={result.awayTeamName} rows={awayBatting} />
          <BattingTable title={result.homeTeamName} rows={homeBatting} />
        </div>
      </section>

      <section className="section">
        <div className="section-heading">
          <h2>投手統計</h2>
          <span>IP / H / R / ER / BB / SO / HR</span>
        </div>
        <div className="stat-columns">
          <PitchingTable title={result.awayTeamName} rows={awayPitching} />
          <PitchingTable title={result.homeTeamName} rows={homePitching} />
        </div>
      </section>

      <section className="section">
        <div className="section-heading">
          <h2>逐打席文字戰報</h2>
          <span>{result.playByPlay.length} 個打席</span>
        </div>
        <ol className="play-log">
          {result.playByPlay.map((play) => (
            <li key={play.id}>{play.text}</li>
          ))}
        </ol>
      </section>
    </main>
  );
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
