import { defineConfig } from "vite";

export default defineConfig({
  // Relative paths, because GitHub Pages serves the game from /<repo>/ rather than /.
  base: "./",
  // Phaser alone is about 1.5 MB, so the default 500 kB warning is only noise here.
  build: { chunkSizeWarningLimit: 2000 },
});
