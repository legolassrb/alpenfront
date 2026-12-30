# The shared scoreboard

A small Cloudflare Worker with a D1 database. It keeps the best run of each player, and gives the ten best to everyone who opens the game. Cloudflare's free plan is enough for it.

## Publish it

You need a free [Cloudflare](https://dash.cloudflare.com/sign-up) account. Then, in this folder:

    npm install
    npm run deploy

The first time, a browser window asks you to sign in, and a new account also picks its `workers.dev` name. The deploy creates the database and ends by printing the scoreboard's address, such as `https://alpenfront-scoreboard.<your name>.workers.dev`.

1. Put that address in `PUBLISHED_SCOREBOARD` in `src/config.ts`.
2. Commit it, together with the database id that the deploy wrote to `wrangler.jsonc`. Neither is secret.
3. Merge to `main` to publish the game with it.

Changes in this folder reach players only when you run `npm run deploy` again. Merging doesn't do it.

## Try it on your computer

    npm run dev

Then start the game from the main folder with that address:

    VITE_SCOREBOARD_URL=http://localhost:8787 npm run dev

Without it, a local game keeps its scores in the browser and never sends them to the players' scoreboard.

## Remove a score

    npx wrangler d1 execute SCORES --remote --command "DELETE FROM scores WHERE name = 'SOMEONE'"

## What it can't do

It refuses scores that the game could never reach, other pages, and floods of scores. The game runs in the player's browser, though, so someone determined can still send a made-up score that looks possible.
