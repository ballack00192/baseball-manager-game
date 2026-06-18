import type { Team } from "../types/baseball";
import { recordLabel, sortTeamsByStanding, winningPercentage } from "../game/statCalculator";

interface LeagueStandingsProps {
  teams: Team[];
  playerTeamId: string;
}

export function LeagueStandings({ teams, playerTeamId }: LeagueStandingsProps) {
  const sortedTeams = sortTeamsByStanding(teams);

  return (
    <section className="section">
      <div className="section-heading">
        <h2>聯盟排名</h2>
        <span>依勝率排序</span>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>球隊</th>
              <th>戰績</th>
              <th>勝率</th>
            </tr>
          </thead>
          <tbody>
            {sortedTeams.map((team, index) => (
              <tr key={team.id} className={team.id === playerTeamId ? "highlight-row" : undefined}>
                <td>{index + 1}</td>
                <td>{team.name}</td>
                <td>{recordLabel(team.record)}</td>
                <td>{winningPercentage(team.record).toFixed(3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
