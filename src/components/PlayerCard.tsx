import type {
  AwardAttributeGain,
  DevelopmentLogEntry,
  League,
  MinorLeagueSeasonBattingStats,
  MinorLeagueSeasonPitchingStats,
  Player,
  PlayerSeasonBattingStats,
  PlayerSeasonPitchingStats,
} from "../types/baseball";
import { getPlayerAwardGains, getPlayerAwardHistory } from "../game/recordBook";
import { getRosterLockRemaining } from "../game/rosterManagement";
import { formatInningsPitched } from "../game/statCalculator";
import { calculateBatterRates, calculatePitcherRates, formatAverage, formatDecimal } from "../game/seasonStatFormatters";

interface PlayerCardProps {
  league: League;
  player: Player;
  onClose: () => void;
}

export function PlayerCard({ league, onClose, player }: PlayerCardProps) {
  const team = league.teams.find((candidate) => candidate.players.some((teamPlayer) => teamPlayer.id === player.id));
  const playerAwards = getPlayerAwardHistory(league, player.id);
  const awardGains = getPlayerAwardGains(playerAwards);
  const developmentRows = (league.developmentLog ?? [])
    .filter((entry) => entry.playerId === player.id)
    .slice(0, 5);
  const lockRemaining = getRosterLockRemaining(player, league.gamesPlayed);
  const seasonBatting = player.rosterStatus === "minor"
    ? league.minorLeagueSeasonStats?.batting?.[player.id]
    : league.playerSeasonStats?.batting?.[player.id];
  const seasonPitching = player.rosterStatus === "minor"
    ? league.minorLeagueSeasonStats?.pitching?.[player.id]
    : league.playerSeasonStats?.pitching?.[player.id];
  const regularStats = player.role === "batter"
    ? league.careerRegularStats?.batting?.[player.id]
    : league.careerRegularStats?.pitching?.[player.id];
  const postseasonStats = player.role === "batter"
    ? league.careerPostseasonStats?.batting?.[player.id]
    : league.careerPostseasonStats?.pitching?.[player.id];

  return (
    <div aria-modal="true" className="modal-backdrop" role="dialog">
      <div className="player-card-modal">
        <div className="player-card-header">
          <div>
            <p className="eyebrow">{team?.name ?? "未知球隊"}</p>
            <h2>{player.name}</h2>
            <p className="subtle">
              {player.rosterStatus === "major" ? "一軍" : "二軍"}｜{player.role === "pitcher" ? "投手角色" : "守位"} {player.position}
              {lockRemaining > 0 ? `｜升降冷卻 ${lockRemaining} 場` : ""}
            </p>
          </div>
          <button className="ghost-button compact-button" onClick={onClose} type="button">
            關閉
          </button>
        </div>

        <div className="player-card-grid">
          <section>
            <h3>目前能力值</h3>
            <dl className="player-card-stat-list">
              {player.role === "batter" ? (
                <>
                  <StatItem label="打擊 contact" value={player.contact} />
                  <StatItem label="長打 power" value={player.power} />
                  <StatItem label="選球 eye" value={player.eye} />
                  <StatItem label="速度 speed" value={player.speed} />
                  <StatItem label="守備 defense" value={player.defense} />
                </>
              ) : (
                <>
                  <StatItem label="球威 stuff" value={player.stuff} />
                  <StatItem label="控球 control" value={player.control} />
                  <StatItem label="尾勁 movement" value={player.movement} />
                  <StatItem label="體力 stamina" value={player.stamina} />
                  <StatItem label="守備 defense" value={player.defense} />
                </>
              )}
            </dl>
          </section>

          <section>
            <h3>本季成績</h3>
            <p>{player.role === "batter" ? battingSummary(seasonBatting) : pitchingSummary(seasonPitching)}</p>
          </section>

          <section>
            <h3>生涯例行賽</h3>
            <p>
              {player.role === "batter"
                ? battingSummary(regularStats as PlayerSeasonBattingStats | undefined)
                : pitchingSummary(regularStats as PlayerSeasonPitchingStats | undefined)}
            </p>
          </section>

          <section>
            <h3>生涯季後賽</h3>
            <p>
              {player.role === "batter"
                ? battingSummary(postseasonStats as PlayerSeasonBattingStats | undefined)
                : pitchingSummary(postseasonStats as PlayerSeasonPitchingStats | undefined)}
            </p>
          </section>

          <section>
            <h3>獎項累積能力提升</h3>
            <p>{awardGains.length > 0 ? formatAwardGains(awardGains) : "—"}</p>
          </section>

          <section>
            <h3>最近成長紀錄</h3>
            {developmentRows.length === 0 ? (
              <p>—</p>
            ) : (
              <ul className="player-card-list">
                {developmentRows.map((entry) => (
                  <li key={entry.id}>
                    第 {entry.gameNumber} 場：{attributeLabel(entry.attribute)} {entry.oldValue} → {entry.newValue}
                    （{entry.reason}）
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="player-card-awards">
          <h3>獎項紀錄</h3>
          {playerAwards.length === 0 ? (
            <p className="empty-note">尚無獎項紀錄。</p>
          ) : (
            <ul className="player-card-list">
              {playerAwards.map((award) => (
                <li key={award.id}>
                  第 {award.seasonYear} 季 {award.awardName}｜{award.keyStats}｜能力提升：
                  {formatAwardGains(award.attributeGains)}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function StatItem({ label, value }: { label: string; value: number }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  );
}

function battingSummary(stats: PlayerSeasonBattingStats | MinorLeagueSeasonBattingStats | undefined): string {
  if (!stats) return "—";
  const rates = calculateBatterRates(stats);
  return `G ${stats.G} / PA ${stats.PA} / HR ${stats.HR} / RBI ${stats.RBI} / SB ${stats.SB} / AVG ${formatAverage(rates.AVG)} / OPS ${formatAverage(rates.OPS)}`;
}

function pitchingSummary(stats: PlayerSeasonPitchingStats | MinorLeagueSeasonPitchingStats | undefined): string {
  if (!stats) return "—";
  const rates = calculatePitcherRates(stats);
  const decisions = "W" in stats ? `W ${stats.W} / L ${stats.L} / HLD ${stats.HLD} / SV ${stats.SV} / ` : "";
  return `G ${stats.G} / GS ${stats.GS} / ${decisions}IP ${formatInningsPitched(stats.outsPitched)} / ERA ${formatDecimal(rates.ERA)} / WHIP ${formatDecimal(rates.WHIP)} / SO ${stats.SO}`;
}

function formatAwardGains(gains: AwardAttributeGain[]): string {
  return gains.length > 0
    ? gains.map((gain) => `${attributeLabel(gain.attribute)} +${gain.amount}`).join("、")
    : "—";
}

function attributeLabel(attribute: DevelopmentLogEntry["attribute"]): string {
  if (attribute === "contact") return "打擊";
  if (attribute === "power") return "長打";
  if (attribute === "eye") return "選球";
  if (attribute === "speed") return "速度";
  if (attribute === "defense") return "守備";
  if (attribute === "stuff") return "球威";
  if (attribute === "control") return "控球";
  if (attribute === "stamina") return "體力";
  return "尾勁";
}
