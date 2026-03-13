# Global One-Sentence（全屏共享一句话）

## 1. 产品定位

- 核心理念：所见即所得，所得即共有。
- 目标：提供一个极简、实时的多人共创文字空间。
- 用户路径：访问网页 -> 看到当前文字 -> 修改文字 -> 所有人立即看到更新。

## 2. 技术栈建议

### 前端

- `HTML5/CSS3`：使用 `contenteditable` 实现无缝输入。
- `socket.io-client`：处理前后端实时双向通信。
- `Canvas / CSS Animations`（可选）：实现文字更新震荡或呼吸效果。

### 后端（Node.js）

- `Express`：基础 Web 服务框架。
- `Socket.io`：实时广播核心组件。
- 敏感词过滤库（如 `mint-filter`）：处理违规内容。

### 持久化

- `SQLite`：轻量、部署简单，MVP 首选。
- `Redis`：性能更强，适合高并发场景。

## 3. 核心功能设计

### 3.1 实时同步流程

1. 连接阶段：用户打开页面后建立 `Socket` 连接，服务端返回当前全局文本。
2. 输入阶段：用户输入时，前端防抖（300ms）后提交完整内容。
3. 校验阶段：后端校验长度、频率、敏感词。
4. 广播阶段：通过校验后写入存储，并推送给所有在线用户。

### 3.2 文本自动缩放（Auto-scaling）

- 目标：无论 1 个字还是 50 个字，都尽量撑满屏幕并保持美观。
- 思路：根据 `textContent.length` 动态调整 `font-size`。
- 参考公式：

```text
FontSize = min(MaxFontSize, (ScreenWidth / Length) * K)
```

## 4. 页面样式（UI/UX）

- 风格：极简主义 / 赛博朋克 / 杂志排版感。
- 背景：推荐纯黑 `#000000` 或深灰。
- 字体：粗体无衬线（如 Inter、Impact）或等宽字体。
- 文本颜色：纯白或荧光绿。
- 状态反馈：他人编辑时可叠加轻微呼吸灯、淡化或闪烁提示。
- 布局：无导航、无页脚；文本永远水平和垂直居中；右下角显示在线人数和关于入口。

## 5. 安全与防御（必须实现）

- 字数限制：严格限制最大长度（如 50 或 100）。
- 敏感词过滤：维护 `keywords.txt`，命中后拒绝或替换为 `*`。
- 频率限制：
  - 前端：提交后等待服务端确认，避免连续轰炸。
  - 后端：按 IP 做限流（例如 `express-rate-limit`）。
- 注入防护：仅按纯文本处理，严禁渲染用户输入的 HTML。

## 6. MVP 代码片段（示意）

### 前端（输入防抖）

```javascript
// 监听输入并防抖提交，避免高频请求压垮服务端
const sendUpdate = debounce((content) => {
  if (content.length > 50) return alert("太长了！");
  socket.emit("sync_text", content);
}, 300);

document.getElementById("wall").addEventListener("input", (e) => {
  sendUpdate(e.target.innerText);
});
```

### 后端（过滤与广播）

```javascript
socket.on("sync_text", (newText) => {
  const cleanText = myFilter.filter(newText); // 敏感词过滤
  globalState.text = cleanText;
  socket.broadcast.emit("update_ui", cleanText); // 广播给除发送者外的用户
});
```

## 7. 开发里程碑（可直接执行）

### Milestone 1：跑通最小闭环（1-2 天）

- [ ] 初始化 Node.js 项目，接入 `Express + Socket.io`。
- [ ] 创建单页前端，支持展示和编辑全局文本。
- [ ] 用户连接时拉取当前文本。
- [ ] 输入后 300ms 防抖提交并广播。
- [ ] 使用内存变量完成临时存储。

验收标准：

- 两个浏览器窗口互相可见更新，延迟低于 500ms。
- 刷新页面后可正确拉取当前文本（同一进程内）。

### Milestone 2：安全与可用性（1-2 天）

- [ ] 增加长度校验（前后端双重限制）。
- [ ] 增加敏感词过滤（`keywords.txt` + 服务端过滤逻辑）。
- [ ] 增加频率限制（IP 级别 + 提交状态锁）。
- [ ] 完成 HTML 注入防护（仅纯文本写入和渲染）。

验收标准：

- 超长文本不可提交。
- 敏感词可被替换或拒绝。
- 高频请求会被限制。
- 任意 HTML 标签输入均不会被执行。

### Milestone 3：体验优化与上线准备（1-2 天）

- [ ] 增加自动缩放算法，适配不同长度文本。
- [ ] 增加在线人数显示与连接状态提示。
- [ ] 补充基础动画反馈（可选）。
- [ ] 接入 `SQLite`（或 `Redis`）实现重启后持久化。
- [ ] 完成最小化部署（如 Railway/Render/VPS）。

验收标准：

- 文本在主流分辨率下可读且居中。
- 服务重启后文本不丢失。
- 部署后公网可访问，基础功能完整可用。

## 8. 建议目录结构

```text
Global_One_Sentence/
  |- server/
  |   |- index.js
  |   |- filter.js
  |   |- store.js
  |   |- keywords.txt
  |- web/
  |   |- index.html
  |   |- style.css
  |   |- app.js
  |- readme.md
```

## 9. 下一步建议

优先完成 Milestone 1。等你确认后，我可以直接在当前目录里帮你生成第一版可运行项目骨架（前后端都建好，启动即用）。

## 10. 本地运行

```bash
npm install
npm start
```

默认访问：`http://localhost:3000`

如果端口冲突，可自定义端口：

```bash
PORT=3100 npm start
```

## 11. 环境变量

可参考 `.env.example`：

- `PORT`：服务端口
- `DB_PATH`：SQLite 数据文件路径
- `MAX_TEXT_LENGTH`：最大文本长度
- `MIN_UPDATE_INTERVAL_MS`：单 IP 最短提交间隔
- `RATE_LIMIT_WINDOW_MS`：限流窗口长度
- `RATE_LIMIT_MAX_REQUESTS`：窗口内最大请求数
- `RATE_LIMIT_BLOCK_MS`：超限封禁时长

## 12. 部署说明

阿里云 + 宝塔完整部署步骤见：`DEPLOY_BAOTA.md`
