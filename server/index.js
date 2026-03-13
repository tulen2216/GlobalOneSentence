const http = require("http");
const path = require("path");

const express = require("express");
const { Server } = require("socket.io");

const config = require("./config");
const { initStore, getState, updateText, closeStore } = require("./store");
const { createKeywordStore, replaceSensitiveWords } = require("./filter");
const { createRateLimiter } = require("./rate-limiter");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const keywordStore = createKeywordStore();
const rateLimiter = createRateLimiter({
  minUpdateIntervalMs: config.minUpdateIntervalMs,
  rateLimitWindowMs: config.rateLimitWindowMs,
  rateLimitMaxRequests: config.rateLimitMaxRequests,
  rateLimitBlockMs: config.rateLimitBlockMs
});

let cleanupTimer = null;

app.use(express.static(path.join(__dirname, "..", "web")));

function errorResponse(code, message, extra = {}) {
  return {
    ok: false,
    error: {
      code,
      message,
      ...extra
    }
  };
}

function getClientIp(socket) {
  return (
    socket.handshake.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
    socket.handshake.address ||
    "unknown"
  );
}

function sanitizeIncomingText(rawText) {
  return rawText
    .replace(/<[^>]*>/g, "")
    .replace(/\r?\n/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

io.on("connection", (socket) => {
  const current = getState();
  socket.emit("init_text", {
    text: current.text,
    updatedAt: current.updatedAt,
    onlineCount: io.engine.clientsCount
  });

  io.emit("online_count", io.engine.clientsCount);

  socket.on("typing", () => {
    socket.broadcast.emit("typing", { editorId: socket.id, at: Date.now() });
  });

  socket.on("sync_text", async (payload, callback) => {
    try {
      const rawText = typeof payload?.text === "string" ? payload.text : "";
      const plainText = sanitizeIncomingText(rawText);
      const baseUpdatedAt = Number(payload?.baseUpdatedAt) || 0;

      if (!plainText) {
        callback?.(errorResponse("EMPTY_TEXT", "内容不能为空"));
        return;
      }

      if (plainText.length > config.maxTextLength) {
        callback?.(errorResponse("TEXT_TOO_LONG", `字数不能超过 ${config.maxTextLength}`));
        return;
      }

      const currentState = getState();
      if (baseUpdatedAt && baseUpdatedAt < currentState.updatedAt) {
        callback?.(
          errorResponse("VERSION_CONFLICT", "内容已被其他用户更新，请基于最新内容重试", {
            latestText: currentState.text,
            latestUpdatedAt: currentState.updatedAt
          })
        );
        return;
      }

      const ip = getClientIp(socket);
      const rateLimitResult = rateLimiter.check(ip);
      if (rateLimitResult.limited) {
        callback?.(
          errorResponse(rateLimitResult.code, rateLimitResult.message, {
            retryAfterMs: rateLimitResult.retryAfterMs
          })
        );
        return;
      }

      const cleanText = replaceSensitiveWords(plainText, keywordStore.getKeywords());
      const updated = await updateText(cleanText);

      io.emit("update_ui", {
        text: updated.text,
        updatedAt: updated.updatedAt,
        editorId: socket.id
      });

      callback?.({ ok: true, text: updated.text, updatedAt: updated.updatedAt });
    } catch (error) {
      callback?.(errorResponse("INTERNAL_ERROR", "服务繁忙，请稍后重试"));
    }
  });

  socket.on("disconnect", () => {
    io.emit("online_count", io.engine.clientsCount);
  });
});

async function bootstrap() {
  await initStore(config.dbPath);

  cleanupTimer = setInterval(() => {
    rateLimiter.sweep();
  }, config.rateLimitWindowMs);

  server.listen(config.port, () => {
    console.log(`Global One-Sentence server is running at http://localhost:${config.port}`);
  });
}

let shuttingDown = false;
async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;

  if (cleanupTimer) {
    clearInterval(cleanupTimer);
  }

  keywordStore.stop();
  await closeStore();
  server.close(() => process.exit(0));
}

bootstrap().catch((error) => {
  console.error("服务启动失败：", error);
  process.exit(1);
});

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
