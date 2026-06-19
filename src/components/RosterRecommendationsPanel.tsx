import type { RosterRecommendation } from "../types/baseball";
import { recommendationLabel } from "../game/rosterRecommendations";
import { CollapsibleSection } from "./CollapsibleSection";

interface RosterRecommendationsPanelProps {
  gamesPlayed: number;
  recommendations: RosterRecommendation[];
  onConfirmSwap: (recommendation: RosterRecommendation) => void;
  onDismiss: (recommendationId: string) => void;
}

export function RosterRecommendationsPanel({
  gamesPlayed,
  recommendations,
  onConfirmSwap,
  onDismiss,
}: RosterRecommendationsPanelProps) {
  const isBuildingSample = gamesPlayed < 5;

  return (
    <CollapsibleSection
      className="recommendation-panel"
      id="roster-recommendations"
      subtitle="玩家球隊僅提供建議，不會自動升降"
      title="升降建議"
    >
      {isBuildingSample || recommendations.length === 0 ? (
        <p className="empty-note">資料累積中，暫無明確升降建議。</p>
      ) : (
        <div className="recommendation-list">
          {recommendations.map((recommendation) => (
            <article className="recommendation-card" key={recommendation.id}>
              <div>
                <span className="recommendation-type">{recommendationLabel(recommendation.type)}</span>
                <h3>
                  升上 {recommendation.promotedPlayerName}，下放 {recommendation.demotedPlayerName}
                </h3>
                <p>建議分數：{recommendation.score}</p>
                <p className="recommendation-warning">按下確認後會立即執行此組一換一升降。</p>
              </div>
              <ul>
                {recommendation.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
              <div className="recommendation-actions">
                <button
                  className="primary-button compact-button"
                  onClick={() => onConfirmSwap(recommendation)}
                  type="button"
                >
                  確認交換
                </button>
                <button
                  className="ghost-button compact-button"
                  onClick={() => onDismiss(recommendation.id)}
                  type="button"
                >
                  關閉
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </CollapsibleSection>
  );
}
