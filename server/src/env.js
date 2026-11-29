// Local dev only: load the repo-root .env when it exists.
// Docker sets NODE_ENV=production and gets its variables from
// docker-compose.yml, so this never runs there. Tests skip it so they never
// pick up a real key. Variables already set in the shell are kept.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const skip = process.env.NODE_ENV === "production" || process.env.VITEST;

if (!skip && typeof process.loadEnvFile === "function") {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const file = path.join(here, "..", "..", ".env");
  if (fs.existsSync(file)) {
    try {
      process.loadEnvFile(file);
      console.log("[env] loaded .env");
    } catch (err) {
      console.warn("[env] could not read .env:", err.message);
    }
  }
}
