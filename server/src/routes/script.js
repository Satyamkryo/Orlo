import { Router } from "express";
import { getScript } from "../lib/script.js";

export const scriptRouter = Router();

scriptRouter.get("/script", async (req, res) => {
  try {
    const lang = typeof req.query.lang === "string" && req.query.lang ? req.query.lang : "en-IN";
    const script = await getScript(lang);
    return res.json(script);
  } catch (err) {
    console.warn("[script] failed:", err.message);
    return res
      .status(500)
      .json({ error: { code: "PROVIDER_ERROR", message: "Could not load script." } });
  }
});
