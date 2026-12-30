# Working on Alpenfront

## Branches

- `main` is what players get. Every push to it runs the tests, builds the game and publishes it to GitHub Pages.
- Work happens on short branches named after what they change: `feature/knife`, `fix/stairs-camera`, `docs/versioning`.
- A branch reaches `main` through a pull request, once its checks are green. Squash it, so that each change is one commit on `main`.

## Commits

- Start with a verb and say what changes for the player or the project: "Add the clock tower", "Fix the camera on the stairs".
- One subject per commit. Explain the reason in the body when it isn't obvious.
- Never commit passwords, tokens or `.env` files. The repository is public.

## Versions

Versions follow [Semantic Versioning](https://semver.org), read from the player's side:

| Part | Raise it when | Example |
| --- | --- | --- |
| Patch, `0.3.1` | Something is fixed or tuned, with nothing new | A gun does less damage |
| Minor, `0.4.0` | Something is added | A new stage, enemy or upgrade |
| Major, `1.0.0` | The game is complete, and later when saved runs or scores can't be carried over | A new save format |

Until 1.0.0 the game is unfinished, and anything may change.

The version is in `package.json` and appears in the corner of the landing screen. Never edit it by hand: `npm version` keeps `package-lock.json` in step.

Saved runs, scores and settings live in players' browsers. A new version must still read what an older one saved, or raise the major version. `src/profile/profile.test.ts` covers this.

## Releasing

1. On the release branch, move the entries under "Unreleased" in `CHANGELOG.md` to a heading with the new version and today's date.
2. Run `npm version minor --no-git-tag-version`, or `patch` or `major`, and commit both changes as "Release 0.4.0".
3. Run `npm test` and `npm run build`, then play the build with `npm run preview`.
4. Merge the pull request. GitHub publishes the game within a few minutes.
5. Tag what was published, and write its release notes from the changelog:

       git switch main && git pull
       git tag -a v0.4.0 -m "Alpenfront 0.4.0"
       git push origin v0.4.0
       gh release create v0.4.0 --title "Alpenfront 0.4.0" --notes "What the changelog says"

6. If `scoreboard/` changed, publish it too, as its [README](scoreboard/README.md) says.
7. Open the published game and check the version in the corner of the landing screen.

Tags are never moved or reused. A mistake in a release gets a new patch version.

## Undoing a release

Revert the merge on `main` and push. The previous game is published again:

    git revert <commit>
    git push

## Before opening a pull request

- `npm test` and `npm run build` pass.
- Rules in `src/sim/` have tests. Drawing and sound are checked by playing.
- `CHANGELOG.md` says what changed, under "Unreleased".
- New music, sounds or pictures are CC0, and listed in `docs/assets.md`.
- The enemy stays the fictional Iron Legion.
