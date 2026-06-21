import type { Team, TeamStrategy } from "../types/baseball";

export const DEFAULT_TEAM_STRATEGY: TeamStrategy = {
  starterHook: "balanced",
  bullpenUsage: "balanced",
  closerUsage: "saveOnly",
  offenseStyle: "balanced",
  baserunningRisk: "balanced",
};

export function normalizeTeamStrategy(strategy?: Partial<TeamStrategy>): TeamStrategy {
  return {
    starterHook: isPitcherUsage(strategy?.starterHook) ? strategy.starterHook : DEFAULT_TEAM_STRATEGY.starterHook,
    bullpenUsage: isPitcherUsage(strategy?.bullpenUsage) ? strategy.bullpenUsage : DEFAULT_TEAM_STRATEGY.bullpenUsage,
    closerUsage: isCloserUsage(strategy?.closerUsage) ? strategy.closerUsage : DEFAULT_TEAM_STRATEGY.closerUsage,
    offenseStyle: isOffenseStyle(strategy?.offenseStyle) ? strategy.offenseStyle : DEFAULT_TEAM_STRATEGY.offenseStyle,
    baserunningRisk: isBaserunningRisk(strategy?.baserunningRisk)
      ? strategy.baserunningRisk
      : DEFAULT_TEAM_STRATEGY.baserunningRisk,
  };
}

export function getTeamStrategy(team: Team): TeamStrategy {
  return normalizeTeamStrategy(team.strategy);
}

function isPitcherUsage(value: unknown): value is TeamStrategy["starterHook"] {
  return value === "conservative" || value === "balanced" || value === "aggressive";
}

function isCloserUsage(value: unknown): value is TeamStrategy["closerUsage"] {
  return value === "saveOnly" || value === "ninthLead" || value === "flexible";
}

function isOffenseStyle(value: unknown): value is TeamStrategy["offenseStyle"] {
  return value === "balanced" || value === "contact" || value === "power";
}

function isBaserunningRisk(value: unknown): value is TeamStrategy["baserunningRisk"] {
  return value === "conservative" || value === "balanced" || value === "aggressive";
}
