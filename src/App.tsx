import { useMemo, useState } from "react";
import { GameResult } from "./components/GameResult";
import { RecordsPage } from "./components/RecordsPage";
import { TeamOverview } from "./components/TeamOverview";
import {
  playNextPostseasonGame,
  simulateNextAiPostseasonGame,
  simulateRemainingPostseason,
  startPostseason,
} from "./game/postseason";
import { getNextOpponent, getPlayerTeam, playNextGame } from "./game/seasonEngine";
import { startNextSeason } from "./game/seasonFinalization";
import { loadOrCreateLeague, resetSaveGame, saveLeague } from "./storage/saveGame";
import type { GameResult as GameResultType, League, Team } from "./types/baseball";

type View = "overview" | "result" | "records";

export default function App() {
  const [league, setLeague] = useState<League>(() => loadOrCreateLeague());
  const [pendingLeague, setPendingLeague] = useState<League | null>(null);
  const [committedResultId, setCommittedResultId] = useState<string | null>(null);
  const [latestResult, setLatestResult] = useState<GameResultType | null>(null);
  const [view, setView] = useState<View>("overview");

  const playerTeam = useMemo(() => getPlayerTeam(league), [league]);
  const nextOpponent = useMemo(() => getNextOpponent(league), [league]);

  const handleStartGame = () => {
    if (league.seasonPhase !== "regular") {
      return;
    }

    const bundle = playNextGame(league);
    setPendingLeague(bundle.league);
    setCommittedResultId(null);
    setLatestResult(bundle.playerGame);
    setView("result");
  };

  const handleStartPostseason = () => {
    const updatedLeague = startPostseason(league);
    setLeague(updatedLeague);
    saveLeague(updatedLeague);
  };

  const handleStartPostseasonGame = () => {
    const bundle = playNextPostseasonGame(league);
    setPendingLeague(bundle.league);
    setCommittedResultId(null);
    setLatestResult(bundle.playerGame);
    setView("result");
  };

  const handleSimulateNextAiPostseasonGame = () => {
    const updatedLeague = simulateNextAiPostseasonGame(league);
    setLeague(updatedLeague);
    saveLeague(updatedLeague);
  };

  const handleSimulateRemainingPostseason = () => {
    const updatedLeague = simulateRemainingPostseason(league);
    setLeague(updatedLeague);
    saveLeague(updatedLeague);
  };

  const handleStartNextSeason = () => {
    const updatedLeague = startNextSeason(league);
    setLeague(updatedLeague);
    saveLeague(updatedLeague);
    setPendingLeague(null);
    setCommittedResultId(null);
    setLatestResult(null);
    setView("overview");
  };

  const handlePlaybackComplete = () => {
    if (!latestResult || !pendingLeague || committedResultId === latestResult.id) {
      return;
    }

    setLeague(pendingLeague);
    saveLeague(pendingLeague);
    setPendingLeague(null);
    setCommittedResultId(latestResult.id);
  };

  const handleRestartLeague = () => {
    const freshLeague = resetSaveGame();
    setLeague(freshLeague);
    setPendingLeague(null);
    setCommittedResultId(null);
    setLatestResult(null);
    setView("overview");
  };

  const handleRosterChange = (updatedTeam: Team) => {
    const updatedLeague = {
      ...league,
      teams: league.teams.map((team) => (team.id === updatedTeam.id ? updatedTeam : team)),
    };

    setLeague(updatedLeague);
    saveLeague(updatedLeague);
  };

  if (view === "result" && latestResult) {
    return (
      <GameResult
        result={latestResult}
        playerTeamId={league.playerTeamId}
        onBack={() => setView("overview")}
        onPlaybackComplete={handlePlaybackComplete}
      />
    );
  }

  if (view === "records") {
    return <RecordsPage league={league} onBack={() => setView("overview")} />;
  }

  return (
    <TeamOverview
      league={league}
      playerTeam={playerTeam}
      nextOpponent={nextOpponent}
      lineupEditingDisabled={Boolean(pendingLeague)}
      onRosterChange={handleRosterChange}
      onOpenRecords={() => setView("records")}
      onStartGame={handleStartGame}
      onStartPostseason={handleStartPostseason}
      onStartPostseasonGame={handleStartPostseasonGame}
      onStartNextSeason={handleStartNextSeason}
      onSimulateNextAiPostseasonGame={handleSimulateNextAiPostseasonGame}
      onSimulateRemainingPostseason={handleSimulateRemainingPostseason}
      onRestartLeague={handleRestartLeague}
    />
  );
}
