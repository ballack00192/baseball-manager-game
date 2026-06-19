import type { HalfSeason, League } from "../types/baseball";
import { recordLabel } from "../game/statCalculator";
import { calculateStandings } from "../game/schedule";
import { CollapsibleSection } from "./CollapsibleSection";

interface LeagueStandingsProps {
  half?: HalfSeason;
  league: League;
  playerTeamId: string;
  sectionId?: string;
  title?: string;
}

export function LeagueStandings({
  half,
  league,
  playerTeamId,
  sectionId,
  title = "聯盟排名",
}: LeagueStandingsProps) {
  const sortedTeams = calculateStandings(league, half);

  return (
    <CollapsibleSection id={sectionId ?? `standings-${half ?? "annual"}`} subtitle="勝率 / 勝差" title={title}>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>球隊</th>
              <th>戰績</th>
              <th>勝率</th>
              <th>勝差</th>
            </tr>
          </thead>
          <tbody>
            {sortedTeams.map((team, index) => (
              <tr key={team.teamId} className={team.teamId === playerTeamId ? "highlight-row" : undefined}>
                <td>{index + 1}</td>
                <td>{team.teamName}</td>
                <td>{recordLabel(team.record)}</td>
                <td>{team.winningPercentage.toFixed(3)}</td>
                <td>{team.gamesBack === 0 ? "—" : team.gamesBack.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </CollapsibleSection>
  );
}
