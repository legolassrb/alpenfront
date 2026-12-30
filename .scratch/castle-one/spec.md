# Castle One: the first castle of Alpenfront

**Status:** ready-for-agent

## Problem Statement

The player wants a short arcade game with the look and challenge of the 80s, playable at once in a PC browser, without the stiff controls of the time.

## Solution

One polished castle of about 12-18 minutes. The player creates a look, chooses a gun and fights along a short mountain path, then through ten stages: the courtyard, the ground before the inner gates, the cellars, the hallway, the armory, the library, the stairs, the ramparts, the clock tower and the throne room, where the Legion's commander waits. An upgrade follows the opening and each of the first nine stages. The castle ends with a rank and a view of the next one.

## User Stories

1. As a player, I want to open a link and play, so that I don't have to install anything.
2. As a player, I want the game to fill my browser window, so that it feels like an arcade screen.
3. As a player, I want movement to respond instantly, so that a death feels like my own mistake.
4. As a player, I want a higher jump when I hold the key longer, so that I can control my landing.
5. As a player, I want to shoot forward, up, and down while jumping, so that I can reach enemies anywhere.
6. As a player, I want to crouch under shots, so that I can dodge without retreating.
7. As a player, I want shooting at point-blank range to become a knife attack, so that close fights feel different.
8. As a player, I want to unlock bombs with an upgrade, so that I can break through tough spots.
9. As a player, I want to choose my hero's headgear, uniform color, skin tone and name, so that the hero is mine.
10. As a player, I want looks to have no effect on play, so that scores are fair.
11. As a player, I want to choose one of six guns, so that each run can play differently.
12. As a player, I want to pick one of three upgrades after the opening and each of the first nine stages, so that my run develops.
13. As a player, I want to keep upgrades when I lose a life or use a credit, so that a setback isn't crushing.
14. As a player, I want enemies to signal before they attack, so that I can react.
15. As a player, I want each enemy type to need a different response, so that fights stay interesting.
16. As a player, I want a boss with three phases, so that the castle has a climax.
17. As a player, I want one life with a health bar, 3 credits and checkpoints, so that the game is hard but fair.
18. As a player, I want to free prisoners and find medals, so that exploring pays off.
19. As a player, I want results with time, kills, accuracy, prisoners, medals, deaths and a rank, so that I have a reason to replay.
20. As a player, I want a top-10 table saved in my browser, so that I can beat my own scores.
20a. As a player, I want one scoreboard shared by everyone who plays, so that we can compete.
21. As a player, I want chiptune-style music and effects with separate volumes, so that it sounds like the era at a level I like.
22. As a player, I want Esc or Enter to pause, with Resume, Controls and Exit to Main Menu, so that I can step away.
23. As a player, I want to see the next castle after winning, so that I look forward to it.
24. As a player, I want a landing screen with Continue, New Run, Controls and Options, so that I can find everything. It opens with a short intro that any key skips, and a fight plays beside the menu.
25. As a player, I want to continue a saved run after closing the browser, so that I don't lose progress.
26. As a player, I want to change the keys, so that the game suits my keyboard.
27. As a player, I want arcade scanlines that I can switch off, so that I get the look I prefer.

## Implementation Decisions

