export interface MatchupPlayer {
  name: string;
  teamName: string;
}

interface MatchupCardProps {
  batter: MatchupPlayer | null;
  pitcher: MatchupPlayer | null;
}

export function MatchupCard({ batter, pitcher }: MatchupCardProps) {
  return (
    <div className="status-card matchup-card">
      <h3>目前對戰</h3>
      <MatchupRow label="投手" player={pitcher} />
      <MatchupRow label="打者" player={batter} />
    </div>
  );
}

function MatchupRow({ label, player }: { label: string; player: MatchupPlayer | null }) {
  return (
    <div className="matchup-row">
      <span className="matchup-role">{label}</span>
      <div>
        <span className="matchup-team">隊伍：{player?.teamName ?? "等待比賽開始"}</span>
        <strong className="matchup-name">姓名：{player?.name ?? "等待比賽開始"}</strong>
      </div>
    </div>
  );
}
