import type { ReactNode } from "react";
import type {
  MinorLeagueSeasonBattingStats,
  MinorLeagueSeasonPitchingStats,
  Player,
  PitcherFatigueState,
  PitcherPosition,
  PlayerSeasonBattingStats,
  PlayerSeasonPitchingStats,
} from "../types/baseball";
import { getRosterLockRemaining } from "../game/rosterManagement";
import {
  getPitcherFatigueLabel,
} from "../game/pitcherFatigue";
import { formatInningsPitched } from "../game/statCalculator";
import {
  type BattingRateStats,
  type PitchingRateStats,
  calculateBatterRates,
  calculatePitcherRates,
  formatAverage,
  formatDecimal,
  formatPercent,
  formatPitchingRecord,
  formatRatio,
} from "../game/seasonStatFormatters";
import { CollapsibleSection } from "./CollapsibleSection";

interface PlayerTableProps {
  players: Player[];
  battingStats: Record<string, PlayerSeasonBattingStats>;
  pitchingStats: Record<string, PlayerSeasonPitchingStats>;
  minorBattingStats: Record<string, MinorLeagueSeasonBattingStats>;
  minorPitchingStats: Record<string, MinorLeagueSeasonPitchingStats>;
  pitcherFatigue: Record<string, PitcherFatigueState>;
  startingRotation: string[];
  selectedMinorPlayerId: string | null;
  rosterMessage: string | null;
  currentGamesPlayed: number;
  onPromoteRequest: (playerId: string) => void;
  onSwapWithMajor: (playerId: string) => void;
  onPitcherRoleChange: (playerId: string, position: PitcherPosition) => void;
  onCancelRosterSwap: () => void;
  onOpenPlayerCard?: (playerId: string) => void;
}

export function PlayerTable({
  players,
  battingStats,
  pitchingStats,
  minorBattingStats,
  minorPitchingStats,
  pitcherFatigue,
  startingRotation,
  selectedMinorPlayerId,
  rosterMessage,
  currentGamesPlayed,
  onPromoteRequest,
  onSwapWithMajor,
  onPitcherRoleChange,
  onCancelRosterSwap,
  onOpenPlayerCard,
}: PlayerTableProps) {
  const selectedMinorPlayer = selectedMinorPlayerId
    ? players.find((player) => player.id === selectedMinorPlayerId)
    : null;
  const majorPlayers = players.filter((player) => player.rosterStatus === "major");
  const minorPlayers = players.filter((player) => player.rosterStatus === "minor");
  const majorBatters = majorPlayers.filter((player) => player.role === "batter");
  const majorPitchers = majorPlayers.filter((player) => player.role === "pitcher");
  const minorBatters = minorPlayers.filter((player) => player.role === "batter");
  const minorPitchers = minorPlayers.filter((player) => player.role === "pitcher");

  return (
    <CollapsibleSection
      id="player-tables"
      subtitle="表格顯示賽季成績，能力值請移到姓名查看"
      title="球員列表"
    >
      <div className="roster-swap-panel">
        <span>一軍名單 {majorPlayers.length} / 28</span>
        <span>二軍名單 {minorPlayers.length}</span>
        {rosterMessage ? <strong>{rosterMessage}</strong> : null}
        {selectedMinorPlayer ? (
          <button className="ghost-button compact-button" onClick={onCancelRosterSwap} type="button">
            取消交換
          </button>
        ) : null}
      </div>

      <h3>一軍野手</h3>
      <BatterTable
        scrollClassName="major-table-scroll"
        players={majorBatters}
        battingStats={battingStats}
        onOpenPlayerCard={onOpenPlayerCard}
        renderAction={(player) =>
          selectedMinorPlayer?.role === "batter" ? (
            <RosterAction
              currentGamesPlayed={currentGamesPlayed}
              label="與此球員交換"
              onClick={() => onSwapWithMajor(player.id)}
              player={player}
            />
          ) : null
        }
      />

      <h3>一軍投手</h3>
      <PitcherTable
        scrollClassName="major-table-scroll"
        pitchingStats={pitchingStats}
        players={majorPitchers}
        onOpenPlayerCard={onOpenPlayerCard}
        onPitcherRoleChange={onPitcherRoleChange}
        pitcherFatigue={pitcherFatigue}
        startingRotation={startingRotation}
        renderAction={(player) =>
          selectedMinorPlayer?.role === "pitcher" ? (
            <RosterAction
              currentGamesPlayed={currentGamesPlayed}
              label="與此球員交換"
              onClick={() => onSwapWithMajor(player.id)}
              player={player}
            />
          ) : null
        }
      />

      <h3>二軍野手</h3>
      <p className="minor-stats-note">二軍成績為簡化累積數據。</p>
      <BatterTable
        scrollClassName="minor-table-scroll"
        players={minorBatters}
        battingStats={minorBattingStats}
        onOpenPlayerCard={onOpenPlayerCard}
        renderAction={(player) => (
          <RosterAction
            currentGamesPlayed={currentGamesPlayed}
            disabled={Boolean(selectedMinorPlayerId)}
            label="升上一軍"
            onClick={() => onPromoteRequest(player.id)}
            player={player}
          />
        )}
      />

      <h3>二軍投手</h3>
      <PitcherTable
        scrollClassName="minor-table-scroll"
        pitchingStats={minorPitchingStats}
        players={minorPitchers}
        onOpenPlayerCard={onOpenPlayerCard}
        onPitcherRoleChange={onPitcherRoleChange}
        pitcherFatigue={pitcherFatigue}
        startingRotation={startingRotation}
        renderAction={(player) => (
          <RosterAction
            currentGamesPlayed={currentGamesPlayed}
            disabled={Boolean(selectedMinorPlayerId)}
            label="升上一軍"
            onClick={() => onPromoteRequest(player.id)}
            player={player}
          />
        )}
        showPitchingRecord={false}
      />
    </CollapsibleSection>
  );
}

