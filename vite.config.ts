import { defineConfig } from "vite";
import { version } from "./package.json";

export default defineConfig({
  // Relative paths, because GitHub Pages serves the game from /<repo>/ rather than /.
  base: "./",
  // Shown on the landing screen, to tell which release is running.
  define: { __VERSION__: JSON.stringify(version) },
  // Phaser alone is about 1.5 MB, so the default 500 kB warning is only noise here.
  build: { chunkSizeWarningLimit: 2000 },
});
