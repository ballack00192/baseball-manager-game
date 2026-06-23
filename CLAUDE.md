# CLAUDE.md

## Project Overview

This is a single-player text-based fictional baseball management simulation built with React, TypeScript, and Vite. The game is browser-only, uses localStorage for saved league state, and has no backend or login system.

All game content must be fictional. Do not add real professional baseball data, real teams, real players, real league names, licensed assets, or real logos. References to MLB, CPBL, NPB, or other real leagues are allowed only as prohibited examples in documentation, never as game world data.

## Required Commands

Use the existing npm workflow:

```bash
npm install
npm run dev
npm run build
```

For a new WSL Ubuntu environment without `node` / `npm`, do not install npm with `sudo apt install npm`; Ubuntu apt versions can be outdated. Use `nvm` to install Node.js LTS and npm:

```bash
sudo apt update
sudo apt install -y curl ca-certificates git
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
source ~/.bashrc
nvm install --lts
nvm use --lts
node -v
npm -v
```

If `nvm` is still unavailable after `source ~/.bashrc`, close and reopen the WSL terminal, then run:

```bash
nvm install --lts
nvm use --lts
node -v
npm -v
```

`npm install` installs dependencies from `package.json` / `package-lock.json`. `npm run build` runs TypeScript checks and the Vite build. If `npm install` reports a low severity vulnerability, do not run `npm audit fix` during unrelated work unless the task explicitly asks for dependency security updates.

After every implementation change, run:

```bash
npm run build
```

Do not add npm packages or edit `package.json` unless the task explicitly requires it.

## GitHub Pages Deployment

- `vite.config.ts` must keep the production base path `/baseball-manager-game/`.
- The deployed URL follows `https://<github-username>.github.io/baseball-manager-game/`; for this repo, the expected URL is `https://ballack00192.github.io/baseball-manager-game/`.
- Pull requests targeting `main` and pushes to `main` run `.github/workflows/ci.yml`.
- The CI workflow must run `npm ci` and `npm run build`.
- The CI job and required status check name must be `build` so `main` branch protection can require it.
- `main` should use branch protection requiring `build` before merge. Use feature branch -> PR -> CI build -> review -> merge main -> automatic deploy; do not push directly to `main`.
- GitHub Pages deployment uses `.github/workflows/deploy-pages.yml`.
- GitHub Pages deployment should happen after changes are merged to `main`; the deploy workflow must run `npm ci` and `npm run build`, then deploy `dist/`.
- GitHub repository Pages source must be set to GitHub Actions.
- The project currently does not use a frontend router. If frontend routing is added later, use hash routing or add an appropriate GitHub Pages fallback so refreshing deep links does not 404.

## Core Rules

- Keep TypeScript types in `src/types/`.
- Keep fictional data pools in `src/data/`.
- Keep game logic in `src/game/`.
- Keep save/load logic in `src/storage/`.
- Keep React UI components in `src/components/`.
- Prefer seed-based RNG for new random logic; avoid non-reproducible `Math.random()`.
- Do not put game simulation logic directly in React components.
- Do not use real baseball rosters, schedules, standings, logos, or licensed league content.

## Protected Game Flow

- Do not break `pendingLeague`.
- Player game results, records, player stats, pitcher fatigue, postseason advancement, awards, and career stat updates must be saved only after playback is complete.
- A full `GameResult` may exist before playback, but UI must not reveal final score, winner, full box score, full player stats, or unplayed events before playback reaches them.
- Do not break `visibleEvents` or `eventCursor`.
- Live Box Score, live batting stats, and live pitching stats must be derived from `visibleEvents`, not final `GameResult` stats.
- Live Box Score scoring must not double-count when `scoreAfter` appears to move backward because a scoring play's `plateAppearanceResult` is followed by `runScored` events. Live Box Score uses `visibleEvents`; final Box Score may use final lines / completed result.
- Do not repeatedly accumulate stats or pitcher fatigue for the same game.
- Do not duplicate award creation or award attribute growth.
- Record book and career pages are read-only views of existing league history and career stats; they must not modify league state.