- The rules are a simulation without Phaser that advances in fixed 60 Hz steps and takes one input snapshot per step (ADR 0001).
- The screen is 224 units high. Its width follows the window's shape within limits, and the picture is then scaled to fit. Each unit is 4 by 4 canvas pixels: characters and lettering use all of them, and scenery is drawn at 2 by 2.
- Keys: arrows move, aim up and crouch; Z shoots, X jumps, C throws a bomb, Enter or Esc pauses. All but Enter and Esc can be changed; choosing a key already in use swaps the two.
- The hero has 100 health, shown as a bar. There is only one life: losing all health ends the run, unless the player uses a credit to return at the latest checkpoint with full health, unable to be hurt for a moment. Each checkpoint gives 50 health back.
- Every enemy has its own health, and soldiers get up to 70% tougher deeper in the castle. Damage varies by up to 15%.
- Enemy attacks trade speed for damage: gunners fire fast, light shots, and the commander slow, heavy ones. Grenades and the guard's halberd hurt most.
- Guns: rifle, machine gun, shotgun, long rifle, revolver and flamethrower. Each has its own damage, fire speed, range and chance of a critical hit, which does double damage. All have unlimited ammo, and there are no gun pickups. The numbers are in `src/sim/guns.ts`.
- Three upgrades are drawn at random from a pool of 25 after the opening and each of the first nine stages. They last until game over. Bombs are always in the first offer, and upgrades that improve bombs need them first. The pool is in `src/sim/upgrades.ts`.
- Enemies: rifleman, grenade thrower, shield soldier, a fixed machine-gun nest, and an armored guard inside the castle.
- The boss is the Legion's commander in steam-powered armor, in the throne room.
- The opening and the first nine stages are 3,000 to 3,440 units long, with a checkpoint at least every 780. The gates and the clock tower lead mostly up, the cellars down, and the hallway and the library straight ahead. The path, the armory, the stairs and the ramparts go both up and down, and the courtyard has low terraces. The time and damage that the bonuses allow grow with a stage's length.
- The ground can slope. Rock outcrops can be jumped onto from below and never block the way.
- Shots pass at head height, so crouching dodges them unless the shooter is clearly higher or lower.
- Hits cause sparks, a very short freeze and a slight screen shake, which Options can turn off.
- Every crate drops a medal, and some also drop 2 bombs for a hero with the Bomb Belt. Crates never block the way. Each stage before the throne room has five crates and one prisoner, who is freed by reaching them.
- The knife hits everything within arm's reach, shields or not. It does at least 60 damage, and always more than the gun would in the same time.
- A credit returns the hero to the latest checkpoint with full health, keeping score and upgrades. It is offered for 10 seconds.
- A medal gives 250 points and a prisoner 500. The rank weighs bonuses at 70%, medals and prisoners at 15% each, and loses 10% per credit used. An S needs a run without credits. The numbers are in `src/sim/score.ts`.
- Characters are original art drawn in code (ADR 0002), and the enemy is fictional (ADR 0003).
- Characters are about 40 units tall. The path is at sunset, the courtyard and gates are at night, and the rest is lit from inside.
- Every stage starts with full health.
- One saved run is updated at each checkpoint, including the start of every stage, with the credits and score held on reaching it. Continuing brings back only the enemies past that checkpoint. Game over or finishing deletes it.
- Music and effects are CC0 tracks by Juhani Junkala. Menus, mountain path and victory have their own tracks; the outdoor stages and the armory share one, the other indoor stages share another, and the boss has its own.
- Each finished stage gives up to 1,000 points each for aim (shots needed against shots fired), health kept, using no credit and speed. All four shrink with the share of enemies left behind, so running past them doesn't pay. The numbers are in `src/sim/score.ts`.
- A bar at the top shows how much of the story is done. The opening and the ten stages count the same, and the commander's lost health fills the last part.
- An animated story of seven scenes opens a run. Four scenes follow victory, and three follow the end of the last credit, or giving up. Then the results show the score and its parts. Enter goes on to the next scene, and Esc skips the story.
- Saved runs name their stage, so that adding stages doesn't move them.
- One scoreboard is shared by everyone who plays. A Cloudflare Worker in `scoreboard/` keeps each player's best run. Finished runs wait in the browser until they are sent, so the game also works without a connection.
- Looks, keys, options and the ten best runs of this browser are stored in the browser only.
- Pushing to the main branch tests, builds and publishes to GitHub Pages.

## Testing Decisions

- There are two test seams: create a world, step it with inputs and check the resulting state; and read and write the profile through a stand-in for browser storage. Tests describe what a player would notice, not internal helpers.
- Drawing and sound are checked by running the game.

## Out of Scope

Touch controls and iPhone, gamepads, further castles, permanent upgrades, multiplayer, and looks that change play.

## Further Notes

The name is a working title: a web search found no game called Alpenfront, but that is not a trademark check.
