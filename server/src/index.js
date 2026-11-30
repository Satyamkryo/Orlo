import "./env.js";
import express from "express";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";
import { configRouter } from "./routes/config.js";
import { stateRouter } from "./routes/state.js";
import { familyRouter } from "./routes/family.js";
import { linkRouter } from "./routes/link.js";
import { profileRouter } from "./routes/profile.js";
import { checkinsRouter } from "./routes/checkins.js";
import { summaryRouter } from "./routes/summary.js";
import { planRouter } from "./routes/plan.js";
import { agentRouter } from "./routes/agent.js";
import { remindersRouter } from "./routes/reminders.js";
import { pushRouter } from "./routes/push.js";
import { weeklyRouter } from "./routes/weekly.js";
import { demoRouter } from "./routes/demo.js";
import { speechRouter } from "./routes/speech.js";
import { scriptRouter } from "./routes/script.js";
import { audioRouter, serveAudio } from "./routes/audio.js";
import { initDb } from "./lib/store.js";
import { buildEmptyDb } from "./lib/seed.js";
import { startPushLoop } from "./lib/push.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "1mb" }));

  app.use("/api", configRouter);
  app.use("/api", stateRouter);
  app.use("/api", familyRouter);
  app.use("/api", linkRouter);
  app.use("/api", profileRouter);
  app.use("/api", checkinsRouter);
  app.use("/api", audioRouter);
  app.get("/audio/:id/:turn", serveAudio);
  app.use("/api", summaryRouter);
  app.use("/api", planRouter);
  app.use("/api", agentRouter);
  app.use("/api", remindersRouter);
  app.use("/api", pushRouter);
  app.use("/api", weeklyRouter);
  app.use("/api", demoRouter);
  app.use("/api", speechRouter);
  app.use("/api", scriptRouter);

  const publicDir = path.join(__dirname, "..", "public");
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir));
  }

  // SPA fallback: serve index.html for non-/api paths
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) {
      return res
        .status(404)
        .json({ error: { code: "NOT_FOUND", message: "Not found" } });
    }
    const indexFile = path.join(publicDir, "index.html");
    if (fs.existsSync(indexFile)) {
      return res.sendFile(indexFile);
    }
    return res
      .status(503)
      .send("Orlo web app not built yet. Run: cd web && npm install && npm run build");
  });

  return app;
}

const isMain = process.argv[1] && process.argv[1].endsWith("index.js");
if (isMain) {
  const app = createApp();
  initDb(buildEmptyDb)
    .catch((err) => console.warn("[store] init failed:", err.message))
    .finally(() => {
      app.listen(config.port, () => {
        console.log(`[orlo] listening on :${config.port}`);
        startPushLoop();
      });
    });
}