## Data Model Notes

- `League` owns season state, schedule, postseason state, game records, season stats, career stats, minor league stats, pitcher fatigue, development logs, transaction logs, season summaries, and award history.
- `Team` owns players, `lineup`, `pitchers`, `startingRotation`, `rotationIndex`, and record.
- `Player` has `rosterStatus: "major" | "minor"` and may have `rosterLockedUntilGame`.
- `GameResult` contains the complete simulated game, including events, half innings, lineups, final score, box score, player stats, and play-by-play.
- `playerSeasonStats` is major league season data only.
- `minorLeagueSeasonStats` is simplified minor league data only.
- Career stats are split into regular season and postseason.

## Season / Postseason Rules

- The league has exactly 6 fictional teams.
- Regular season has 60 game days; every team plays 60 games; the league plays 180 total games.
- Every game day has exactly 3 games.
- Each team plays the other 5 teams 12 times.
- First half is game days 1-30; second half is game days 31-60.
- Official schedule flow must use `schedule` and `currentGameDay`, not `nextOpponentIndex`.
- After game day 60, `seasonPhase` becomes `regularComplete`; do not automatically start postseason or the next season.
- Postseason uses separate postseason state, not regular season schedule entries.
- Postseason games cannot end in ties; regenerate if needed.
- If the player team is still in the postseason path, do not simulate past a future player postseason game.
- Starting the next season resets current season records, schedule, season stats, minor league stats, game records, fatigue, and current logs, but keeps teams, players, abilities, roster status, pitcher roles, player team, career stats, season summaries, and award history.
- Current scope does not include aging, retirement, draft, rookies, salaries, contracts, trades, injuries, or complete rest-day restrictions.

## Lineup / Roster Rules

- DH is a lineup slot, not a player position.
- Do not create players with `position === "DH"`.
- Non-DH lineup slots use compatible fielding position rules.
- DH may be any major league batter.
- Pitchers cannot be in the batting lineup.
- Minor league players cannot enter a major league starting lineup or `GameResult.lineups`.
- `Team.lineup` order is batting order 1-9 and must be used by the game engine as-is.
- Manual lineup editing uses draft state; only save to official `team.lineup` after validation passes.
- Do not modify official lineup while `pendingLeague` exists or player game playback has not been committed.
- The major league batter pool and lineup draft must keep independent vertical scroll containers.
- Major/minor swaps must preserve 28 major league players and 12 minor league players.
- Major/minor swaps are one-for-one, same-role swaps, and both players get a 3-game cooldown after success.
- Cooldown players cannot be swapped.
- Player team roster recommendations must guide the existing manual swap flow, not auto-edit roster status.
- AI roster moves must not touch the player team and must skip invalid recommendations without breaking game-day simulation.

## Pitching Rules

- Pitcher roles are SP / RP / CP.
- The first pitcher must come from `startingRotation`.
- `startingRotation` can contain only major league SP.
- Do not restrict rotation to a fixed 5 pitchers; every major league SP must be in the rotation.
- `rotationIndex` represents the next starter.
- Rebuilding rotation should preserve the next starter when legal; if removed, continue to the next legal SP rather than resetting blindly.
- CP should be preferred only in simplified save situations.
- Do not return to a single-pitcher complete-game assumption; `GameResult`, game records, season stats, and live stats must support multiple pitchers.
- Pitcher fatigue is league season state, not a mutation of raw `Player` abilities.
- Game engine may read fatigue as a penalty, but fatigue updates must go through pendingLeague / playback completion.
- W / L / HLD / SV are simplified game rules but must respect pitcher of record, final go-ahead run, responsible pitcher, and no-spoiler display.
- Inherited runners must keep the responsible pitcher from when they reached base.

## Awards / Career / Records Rules

