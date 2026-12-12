import { cpSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import solid from "@solidjs/vite-plugin";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

// The site is served from a sub-path on GitHub Pages. Result links contain
// this path, so changing it breaks links students have already submitted.
const BASE = "/appreciation-story/";

const root = import.meta.dirname;
const lessonsDir = resolve(root, "src/lessons");

/** Every lesson data file gives one activity address, e.g. "week-1/find-the-tempo". */
function lessonIds(): string[] {
  return readdirSync(lessonsDir, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".json"))
    .map((file) => JSON.parse(readFileSync(join(lessonsDir, file), "utf8")).id as string);
}

/**
 * Gives each lesson its own address without a hand-written page per lesson:
 * every activity address serves the one activity.html shell, which loads the
 * lesson named by its own path.
 */
function activityPages(): Plugin {
  return {
    name: "activity-pages",
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const path = (req.url ?? "").split("?")[0] ?? "";
        const query = (req.url ?? "").slice(path.length);
        const id = path.slice(BASE.length).replace(/\/(index\.html)?$/, "");
        if (path.startsWith(BASE) && lessonIds().includes(id)) {
          req.url = `${BASE}activity.html${query}`;
        }
        next();
      });
    },
    closeBundle() {
      const dist = resolve(root, "dist");
      for (const id of lessonIds()) {
        const target = join(dist, id, "index.html");
        mkdirSync(dirname(target), { recursive: true });
        cpSync(join(dist, "activity.html"), target);
      }
    },
  };
}

export default defineConfig({
  base: BASE,
  plugins: [solid(), activityPages()],
  build: {
    rollupOptions: {
      input: {
        home: resolve(root, "index.html"),
        activity: resolve(root, "activity.html"),
        result: resolve(root, "result/index.html"),
        play: resolve(root, "play/index.html"),
        create: resolve(root, "create/index.html"),
        grade: resolve(root, "grade/index.html"),
        videoTest: resolve(root, "dev/video/index.html"),
        // A throwaway prototype for "Orchestra night", deployed so it can be played on a phone.
        orchestraStrip: resolve(root, "dev/orchestra-strip/index.html"),
      },
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
