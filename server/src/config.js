function parseLimit(value) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export const config = {
  port: Number(process.env.PORT || 3000),
  sarvamApiKey: process.env.SARVAM_API_KEY || "",
  dailyCallLimit: parseLimit(process.env.SARVAM_DAILY_CALL_LIMIT),
  version: "0.1.0",
};
