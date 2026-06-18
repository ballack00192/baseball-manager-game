import type { League, Team } from "../types/baseball";
import { recordLabel } from "../game/statCalculator";
import { PlayerTable } from "./PlayerTable";
import { LeagueStandings } from "./LeagueStandings";

interface TeamOverviewProps {
  league: League;
  playerTeam: Team;
  nextOpponent: Team;
  onStartGame: () => void;
  onRestartLeague: () => void;
}

export function TeamOverview({
  league,
  playerTeam,
  nextOpponent,
  onStartGame,
  onRestartLeague,
}: TeamOverviewProps) {
  return (
    <main className="layout">
      <header className="topbar">
        <div>
          <p className="eyebrow">{league.name}</p>
          <h1>{playerTeam.name}</h1>
          <p className="subtle">純文字棒球隊養成／經營模擬 MVP</p>
        </div>
        <button className="ghost-button" onClick={onRestartLeague} type="button">
          重新開始新聯盟
        </button>
      </header>

      <section className="score-panel">
        <div>
          <span>目前戰績</span>
          <strong>{recordLabel(playerTeam.record)}</strong>
        </div>
        <div>
          <span>已進行比賽</span>
          <strong>{league.gamesPlayed}</strong>
        </div>
        <div>
          <span>下一場對戰</span>
          <strong>{nextOpponent.name}</strong>
        </div>
        <button className="primary-button" onClick={onStartGame} type="button">
          開始下一場比賽
        </button>
      </section>

      <div className="grid">
        <div>
          <PlayerTable
            battingStats={league.playerSeasonStats.batting}
            pitchingStats={league.playerSeasonStats.pitching}
            players={playerTeam.players}
          />
        </div>
        <LeagueStandings teams={league.teams} playerTeamId={playerTeam.id} />
      </div>
    </main>
  );
}
