# Alpenfront

An 80s-style run-and-gun for PC browsers, played with the keyboard. The agreed design is in `.scratch/castle-one/spec.md`, and the work is split into tickets in `.scratch/castle-one/issues/`.

## Stack

Phaser, TypeScript and Vite, with Vitest for tests.

- `npm run dev`: run the game locally
- `npm test`: run the unit tests
- `npm run build`: typecheck and build

## Layout

- `src/sim/`: game rules, with no Phaser imports. Tests drive them through `createWorld` and `stepWorld`
- `src/scenes/`: Phaser scenes, which read the keyboard, step the simulation and draw the result
- `src/ui/`: menus and dialogs, shown through `PanelStack`
- `src/profile/`: looks, keys, options, the high score and the saved run, kept in the browser
- `src/online/`: `Scoreboard`, which sends finished runs to the shared scoreboard and fetches the best
- `scoreboard/`: the shared scoreboard itself, a Cloudflare Worker published on its own (see its README)
- `src/audio/`: `Jukebox`, which loads and plays all music and sound
- `src/art/`: pixel art, the animated story and lettering, drawn in code
- `src/config.ts`: screen size, drawing detail and simulation step. Positions are in units, and the camera enlarges them to the canvas (`useUnits`)

## Rules

- Third-party assets must be CC0. Record each one's source in `docs/assets.md`.
- The enemy is the fictional Iron Legion. Never add real Nazi symbols, units or people.
- Pushing to `main` on GitHub publishes the game, so push only when asked.
- Branches, versions and releases follow `CONTRIBUTING.md`. Add what players will notice to `CHANGELOG.md`.
- Saved runs, scores and settings from older versions must keep working.

## Agent skills

### Issue tracker

Issues and specs are local markdown files under `.scratch/`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
