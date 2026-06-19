import type {
  GameEvent,
  PitchingDecision,
  PitcherPosition,
  ScoreSnapshot,
} from "../types/baseball";

export interface PitchingDecisionAppearance {
  pitcherId: string;
  teamId: string;
  position: PitcherPosition;
  isStarter: boolean;
  outsPitched: number;
  enteredWithLead: number;
  leftWithLead?: number;
}

export interface PitchingDecisionInput {
  events: GameEvent[];
  awayTeamId: string;
  homeTeamId: string;
  finalScore: ScoreSnapshot;
  appearancesByTeam: Record<string, PitchingDecisionAppearance[]>;
}

interface GoAheadRun {
  eventResponsiblePitcherId: string | null;
  winningPitcherOfRecordId: string | null;
}

export function assignPitchingDecisions(input: PitchingDecisionInput): Record<string, PitchingDecision> {
  const decisions: Record<string, PitchingDecision> = {};
  const appearances = Object.values(input.appearancesByTeam).flat();

  for (const appearance of appearances) {
    decisions[appearance.pitcherId] = "ND";
  }

  if (input.finalScore.away === input.finalScore.home) {
    return decisions;
  }

  const winningTeamId = input.finalScore.away > input.finalScore.home ? input.awayTeamId : input.homeTeamId;
  const losingTeamId = winningTeamId === input.awayTeamId ? input.homeTeamId : input.awayTeamId;
  const initialPitcherOfRecordByTeamId = Object.fromEntries(
    Object.entries(input.appearancesByTeam)
      .map(([teamId, appearances]) => [teamId, appearances[0]?.pitcherId])
      .filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
  const goAheadRun = findFinalGoAheadRun(
    input.events,
    winningTeamId,
    input.awayTeamId,
    initialPitcherOfRecordByTeamId,
  );

  if (!goAheadRun) {
    return decisions;
  }

  const winningAppearances = input.appearancesByTeam[winningTeamId] ?? [];
  const losingAppearances = input.appearancesByTeam[losingTeamId] ?? [];
  const finalWinningAppearance = winningAppearances[winningAppearances.length - 1] ?? null;
  const provisionalWinner = findAppearance(winningAppearances, goAheadRun.winningPitcherOfRecordId);
  const savePitcherId = getSavePitcherId(finalWinningAppearance, provisionalWinner?.pitcherId ?? null);
  const winner = chooseWinner(provisionalWinner, winningAppearances, savePitcherId);
  const loser = findAppearance(losingAppearances, goAheadRun.eventResponsiblePitcherId);
  const finalSavePitcherId = getSavePitcherId(finalWinningAppearance, winner?.pitcherId ?? null);

  if (winner) {
    decisions[winner.pitcherId] = "W";
  }

  if (loser) {
    decisions[loser.pitcherId] = "L";
  }

  if (finalSavePitcherId) {
    decisions[finalSavePitcherId] = "SV";
  }

  for (const appearance of winningAppearances) {
    if (isHoldAppearance(appearance, finalWinningAppearance, decisions)) {
      decisions[appearance.pitcherId] = "HLD";
    }
  }

  return decisions;
}

function findFinalGoAheadRun(
  events: GameEvent[],
  winningTeamId: string,
  awayTeamId: string,
  initialPitcherOfRecordByTeamId: Record<string, string>,
): GoAheadRun | null {
  const pitcherOfRecordByTeamId: Record<string, string> = { ...initialPitcherOfRecordByTeamId };
  let finalGoAheadRun: GoAheadRun | null = null;

  for (const event of events) {
    if (event.type === "pitchingChange") {
      pitcherOfRecordByTeamId[event.pitchingTeamId] = event.toPitcherId;
    }

    if (event.type === "pitch") {
      pitcherOfRecordByTeamId[event.pitchingTeamId] = event.pitcherId;
    }

    if (event.type === "plateAppearanceResult") {
      pitcherOfRecordByTeamId[event.pitchingTeamId] = event.pitcherId;
    }

    if (event.type !== "runScored" || event.battingTeamId !== winningTeamId) {
      continue;
    }

    const leadBefore = leadForTeam(winningTeamId, awayTeamId, event.scoreBefore);
    const leadAfter = leadForTeam(winningTeamId, awayTeamId, event.scoreAfter);

    if (leadBefore <= 0 && leadAfter > 0) {
      finalGoAheadRun = {
        eventResponsiblePitcherId: event.responsiblePitcherId,
        winningPitcherOfRecordId: pitcherOfRecordByTeamId[winningTeamId] ?? null,
      };
    }
  }

  return finalGoAheadRun;
}

function leadForTeam(teamId: string, awayTeamId: string, score: ScoreSnapshot): number {
  return teamId === awayTeamId ? score.away - score.home : score.home - score.away;
}

function findAppearance(
  appearances: PitchingDecisionAppearance[],
  pitcherId: string | null,
): PitchingDecisionAppearance | null {
  if (!pitcherId) {
    return null;
  }

  return appearances.find((appearance) => appearance.pitcherId === pitcherId) ?? null;
}

function chooseWinner(
  candidate: PitchingDecisionAppearance | null,
  winningAppearances: PitchingDecisionAppearance[],
  savePitcherId: string | null,
): PitchingDecisionAppearance | null {
  if (!candidate) {
    return chooseFallbackWinningReliever(winningAppearances, savePitcherId);
  }

  if (!candidate.isStarter || candidate.position !== "SP") {
    return candidate;
  }

  if (candidate.outsPitched >= 15) {
    return candidate;
  }

  return chooseFallbackWinningReliever(winningAppearances, savePitcherId) ?? candidate;
}

function chooseFallbackWinningReliever(
  winningAppearances: PitchingDecisionAppearance[],
  savePitcherId: string | null,
): PitchingDecisionAppearance | null {
  const relievers = winningAppearances
    .filter((appearance) => !appearance.isStarter && appearance.pitcherId !== savePitcherId)
    .sort((first, second) => second.outsPitched - first.outsPitched);

  return relievers[0] ?? winningAppearances.filter((appearance) => !appearance.isStarter)[0] ?? null;
}

function getSavePitcherId(
  finalAppearance: PitchingDecisionAppearance | null,
  winningPitcherId: string | null,
): string | null {
  if (!finalAppearance) {
    return null;
  }

  if (finalAppearance.pitcherId === winningPitcherId) {
    return null;
  }

  if (finalAppearance.enteredWithLead < 1 || finalAppearance.enteredWithLead > 3) {
    return null;
  }

  if (finalAppearance.outsPitched <= 0) {
    return null;
  }

  return finalAppearance.pitcherId;
}

function isHoldAppearance(
  appearance: PitchingDecisionAppearance,
  finalAppearance: PitchingDecisionAppearance | null,
  decisions: Record<string, PitchingDecision>,
): boolean {
  if (appearance.position === "SP") {
    return false;
  }

  if (finalAppearance?.pitcherId === appearance.pitcherId) {
    return false;
  }

  if (decisions[appearance.pitcherId] === "W" || decisions[appearance.pitcherId] === "SV") {
    return false;
  }

  if (appearance.enteredWithLead < 1 || appearance.enteredWithLead > 3) {
    return false;
  }

  if (appearance.outsPitched <= 0) {
    return false;
  }

  return (appearance.leftWithLead ?? appearance.enteredWithLead) > 0;
}
