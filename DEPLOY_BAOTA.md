# Global One-Sentence 部署指南（阿里云 + 宝塔）

## 1. 服务器准备

- 在宝塔 `软件商店` 安装：
  - `Node.js 版本管理器`
  - `PM2 管理器`（可选，但建议）
  - `Nginx`
- 确认安全组和服务器防火墙已放行 `80/443`（若直连端口还要放行 `3000`）。

## 2. 域名解析配置（你有自己的域名时）

以下以子域名 `text.example.com` 为例（推荐用子域名，不影响主站）：

1. 登录你的域名 DNS 管理平台（阿里云解析 / Cloudflare / DNSPod 等）。
2. 新增解析记录：
   - 主机记录：`text`
   - 记录类型：`A`
   - 记录值：你的阿里云服务器公网 IP
   - TTL：默认即可（例如 600）
3. 若你要用根域名（`example.com`）：
   - 直接把 `@` 记录到服务器 IP（A 记录）
   - 如果已有网站在根域名，建议不要覆盖，改用子域名
4. 等待解析生效后，在本机验证：

```bash
ping text.example.com
```

返回 IP 与服务器公网 IP 一致即可继续。

> 建议先完成 DNS 解析再去宝塔申请 SSL，否则 Let’s Encrypt 可能验证失败。

## 3. 上传项目

把项目上传到服务器目录，例如：

```bash
/www/wwwroot/global-one-sentence
```

进入项目目录后安装依赖：

```bash
npm install --production
```

## 4. 配置环境变量

复制环境变量模板：

```bash
cp .env.example .env
```

按需修改 `.env`，常用项如下：

- `PORT=3000`
- `DB_PATH=./data/global_one_sentence.db`
- `MAX_TEXT_LENGTH=100`
- `VISIBLE_HISTORY_COUNT=50`
- `HISTORY_STORE_LIMIT=50`
- `MIN_UPDATE_INTERVAL_MS=250`

> `DB_PATH` 推荐使用项目内 `data` 目录，便于备份。

## 5. 启动方式（推荐 PM2）

### 方式 A：使用 `ecosystem.config.js`（推荐）

```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

查看状态：

```bash
pm2 list
pm2 logs global-one-sentence
```

### 方式 B：直接命令启动

```bash
PORT=3000 DB_PATH=./data/global_one_sentence.db pm2 start server/index.js --name global-one-sentence
pm2 save
pm2 startup
```

## 6. 宝塔网站与反向代理（绑定你的域名）

1. 在宝塔 `网站` 中新增站点，域名填你的真实域名，例如 `text.example.com`。
2. 站点根目录可随意（本项目最终由 Node 服务提供，不依赖静态目录内容）。
3. 进入该站点 `设置 -> 域名管理`，确认域名已绑定。
4. 进入该站点 `设置 -> 反向代理`，新增代理：
   - 代理名称：`global-one-sentence`
   - 目标 URL：`http://127.0.0.1:3000`
   - 发送域名：`$host`
5. 进入该站点 `设置 -> SSL`：
   - 选择 `Let's Encrypt`
   - 勾选你的域名并申请证书
   - 开启 `强制 HTTPS`
6. 如果你在阿里云使用了 CDN/代理，首次签发证书失败时可先临时关闭代理，签发成功后再打开。

## 7. Nginx WebSocket 关键配置

宝塔反向代理通常会自动处理，但请确认站点配置里有以下头部：

```nginx
proxy_set_header Upgrade $http_upgrade;
proxy_set_header Connection "upgrade";
proxy_set_header Host $host;
proxy_http_version 1.1;
```

否则 `Socket.io` 可能无法正常升级连接。

## 8. 域名相关常见问题

- 访问域名显示宝塔默认页：检查站点是否绑定了正确域名，且反向代理已启用。
- 证书申请失败：优先检查域名解析是否生效，`80` 端口是否放行。
- HTTPS 正常但实时不同步：通常是 WebSocket 头缺失，按上面的 Nginx 配置补齐。
- 配置后仍访问旧页面：清浏览器缓存，或等 DNS 缓存过期。

## 9. 验证是否部署成功

- 浏览器访问你的域名，页面可打开。
- 打开两个浏览器窗口，文本可实时同步。
- 重启进程后（`pm2 restart global-one-sentence`）文本不丢失，说明 SQLite 持久化生效。

## 10. 日常运维建议

- 备份：定期备份 `data/global_one_sentence.db`。
- 更新：
  1. 上传新代码
  2. `npm install --production`
  3. `pm2 restart global-one-sentence`
- 排障：优先看 `pm2 logs global-one-sentence` 与宝塔 Nginx 错误日志。