function RosterAction({
  currentGamesPlayed,
  disabled = false,
  label,
  onClick,
  player,
}: {
  currentGamesPlayed: number;
  disabled?: boolean;
  label: string;
  onClick: () => void;
  player: Player;
}) {
  const remaining = getRosterLockRemaining(player, currentGamesPlayed);

  if (remaining > 0) {
    return <span className="roster-lock-badge">冷卻 {remaining} 場</span>;
  }

  return (
    <button className="ghost-button compact-button" disabled={disabled} onClick={onClick} type="button">
      {label}
    </button>
  );
}

function BatterTable({
  players,
  battingStats,
  renderAction,
  scrollClassName,
  onOpenPlayerCard,
}: {
  players: Player[];
  battingStats: Record<string, BattingRateStats>;
  renderAction: (player: Player) => ReactNode;
  scrollClassName: string;
  onOpenPlayerCard?: (playerId: string) => void;
}) {
  return (
      <div className={`table-wrap player-table-scroll ${scrollClassName}`}>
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
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {players.map((player) => {
              const stats = battingStats[player.id];
              const rates = calculateBatterRates(stats);

              return (
                <tr key={player.id}>
                  <td>
                    <button
                      className="player-name-button"
                      onClick={() => onOpenPlayerCard?.(player.id)}
                      title={batterTooltip(player)}
                      type="button"
                    >
                      {player.name}
                    </button>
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
                  <td>{renderAction(player)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
  );
}

function PitcherTable({
  players,
  pitchingStats,
  pitcherFatigue,
  onPitcherRoleChange,
  renderAction,
  scrollClassName,
  showPitchingRecord = true,
  startingRotation,
  onOpenPlayerCard,
}: {
  players: Player[];
  pitchingStats: Record<string, PitchingRateStats>;
  pitcherFatigue: Record<string, PitcherFatigueState>;
  onPitcherRoleChange: (playerId: string, position: PitcherPosition) => void;
  renderAction: (player: Player) => ReactNode;
  scrollClassName: string;
  showPitchingRecord?: boolean;
  startingRotation: string[];
  onOpenPlayerCard?: (playerId: string) => void;
}) {
  return (
      <div className={`table-wrap player-table-scroll ${scrollClassName}`}>
        <table className="player-stats-table">
          <thead>
            <tr>
              <th>姓名</th>
              <th>年齡</th>
              <th>定位</th>
              <th>輪值</th>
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
              <th>狀態</th>
              <th>最近</th>
              <th>連投</th>
              <th title="尚未記錄守備機會">守備率</th>
              <th>角色調整</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {players.map((player) => {
              const stats = pitchingStats[player.id];
              const rates = calculatePitcherRates(stats);
              const rotationIndex = startingRotation.indexOf(player.id);
              const fatigue = {
                playerId: player.id,
                fatigue: pitcherFatigue[player.id]?.fatigue ?? 0,
                restDays: pitcherFatigue[player.id]?.restDays ?? 0,
                pitchesLastGame: pitcherFatigue[player.id]?.pitchesLastGame ?? 0,
                lastPitchedGame: pitcherFatigue[player.id]?.lastPitchedGame,
                consecutiveGames: pitcherFatigue[player.id]?.consecutiveGames ?? 0,
              };

              return (
                <tr key={player.id}>
                  <td>
                    <button
                      className="player-name-button"
                      onClick={() => onOpenPlayerCard?.(player.id)}
                      title={pitcherTooltip(player)}
                      type="button"
                    >
                      {player.name}
                    </button>
                  </td>
                  <td className="numeric-cell">{player.age}</td>
                  <td>{player.position}</td>
                  <td>{rotationIndex >= 0 && player.rosterStatus === "major" ? `SP${rotationIndex + 1}` : "—"}</td>
                  <td className="numeric-cell">{stats?.G ?? 0}</td>
                  <td className="numeric-cell">{stats?.GS ?? 0}</td>
                  <td className="numeric-cell">
                    {showPitchingRecord && stats && "W" in stats
                      ? formatPitchingRecord(stats.W, stats.L)
                      : "—"}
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
                  <td title={pitcherFatigueTooltip(fatigue)}>{getPitcherFatigueLabel(fatigue)}</td>
                  <td className="numeric-cell">{fatigue.pitchesLastGame}</td>
                  <td className="numeric-cell">{fatigue.consecutiveGames}</td>
                  <td className="numeric-cell" title="尚未記錄守備機會">
                    —
                  </td>
                  <td>
                    <select
                      aria-label={`${player.name} 投手角色`}
                      onChange={(event) =>
                        onPitcherRoleChange(player.id, event.target.value as PitcherPosition)
                      }
                      value={player.position}
                    >
                      <option value="SP">SP</option>
                      <option value="RP">RP</option>
                      <option value="CP">CP</option>
                    </select>
                  </td>
                  <td>{renderAction(player)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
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

function pitcherFatigueTooltip(state: PitcherFatigueState): string {
  return [
    `疲勞值：${state.fatigue.toFixed(1)}`,
    `休息場數：${state.restDays}`,
    `最近投球數：${state.pitchesLastGame}`,
    `連續登板：${state.consecutiveGames}`,
    `最近登板場次：${state.lastPitchedGame ?? "—"}`,
  ].join("\n");
}
