import type { Player, PlayerSeasonBattingStats, PlayerSeasonPitchingStats } from "../types/baseball";
import { formatInningsPitched } from "../game/statCalculator";
import {
  calculateBatterRates,
  calculatePitcherRates,
  formatAverage,
  formatDecimal,
  formatPercent,
  formatPitchingRecord,
  formatRatio,
} from "../game/seasonStatFormatters";

interface PlayerTableProps {
  players: Player[];
  battingStats: Record<string, PlayerSeasonBattingStats>;
  pitchingStats: Record<string, PlayerSeasonPitchingStats>;
}

export function PlayerTable({ players, battingStats, pitchingStats }: PlayerTableProps) {
  const batters = players.filter((player) => player.role === "batter");
  const pitchers = players.filter((player) => player.role === "pitcher");

  return (
    <section className="section">
      <div className="section-heading">
        <h2>球員列表</h2>
        <span>表格顯示賽季成績，能力值請移到姓名查看</span>
      </div>
      <h3>野手</h3>
      <div className="table-wrap">
        <table className="player-stats-table">
          <thead>
            <tr>
              <th>姓名</th>
              <th>年齡</th>
              <th>守位</th>
              <th>G</th>
              <th>AVG</th>
              <th>OPS</th>
              <th>HR</th>
              <th>RBI</th>
              <th>SB</th>
              <th>BB/SO</th>
              <th title="尚未記錄守備機會">守備率</th>
            </tr>
          </thead>
          <tbody>
            {batters.map((player) => {
              const stats = battingStats[player.id];
              const rates = calculateBatterRates(stats);

              return (
                <tr key={player.id}>
                  <td>
                    <span className="player-name-tooltip" title={batterTooltip(player)}>
                      {player.name}
                    </span>
                  </td>
                  <td className="numeric-cell">{player.age}</td>
                  <td>{player.position}</td>
                  <td className="numeric-cell">{stats?.G ?? 0}</td>
                  <td className="numeric-cell stat-rate">{formatAverage(rates.AVG)}</td>
                  <td className="numeric-cell stat-rate">{formatAverage(rates.OPS)}</td>
                  <td className="numeric-cell">{stats?.HR ?? 0}</td>
                  <td className="numeric-cell">{stats?.RBI ?? 0}</td>
                  <td className="numeric-cell">{stats?.SB ?? 0}</td>
                  <td className="numeric-cell">{formatRatio(stats?.BB ?? 0, stats?.SO ?? 0)}</td>
                  <td className="numeric-cell" title="尚未記錄守備機會">
                    —
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h3>投手</h3>
      <div className="table-wrap">
        <table className="player-stats-table">
          <thead>
            <tr>
              <th>姓名</th>
              <th>年齡</th>
              <th>定位</th>
              <th>G</th>
              <th>GS</th>
              <th>W-L</th>
              <th>ERA</th>
              <th>WHIP</th>
              <th>IP</th>
              <th>SO</th>
              <th>BB</th>
              <th>K/BB</th>
              <th>投球數</th>
              <th>好球率</th>
              <th title="尚未記錄守備機會">守備率</th>
            </tr>
          </thead>
          <tbody>
            {pitchers.map((player) => {
              const stats = pitchingStats[player.id];
              const rates = calculatePitcherRates(stats);

              return (
                <tr key={player.id}>
                  <td>
                    <span className="player-name-tooltip" title={pitcherTooltip(player)}>
                      {player.name}
                    </span>
                  </td>
                  <td className="numeric-cell">{player.age}</td>
                  <td>{player.position}</td>
                  <td className="numeric-cell">{stats?.G ?? 0}</td>
                  <td className="numeric-cell">{stats?.GS ?? 0}</td>
                  <td className="numeric-cell">
                    {formatPitchingRecord(stats?.W ?? 0, stats?.L ?? 0)}
                  </td>
                  <td className="numeric-cell stat-rate">{formatDecimal(rates.ERA)}</td>
                  <td className="numeric-cell stat-rate">{formatDecimal(rates.WHIP)}</td>
                  <td className="numeric-cell">
                    {formatInningsPitched(stats?.outsPitched ?? 0)}
                  </td>
                  <td className="numeric-cell">{stats?.SO ?? 0}</td>
                  <td className="numeric-cell">{stats?.BB ?? 0}</td>
                  <td className="numeric-cell">{formatRatio(stats?.SO ?? 0, stats?.BB ?? 0)}</td>
                  <td className="numeric-cell">{stats?.pitches ?? 0}</td>
                  <td className="numeric-cell">
                    {rates.strikeRate === null ? "—" : formatPercent(rates.strikeRate)}
                  </td>
                  <td className="numeric-cell" title="尚未記錄守備機會">
                    —
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function batterTooltip(player: Player): string {
  return [
    player.name,
    `年齡：${player.age}`,
    `守位：${player.position}`,
    `打擊：${player.contact}`,
    `長打：${player.power}`,
    `選球：${player.eye}`,
    `速度：${player.speed}`,
    `守備：${player.defense}`,
    `潛力：${player.potential}`,
    `打擊慣用：${player.battingHand}`,
  ].join("\n");
}

function pitcherTooltip(player: Player): string {
  return [
    player.name,
    `年齡：${player.age}`,
    `定位：${player.position}`,
    `球威：${player.stuff}`,
    `控球：${player.control}`,
    `體力：${player.stamina}`,
    `尾勁：${player.movement}`,
    `守備：${player.defense}`,
    `潛力：${player.potential}`,
    `投球慣用：${player.throwingHand}`,
  ].join("\n");
}
