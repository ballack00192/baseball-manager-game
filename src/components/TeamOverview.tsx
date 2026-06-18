import { useState } from "react";
import type { League, Team } from "../types/baseball";
import { recordLabel } from "../game/statCalculator";
import { isRosterLocked, swapRosterStatus } from "../game/rosterManagement";
import { PlayerTable } from "./PlayerTable";
import { LeagueStandings } from "./LeagueStandings";

interface TeamOverviewProps {
  league: League;
  playerTeam: Team;
  nextOpponent: Team;
  onRosterChange: (team: Team) => void;
  onStartGame: () => void;
  onRestartLeague: () => void;
}

export function TeamOverview({
  league,
  playerTeam,
  nextOpponent,
  onRosterChange,
  onStartGame,
  onRestartLeague,
}: TeamOverviewProps) {
  const [selectedMinorPlayerId, setSelectedMinorPlayerId] = useState<string | null>(null);
  const [rosterMessage, setRosterMessage] = useState<string | null>(null);

  const handlePromoteRequest = (playerId: string) => {
    const player = playerTeam.players.find((candidate) => candidate.id === playerId);

    if (!player || isRosterLocked(player, league.gamesPlayed)) {
      setSelectedMinorPlayerId(null);
      setRosterMessage("該球員仍在升降冷卻中");
      return;
    }

    setSelectedMinorPlayerId(playerId);
    setRosterMessage("請選擇一名同角色一軍球員下放");
  };

  const handleSwap = (majorPlayerId: string) => {
    if (!selectedMinorPlayerId) {
      return;
    }

    const selectedMinorPlayer = playerTeam.players.find((player) => player.id === selectedMinorPlayerId);

    if (!selectedMinorPlayer || isRosterLocked(selectedMinorPlayer, league.gamesPlayed)) {
      setSelectedMinorPlayerId(null);
      setRosterMessage("該二軍球員仍在升降冷卻中");
      return;
    }

    const result = swapRosterStatus(
      playerTeam,
      majorPlayerId,
      selectedMinorPlayerId,
      league.gamesPlayed,
    );

    if (!result.team) {
      setRosterMessage(result.error ?? "交換失敗");
      return;
    }

    onRosterChange(result.team);
    setSelectedMinorPlayerId(null);
    setRosterMessage("名單交換完成");
  };

  const handleCancelSwap = () => {
    setSelectedMinorPlayerId(null);
    setRosterMessage(null);
  };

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
            currentGamesPlayed={league.gamesPlayed}
            minorBattingStats={league.minorLeagueSeasonStats.batting}
            minorPitchingStats={league.minorLeagueSeasonStats.pitching}
            onCancelRosterSwap={handleCancelSwap}
            onPromoteRequest={handlePromoteRequest}
            onSwapWithMajor={handleSwap}
            pitchingStats={league.playerSeasonStats.pitching}
            players={playerTeam.players}
            rosterMessage={rosterMessage}
            selectedMinorPlayerId={selectedMinorPlayerId}
          />
        </div>
        <LeagueStandings teams={league.teams} playerTeamId={playerTeam.id} />
      </div>
    </main>
  );
}
