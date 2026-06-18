import type { RosterRecommendation } from "../types/baseball";
import { recommendationLabel } from "../game/rosterRecommendations";

interface RosterRecommendationsPanelProps {
  gamesPlayed: number;
  recommendations: RosterRecommendation[];
  onStartSwap: (recommendation: RosterRecommendation) => void;
}

export function RosterRecommendationsPanel({
  gamesPlayed,
  recommendations,
  onStartSwap,
}: RosterRecommendationsPanelProps) {
  const isBuildingSample = gamesPlayed < 5;

  return (
    <section className="section recommendation-panel">
      <div className="section-heading">
        <h2>升降建議</h2>
        <span>玩家球隊僅提供建議，不會自動升降</span>
      </div>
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
              </div>
              <ul>
                {recommendation.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
              <button
                className="ghost-button compact-button"
                onClick={() => onStartSwap(recommendation)}
                type="button"
              >
                開始交換
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
