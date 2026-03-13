const fs = require("fs");
const path = require("path");
const sqlite3 = require("sqlite3");

const DEFAULT_TEXT = "在这里输入一句话...";
const STATE_KEY = "global_text";

const state = {
  text: DEFAULT_TEXT,
  updatedAt: Date.now()
};

let db = null;

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, (error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (error, row) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(row);
    });
  });
}

async function initStore(dbPath) {
  const dir = path.dirname(dbPath);
  fs.mkdirSync(dir, { recursive: true });

  db = new sqlite3.Database(dbPath);

  await run(`
    CREATE TABLE IF NOT EXISTS app_state (
      key TEXT PRIMARY KEY,
      text TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    )
  `);

  const row = await get("SELECT text, updated_at FROM app_state WHERE key = ?", [STATE_KEY]);
  if (row?.text) {
    state.text = row.text;
    state.updatedAt = Number(row.updated_at) || Date.now();
    return state;
  }

  await run("INSERT OR REPLACE INTO app_state (key, text, updated_at) VALUES (?, ?, ?)", [
    STATE_KEY,
    state.text,
    state.updatedAt
  ]);
  return state;
}

function getState() {
  return state;
}

async function updateText(newText) {
  state.text = newText;
  state.updatedAt = Date.now();

  await run("INSERT OR REPLACE INTO app_state (key, text, updated_at) VALUES (?, ?, ?)", [
    STATE_KEY,
    state.text,
    state.updatedAt
  ]);

  return state;
}

function closeStore() {
  return new Promise((resolve) => {
    if (!db) {
      resolve();
      return;
    }

    db.close(() => {
      db = null;
      resolve();
    });
  });
}

module.exports = {
  initStore,
  getState,
  updateText,
  closeStore
};
