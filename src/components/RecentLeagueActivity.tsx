import type { DevelopmentLogEntry, RosterTransactionLogEntry } from "../types/baseball";
import { CollapsibleSection } from "./CollapsibleSection";

interface RecentLeagueActivityProps {
  developmentLog: DevelopmentLogEntry[];
  playerTeamId: string;
  rosterTransactionLog: RosterTransactionLogEntry[];
}

const attributeLabels: Record<string, string> = {
  contact: "打擊",
  power: "長打",
  eye: "選球",
  speed: "速度",
  defense: "守備",
  stuff: "球威",
  control: "控球",
  stamina: "體力",
  movement: "尾勁",
};

export function RecentLeagueActivity({
  developmentLog,
  playerTeamId,
  rosterTransactionLog,
}: RecentLeagueActivityProps) {
  const playerDevelopment = developmentLog
    .filter((entry) => entry.teamId === playerTeamId)
    .slice(-5)
    .reverse();
  const aiTransactions = rosterTransactionLog
    .filter((entry) => entry.isAuto)
    .slice(-5)
    .reverse();

  return (
    <CollapsibleSection
      className="activity-panel"
      id="recent-activity"
      subtitle="成長與 AI 升降"
      title="近期異動"
    >
      <div className="activity-list">
        <h3>玩家二軍成長</h3>
        {playerDevelopment.length === 0 ? (
          <p className="empty-note">尚無能力提升紀錄。</p>
        ) : (
          <ul>
            {playerDevelopment.map((entry) => (
              <li key={entry.id}>
                {entry.playerName} {attributeLabels[entry.attribute] ?? entry.attribute}{" "}
                {entry.oldValue}→{entry.newValue}
                <span>{entry.reason}</span>
              </li>
            ))}
          </ul>
        )}

        <h3>最近 AI 異動</h3>
        {aiTransactions.length === 0 ? (
          <p className="empty-note">尚無 AI 自動升降。</p>
        ) : (
          <ul>
            {aiTransactions.map((entry) => (
              <li key={entry.id}>
                {entry.teamName}：{entry.promotedPlayerName} 升上一軍，{entry.demotedPlayerName} 下放二軍
                <span>{entry.reason}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </CollapsibleSection>
  );
}
