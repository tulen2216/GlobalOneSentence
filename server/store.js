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
let history = [];
let maxHistoryStoreLimit = 50;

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

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (error, rows) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(rows || []);
    });
  });
}

async function initStore(dbPath, historyStoreLimit = 50) {
  maxHistoryStoreLimit = Math.max(10, historyStoreLimit);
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

  await run(`
    CREATE TABLE IF NOT EXISTS message_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      text TEXT NOT NULL,
      created_at INTEGER NOT NULL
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

  const rows = await all(
    "SELECT id, text, created_at FROM message_history ORDER BY id DESC LIMIT ?",
    [maxHistoryStoreLimit]
  );
  history = rows
    .reverse()
    .map((row) => ({ id: row.id, text: row.text, createdAt: Number(row.created_at) || Date.now() }));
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

  await run("INSERT INTO message_history (text, created_at) VALUES (?, ?)", [state.text, state.updatedAt]);
  const row = await get("SELECT id, text, created_at FROM message_history WHERE rowid = last_insert_rowid()");
  const inserted = {
    id: row?.id || Date.now(),
    text: row?.text || state.text,
    createdAt: Number(row?.created_at) || state.updatedAt
  };
  history.push(inserted);

  // 仅保留最新 N 条历史，避免数据库无限增长
  await run(
    `
      DELETE FROM message_history
      WHERE id NOT IN (
        SELECT id FROM message_history ORDER BY id DESC LIMIT ?
      )
    `,
    [maxHistoryStoreLimit]
  );

  if (history.length > maxHistoryStoreLimit) {
    history = history.slice(-maxHistoryStoreLimit);
  }

  return state;
}

function getHistory(limit = 6) {
  if (limit <= 0) return [];
  return history.slice(-limit);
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
  getHistory,
  closeStore
};