- Annual awards use regular season data.
- Taiwan Series MVP uses postseason / championship series data when available.
- Awards are created only after the champion is decided.
- Award attribute growth may exceed 100.
- Normal training and minor league development still cap abilities at 100.
- Do not award twice or apply award growth twice for the same season.
- Career stats must be split into regular season and postseason.
- Career stats must not reset when starting the next season.
- Record book queries include historical champions, historical standings, awards, and player career stats.
- Record book must not recalculate awards, apply growth, simulate games, or mutate league state.

## UI Rules

- UI is text-first: tables, reports, controls, and management information.
- Do not add real team colors, real logos, or real professional baseball visual assets.
- Team overview cards support expand/collapse.
- Expand/collapse is UI state only and must not change game data.
- Collapsing cards must not clear internal draft state.
- Player tables should show season stats first; ability values belong in tooltip or detail views.
- Do not use ability values as fake stats, such as using `defense` as fielding percentage.
- Major batters, major pitchers, minor batters, and minor pitchers should keep independent scroll containers with sticky headers.
- Pre-game team strategy uses draft state and only affects future newly generated `GameResult` objects. It must not affect already generated, currently playing, or replayed games.
- Player cards are read-only UI. Opening a player card must not mutate league state, recalculate awards, trigger development, or simulate games.
- After playback completes, the "返回球隊總覽" button belongs in the playback controls card next to "重新播放本場比賽"; unfinished games must not expose a return action that breaks pendingLeague timing.
- Do not change `GameResult`, `pendingLeague`, no-spoiler, playback, or simulation logic for cosmetic UI work.

## Documentation Rules

- When changing features, limitations, startup instructions, or development workflow, update `README.md`, `AGENTS.md`, and `AI_RULES.md`.
- When changing Claude Code behavior rules or project development rules relevant to Claude Code, also update `CLAUDE.md`.
- When changing GitHub Pages deployment, PR CI workflow, Vite base path, build commands, branch protection guidance, or deployment URL rules, keep `README.md`, `AGENTS.md`, `AI_RULES.md`, and `CLAUDE.md` consistent.
- Pre-game strategy settings, read-only player cards, and playback-complete return-button placement must preserve `pendingLeague`, no-spoiler, `visibleEvents`, `eventCursor`, and save timing.
- If a request would add real data sources, external APIs, licensed content, or real professional baseball data, stop and confirm requirements first. The current MVP does not allow that content.

## Before Making Changes

- Read the relevant files first; do not assume old context is current.
- Check for existing patterns and keep changes scoped to the requested area.
- Ask a clarification question before implementing if requirements are ambiguous or could affect protected flow.
- For a new Claude Code session that cannot resume, first read `README.md`, `AGENTS.md`, `AI_RULES.md`, `CLAUDE.md`, and core files before making changes. The README contains a full copyable initialization prompt.

## After Making Changes

- Run `npm run build`.
- Confirm no unrelated game logic, UI behavior, or save flow changed.
- Review `git diff --stat` and keep the scope focused.
- Do not commit unless the user explicitly asks.

## Sensitive Areas

- `src/App.tsx` pendingLeague commit boundary.
- `src/components/GameResult.tsx` no-spoiler playback, `eventCursor`, `visibleEvents`, live box score, and live stats.
- `src/game/gameEngine.ts` event generation, base state, pitching changes, responsible pitcher, and `GameResult` assembly.
- `src/game/seasonEngine.ts` regular season game-day simulation and pending league update.
- `src/game/postseason.ts` postseason state, player-game pending flow, non-tie simulation, and series advancement.
- `src/game/playerStatsPersistence.ts` game records, season stats, and career stat accumulation.
- `src/game/pitchingDecisions.ts` W / L / HLD / SV logic.
- `src/game/pitcherFatigue.ts` fatigue accumulation and recovery.
- `src/game/seasonFinalization.ts` season summaries, awards, award growth, and next season reset.
- `src/game/rosterManagement.ts` lineup, roster, role, and rotation validation.
- `src/game/recordBook.ts` read-only historical and career data helpers.
