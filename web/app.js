const socket = io();
const stack = document.getElementById("stack");
const composerInput = document.getElementById("composerInput");
const sendBtn = document.getElementById("sendBtn");
const statusText = document.getElementById("statusText");
const onlineCount = document.getElementById("onlineCount");
const typingHint = document.getElementById("typingHint");
const updatedAtText = document.getElementById("updatedAtText");

const MAX_TEXT_LENGTH = 100;
const VISIBLE_HISTORY_COUNT = 50;

let isSending = false;
let typingTimer = null;
let typingEmitAt = 0;
let messageHistory = [];

function sanitizeInput(text) {
  return text.replace(/\r?\n/g, " ").replace(/\s+/g, " ").trim();
}

function setStatus(message, isError = false) {
  statusText.textContent = message;
  statusText.style.color = isError ? "#ff7a7a" : "";
}

function formatUpdatedAt(timestamp) {
  if (!timestamp) return "最近更新：--";
  const date = new Date(timestamp);
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `最近更新：${hh}:${mm}:${ss}`;
}

function updateUpdatedAtText(timestamp) {
  updatedAtText.textContent = formatUpdatedAt(timestamp);
}

function showTypingHint(message, active = false) {
  typingHint.textContent = message;
  typingHint.classList.toggle("typing", active);
}

function calcBottomFontSize(text) {
  const length = Math.max((text || "").length, 1);
  const width = window.innerWidth;
  const height = window.innerHeight;
  const minSize = 30;
  const maxSize = 108;
  const byArea = Math.floor(Math.sqrt((width * height * 0.18) / length) * 1.6);
  return Math.max(minSize, Math.min(maxSize, byArea));
}

function isNearBottom() {
  const threshold = 24;
  return stack.scrollHeight - stack.scrollTop - stack.clientHeight < threshold;
}

function scrollToBottom(force = false) {
  if (force || isNearBottom()) {
    const prevBehavior = stack.style.scrollBehavior;
    stack.style.scrollBehavior = "auto";
    stack.scrollTop = stack.scrollHeight;
    stack.style.scrollBehavior = prevBehavior;
  }
}

function renderStack() {
  const prevScrollTop = stack.scrollTop;
  const stickBottom = isNearBottom();
  stack.innerHTML = "";
  const recent = [...messageHistory]
    .sort((a, b) => (a.createdAt - b.createdAt) || (a.id - b.id))
    .slice(-VISIBLE_HISTORY_COUNT);
  if (recent.length === 0) {
    const placeholder = document.createElement("div");
    placeholder.className = "stack-item is-newest";
    placeholder.textContent = "还没有消息，发第一句吧";
    placeholder.style.fontSize = "32px";
    placeholder.style.opacity = "0.72";
    stack.appendChild(placeholder);
    scrollToBottom(true);
    return;
  }

  const newestIndex = recent.length - 1;
  const bottomSize = calcBottomFontSize(recent[newestIndex].text || "");

  recent.forEach((item, index) => {
    const distance = newestIndex - index;
    const line = document.createElement("div");
    line.className = "stack-item";
    if (distance === 0) {
      line.classList.add("is-newest");
    }

    const sizeScale = Math.max(0.5, 1 - distance * 0.1);
    const opacity = Math.max(0.2, 1 - distance * 0.16);
    const fontSize = Math.floor(bottomSize * sizeScale);
    line.style.fontSize = `${fontSize}px`;
    line.style.opacity = String(opacity);
    line.style.transform = "translateX(-50%)";
    line.textContent = item.text;
    stack.appendChild(line);
  });

  if (stickBottom) {
    scrollToBottom(true);
  } else {
    // 非底部阅读状态时，重绘后保持当前位置，避免移动端跳动
    stack.scrollTop = prevScrollTop;
  }
}

function emitTyping() {
  const now = Date.now();
  if (now - typingEmitAt < 800) return;
  typingEmitAt = now;
  socket.emit("typing");
}

function enqueueHistory(history) {
  if (!Array.isArray(history)) return;
  messageHistory = history
    .filter((item) => item && typeof item.text === "string" && item.text.trim())
    .map((item) => ({
      id: item.id || Date.now(),
      text: item.text,
      createdAt: Number(item.createdAt) || Date.now()
    }));
  renderStack();
}

function appendOneMessage(text, createdAt = Date.now()) {
  if (!text) return;
  messageHistory.push({ id: createdAt, text, createdAt });
  if (messageHistory.length > 30) {
    messageHistory = messageHistory.slice(-30);
  }
  renderStack();
}

function handleSend() {
  const content = sanitizeInput(composerInput.value);
  if (!content) {
    setStatus("请输入内容");
    return;
  }

  if (content.length > MAX_TEXT_LENGTH) {
    setStatus(`字数不能超过 ${MAX_TEXT_LENGTH}`, true);
    return;
  }

  if (isSending) return;
  isSending = true;
  sendBtn.disabled = true;
  setStatus("发送中...");

  socket.emit("sync_text", { text: content }, (result) => {
    isSending = false;
    sendBtn.disabled = false;
    if (!result?.ok) {
      const msg = result?.error?.message || "发送失败";
      const retryAfterMs = result?.error?.retryAfterMs;
      const suffix = retryAfterMs ? `（约 ${(retryAfterMs / 1000).toFixed(1)} 秒后重试）` : "";
      setStatus(`${msg}${suffix}`, true);
      return;
    }

    if (Array.isArray(result.history)) {
      enqueueHistory(result.history);
    } else {
      appendOneMessage(result.text, result.updatedAt);
    }

    updateUpdatedAtText(result.updatedAt);
    composerInput.value = "";
    setStatus("发送成功");
  });
}

socket.on("connect", () => {
  setStatus("已连接");
});

socket.on("disconnect", () => {
  setStatus("连接断开，正在重连...", true);
});

socket.on("init_text", (payload) => {
  onlineCount.textContent = `在线人数：${payload?.onlineCount ?? 1}`;
  updateUpdatedAtText(payload?.updatedAt || Date.now());
  showTypingHint("无人输入");
  enqueueHistory(payload?.history || []);
  setStatus("准备就绪");
});

socket.on("update_ui", (payload) => {
  if (Array.isArray(payload?.history)) {
    enqueueHistory(payload.history);
  } else if (payload?.text) {
    appendOneMessage(payload.text, payload.updatedAt);
  }
  updateUpdatedAtText(payload?.updatedAt || Date.now());
});

socket.on("online_count", (count) => {
  onlineCount.textContent = `在线人数：${count}`;
});

socket.on("typing", () => {
  showTypingHint("有人正在输入...", true);
  if (typingTimer) {
    clearTimeout(typingTimer);
  }
  typingTimer = setTimeout(() => {
    showTypingHint("无人输入");
  }, 1500);
});

composerInput.addEventListener("input", () => {
  emitTyping();
});

composerInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    handleSend();
  }
});

sendBtn.addEventListener("click", () => {
  handleSend();
});

window.addEventListener("resize", () => {
  renderStack();
});
