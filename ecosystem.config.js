module.exports = {
  apps: [
    {
      name: "global-one-sentence",
      script: "server/index.js",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "256M",
      env: {
        NODE_ENV: "production",
        PORT: 3000,
        DB_PATH: "./data/global_one_sentence.db",
        MAX_TEXT_LENGTH: 100,
        VISIBLE_HISTORY_COUNT: 50,
        HISTORY_STORE_LIMIT: 50,
        MIN_UPDATE_INTERVAL_MS: 250,
        RATE_LIMIT_WINDOW_MS: 60000,
        RATE_LIMIT_MAX_REQUESTS: 30,
        RATE_LIMIT_BLOCK_MS: 30000
      }
    }
  ]
};
