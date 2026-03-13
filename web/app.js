const socket = io();
const wall = document.getElementById("wall");
const statusText = document.getElementById("statusText");
const onlineCount = document.getElementById("onlineCount");
const typingHint = document.getElementById("typingHint");
const updatedAtText = document.getElementById("updatedAtText");

const MAX_TEXT_LENGTH = 100;
const DEBOUNCE_MS = 300;

let isComposing = false;
let isUpdating = false;
let latestServerText = "";
let latestServerUpdatedAt = 0;
let queuedContent = "";
let typingTimer = null;
let typingEmitTimer = null;

function sanitizeInput(text) {
  return text.replace(/\r?\n/g, " ").replace(/\s+/g, " ").trim();
}

function setStatus(message, isError = false) {
  statusText.textContent = message;
  statusText.style.color = isError ? "#ff7a7a" : "";
}

function calcFontSize(text) {
  const length = Math.max((text || "").trim().length, 1);
  const width = window.innerWidth;
  const height = window.innerHeight;
  const maxSize = 180;
  const minSize = 28;
  const estimatedArea = width * height * 0.26;
  const byArea = Math.floor(Math.sqrt(estimatedArea / length) * 1.75);
  const byWidth = Math.floor((width / Math.min(Math.max(length, 1), 28)) * 1.1);
  const computed = Math.min(byArea, byWidth * 1.6);
  return Math.max(minSize, Math.min(maxSize, computed));
}

function renderText(text, remote = false) {
  wall.style.fontSize = `${calcFontSize(text)}px`;
  wall.textContent = text;
  if (remote) {
    wall.classList.remove("remote-updated");
    void wall.offsetWidth;
    wall.classList.add("remote-updated");
  }
}

function resizeByCurrentContent() {
  const currentText = wall.innerText || "在这里输入一句话...";
  wall.style.fontSize = `${calcFontSize(currentText)}px`;
}

function debounce(fn, delay) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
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

function emitTyping() {
  const now = Date.now();
  if (typingEmitTimer && now - typingEmitTimer < 800) {
    return;
  }
  typingEmitTimer = now;
  socket.emit("typing");
}

const sendUpdate = debounce((content) => {
  if (isUpdating) {
    queuedContent = content;
    return;
  }

  if (!content) {
    queuedContent = "";
    // 用户清空后可能正在准备输入新内容，不要强制回填旧文本
    setStatus("请输入内容");
    resizeByCurrentContent();
    return;
  }

  if (content.length > MAX_TEXT_LENGTH) {
    setStatus(`字数不能超过 ${MAX_TEXT_LENGTH}`, true);
    resizeByCurrentContent();
    return;
  }

  isUpdating = true;
  setStatus("正在同步...");
  const clientBaseUpdatedAt = latestServerUpdatedAt;
  socket.emit("sync_text", { text: content, baseUpdatedAt: clientBaseUpdatedAt }, (result) => {
    isUpdating = false;
    if (!result) {
      setStatus("同步失败", true);
      resizeByCurrentContent();
      return;
    }

    if (!result.ok) {
      if (!result.error) {
        setStatus("同步失败", true);
        return;
      }
      const errorCode = result.error.code;
      if (errorCode === "VERSION_CONFLICT") {
        latestServerText = result.error.latestText || latestServerText;
        latestServerUpdatedAt = result.error.latestUpdatedAt || latestServerUpdatedAt;
        renderText(latestServerText, true);
        setStatus("检测到冲突，已同步最新内容，请重新输入", true);
        return;
      }

      const retryAfterMs = result.error.retryAfterMs;
      const suffix = retryAfterMs ? `（约 ${(retryAfterMs / 1000).toFixed(1)} 秒后重试）` : "";
      setStatus(`${result.error.message}${suffix}`, true);
      if (queuedContent && queuedContent !== content) {
        const nextContent = queuedContent;
        queuedContent = "";
        sendUpdate(nextContent);
      }
      return;
    }

    latestServerText = result.text;
    latestServerUpdatedAt = result.updatedAt || latestServerUpdatedAt;
    // 成功提交时不重写文本，避免打字过程中光标跳动
    resizeByCurrentContent();
    updateUpdatedAtText(latestServerUpdatedAt);
    setStatus("同步成功");

    if (queuedContent && queuedContent !== content) {
      const nextContent = queuedContent;
      queuedContent = "";
      sendUpdate(nextContent);
    }
  });
}, DEBOUNCE_MS);

socket.on("connect", () => {
  setStatus("已连接");
});

socket.on("disconnect", () => {
  setStatus("连接断开，正在重连...", true);
});

socket.on("init_text", (payload) => {
  const text = payload?.text || "在这里输入一句话...";
  latestServerText = text;
  latestServerUpdatedAt = payload?.updatedAt || Date.now();
  renderText(text);
  onlineCount.textContent = `在线人数：${payload?.onlineCount ?? 1}`;
  updateUpdatedAtText(latestServerUpdatedAt);
  showTypingHint("无人输入");
  setStatus("准备就绪");
});

socket.on("update_ui", (payload) => {
  const text = payload?.text || "";
  if (!text) return;
  latestServerText = text;
  latestServerUpdatedAt = payload?.updatedAt || latestServerUpdatedAt;
  updateUpdatedAtText(latestServerUpdatedAt);
  const isEditing = document.activeElement === wall;

  // 当前正在输入时不强制覆盖，避免光标跳动；冲突在提交时处理
  if (!isEditing) {
    renderText(text, true);
  }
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

wall.addEventListener("compositionstart", () => {
  isComposing = true;
});

wall.addEventListener("compositionend", () => {
  isComposing = false;
  const content = sanitizeInput(wall.innerText);
  resizeByCurrentContent();
  sendUpdate(content);
});

wall.addEventListener("input", () => {
  const content = sanitizeInput(wall.innerText);
  resizeByCurrentContent();
  emitTyping();
  if (!isComposing) {
    sendUpdate(content);
  }
});

window.addEventListener("resize", () => {
  resizeByCurrentContent();
});
