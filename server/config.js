const path = require("path");

function toNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

module.exports = {
  port: toNumber(process.env.PORT, 3000),
  maxTextLength: toNumber(process.env.MAX_TEXT_LENGTH, 100),
  visibleHistoryCount: toNumber(process.env.VISIBLE_HISTORY_COUNT, 50),
  historyStoreLimit: toNumber(process.env.HISTORY_STORE_LIMIT, 50),
  minUpdateIntervalMs: toNumber(process.env.MIN_UPDATE_INTERVAL_MS, 250),
  rateLimitWindowMs: toNumber(process.env.RATE_LIMIT_WINDOW_MS, 60 * 1000),
  rateLimitMaxRequests: toNumber(process.env.RATE_LIMIT_MAX_REQUESTS, 30),
  rateLimitBlockMs: toNumber(process.env.RATE_LIMIT_BLOCK_MS, 30 * 1000),
  dbPath: process.env.DB_PATH || path.join(__dirname, "..", "data", "global_one_sentence.db")
};
