# Telie-Chat

一个面向多人实时互动的“单句消息流”产品。  
用户发送一句话后，所有在线用户都会即时看到更新；消息按时间顺序堆叠展示，支持向上滚动查看历史。

## 当前产品形态

- 形态：实时共享消息流（不再是单个 `contenteditable` 全屏编辑）
- 展示：最早消息在上，最新消息在下；最新消息更突出
- 交互：底部输入框，支持 `Enter` 发送和按钮发送
- 历史：默认可查看 50 条（可配置）
- 多端：PC 与手机端均可用，移动端已优化自动滚动跳动问题

## 核心功能

### 1) 实时同步

- 基于 `Socket.io` 双向通信
- 用户连接后收到当前历史消息和在线人数
- 任意用户发送后，服务端广播给所有在线用户

### 2) 消息流与历史浏览

- 按时间顺序显示：旧消息在上，新消息在下
- 消息区可滚动，上滑查看历史记录
- 当用户停留在底部时，新消息自动跟随到底部
- 当用户在浏览历史时，保持当前阅读位置，不强制跳到底部

### 3) 安全与风控

- 字数限制（默认 100）
- 敏感词过滤（`server/keywords.txt`，支持热更新）
- IP 限流（最小提交间隔 + 窗口限流 + 临时封禁）
- 输入按纯文本清洗，避免 HTML 注入

### 4) 持久化

- 使用 `SQLite` 保存当前状态与消息历史
- 进程重启后数据不丢失

## 技术栈

- 前端：原生 `HTML/CSS/JavaScript`
- 实时通信：`Socket.io`
- 后端：`Node.js + Express`
- 数据库：`SQLite`

## 项目结构

```text
Global_One_Sentence/
  |- server/
  |   |- index.js            # Socket 服务与业务入口
  |   |- config.js           # 环境变量配置
  |   |- store.js            # SQLite 持久化与历史管理
  |   |- filter.js           # 敏感词过滤与热更新
  |   |- rate-limiter.js     # 限流逻辑
  |   |- keywords.txt        # 敏感词词库
  |- web/
  |   |- index.html          # 页面结构
  |   |- style.css           # 样式
  |   |- app.js              # 前端交互与渲染
  |- test/
  |   |- filter.test.js
  |   |- rate-limiter.test.js
  |- DEPLOY_BAOTA.md         # 阿里云 + 宝塔部署文档
  |- .env.example
  |- ecosystem.config.js
  |- Dockerfile
```

## 本地运行

```bash
npm install
npm start
```

默认访问：`http://localhost:3000`

## 测试

```bash
npm test
```

## 关键环境变量

参考 `.env.example`：

- `PORT`：服务端口
- `DB_PATH`：SQLite 文件路径
- `MAX_TEXT_LENGTH`：最大消息长度
- `VISIBLE_HISTORY_COUNT`：客户端可见历史条数（默认 50）
- `HISTORY_STORE_LIMIT`：数据库保留历史条数（默认 50）
- `MIN_UPDATE_INTERVAL_MS`：最小提交间隔
- `RATE_LIMIT_WINDOW_MS`：限流窗口时长
- `RATE_LIMIT_MAX_REQUESTS`：窗口内最大请求数
- `RATE_LIMIT_BLOCK_MS`：超限后封禁时长


## 当前定位说明

本项目已从“全屏共享一句话编辑器”演进为“实时单句消息流”。  
若后续继续迭代，可在此基础上增加：

- 频道 / 房间机制
- 消息删除与审核后台
- 用户身份与昵称体系
- 消息检索与分页历史
