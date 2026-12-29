# Keep the game rules out of Phaser

All rules, including movement and collisions, live in a plain TypeScript simulation that advances in fixed 60 Hz steps. Phaser only reads keys and draws. We gave up Phaser's built-in physics so that whole fights can be tested without a browser and play the same on any monitor.
