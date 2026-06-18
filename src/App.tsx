import { useMemo, useState } from "react";
import { GameResult } from "./components/GameResult";
import { TeamOverview } from "./components/TeamOverview";
import { getNextOpponent, getPlayerTeam, playNextGame } from "./game/seasonEngine";
import { loadOrCreateLeague, resetSaveGame, saveLeague } from "./storage/saveGame";
import type { GameResult as GameResultType, League } from "./types/baseball";

type View = "overview" | "result";

export default function App() {
  const [league, setLeague] = useState<League>(() => loadOrCreateLeague());
  const [latestResult, setLatestResult] = useState<GameResultType | null>(null);
  const [view, setView] = useState<View>("overview");

  const playerTeam = useMemo(() => getPlayerTeam(league), [league]);
  const nextOpponent = useMemo(() => getNextOpponent(league), [league]);

  const handleStartGame = () => {
    const bundle = playNextGame(league);
    setLeague(bundle.league);
    saveLeague(bundle.league);
    setLatestResult(bundle.playerGame);
    setView("result");
  };

  const handleRestartLeague = () => {
    const freshLeague = resetSaveGame();
    setLeague(freshLeague);
    setLatestResult(null);
    setView("overview");
  };

  if (view === "result" && latestResult) {
    return (
      <GameResult
        result={latestResult}
        playerTeamId={league.playerTeamId}
        onBack={() => setView("overview")}
      />
    );
  }

  return (
    <TeamOverview
      league={league}
      playerTeam={playerTeam}
      nextOpponent={nextOpponent}
      onStartGame={handleStartGame}
      onRestartLeague={handleRestartLeague}
    />
  );
}
