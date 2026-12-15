# TinyDo Web 版部署

> 目标：把 Web 版挂到自己的服务器上，iPhone 用 Safari「添加到主屏幕」当 App 用。
> 数据仍然在**浏览器本地**（IndexedDB），多端靠七牛云 Kodo 同步，服务端不存任务。

## 现在跑在哪

| 项目 | 值 |
|------|-----|
| 服务器 | `<你的服务器IP>`（Ubuntu 22.04，Docker） |
| 容器 | `tinydo-web`（`nginx:1.27-alpine`，映射 `8082:80`） |
| 站点目录 | `/opt/projects/tinydo/web`（CI 把 `dist/` rsync 到这里） |
| nginx 配置 | `/opt/projects/tinydo/nginx/default.conf`（仓库里的 `deploy/nginx.conf`） |
| compose 文件 | `/opt/tinydo/docker-compose.yml` |
| 对外地址 | `http://<你的服务器IP>:8082/`（**需要先在云厂商安全组放行 8082 端口**） |

> ⚠️ 云厂商安全组默认只放行 SSH 等少数端口，**8082 需要单独放行**：
> 控制台 → 云服务器/轻量应用服务器 → 防火墙（安全组）→ 入站规则 →
> 添加 TCP:8082，来源 0.0.0.0/0，保存即生效。
> 不占用 80（留给其他服务）；以后要 HTTPS 再放行 443。

## 架构（为什么不需要后端）

```
浏览器（IndexedDB + sql.js） ──静态文件── nginx(tinydo-web)
        │
        ├─ 云同步 ─→ /qiniu-rs  ─┐
        ├─ 上传   ─→ /qiniu-up  ─┼→ 七牛云 Kodo（签名在浏览器里算）
        │                        │
        ├─ 下载   ─→ 直连桶域名  ┘   （七牛下载带 CORS；直连失败才回退反代）
        │      └─ 回退 ─→ /qiniu-dl/<原host>/<路径>（保留 Host、去掉 Referer）
        └─ 朗读   ─→ /tts-edge   → 微软 Edge TTS（补客户端头，可选）
```

七牛的 rs/up 接口不返回 CORS 头、微软会对直连的 WebSocket 打分，所以这两类走同源反代。

**下载要小心两件事**：七牛按 Host 头选桶（换成反代地址会 `404 no such domain`），
而且桶若开了防盗链，浏览器带的 Referer 会被 `403`。所以策略是「先直连桶域名，
失败再走 `/qiniu-dl/<原host>/<路径>`」，反代保留原 Host、去掉 Referer。
这条回退路由只放行七牛域名后缀（`*.qbox.me` / `*.clouddn.com` / `*.qnssl.com` /
`*.qiniudn.com`），绑了自定义域名的话要把它加进 `deploy/nginx.conf` 的 map。

## 日常更新（推荐：走 Gitea CI）

1. 本地改完，推到 Gitea 的 `main`。
2. Gitea Actions 自动执行 `.gitea/workflows/deploy.yml`：
   拉代码 → `npm ci` → `npm run build` → `rsync dist/ /opt/projects/tinydo/web/` → 健康检查。
3. nginx 读到的是新文件，**不用重启容器**。手机上重新打开（或下拉刷新）就是新版；
   Service Worker 会清掉旧缓存。

前提（一次性，已配好）：

- `gitea-runner` 用户对 `/opt/projects/tinydo/web` 有写权限；
- 仓库里配了 Actions secret `CI_CLONE_TOKEN`（只读 token；Gitea 开了「必须登录才能看仓库」，
  匿名 clone 会被 401，所以 CI 用它检出代码）；
- runner 标签是 `host`（host 执行器，有 node 22，没有 docker 权限，所以 CI 不 build 镜像）；
- runner 的内存上限从 192M 放宽到 `MemoryHigh=1G / MemoryMax=1536M`
  （drop-in：`/etc/systemd/system/gitea-runner.service.d/memory.conf`）。原来 192M 的软上限
  会让 `npm ci` 一直卡在内存回收里（进程 D 状态、日志不推进），构建根本跑不完；
- 服务器加了 2G swap（`/swapfile`，由 `swapfile.service` 开机挂载），给构建留余量，避免 OOM。

一次完整的 CI 大约 70 秒（clone → npm ci → vite build → rsync → 健康检查）。

### 把代码推到 Gitea

仓库里已经加好远端（只差凭据）：

```bash
git push gitea main      # 用户名 liulei，密码用 Gitea 的访问令牌（不是登录密码）
```

令牌在 Gitea → 头像 → 设置 → 应用 → 生成令牌（勾选仓库读写）。想免输可以把凭据存进钥匙串：
`git config --global credential.helper osxkeychain`。

## 手动部署（不依赖 CI）

> CI 只发布 `dist/`。**改 `deploy/nginx.conf` 不会自动生效**，需要手动推上去并重启容器：

```bash
scp deploy/nginx.conf root@<你的服务器IP>:/opt/projects/tinydo/nginx/default.conf
ssh root@<你的服务器IP> 'docker restart tinydo-web'
```

本地手动发版：

```bash
npm ci
npm run build
rsync -az --delete dist/ root@<你的服务器IP>:/opt/projects/tinydo/web/
ssh root@<你的服务器IP> 'chmod -R a+rX /opt/projects/tinydo/web'
```

首次在一台新服务器上从零起：

```bash
# 仓库根目录
scp deploy/nginx.conf        root@<server>:/opt/projects/tinydo/nginx/default.conf
scp deploy/docker-compose.yml root@<server>:/opt/tinydo/docker-compose.yml
ssh root@<server> 'mkdir -p /opt/projects/tinydo/web && chmod -R a+rX /opt/projects/tinydo/web && cd /opt/tinydo && docker compose up -d'
```

也可以完全不挂目录、直接构建镜像（适合丢到任意支持 Docker 的机器）：

```bash
docker build -f deploy/Dockerfile -t tinydo-web .
docker run -d --name tinydo-web -p 8082:80 tinydo-web
```

## 换成 HTTPS + 域名（建议）

现在是 IP + HTTP。PWA 的主屏图标、全屏打开都能用，但 HTTP 下：

- Service Worker **不生效**（浏览器只在安全上下文注册），所以断网打不开、也没有离线缓存；
- 数据明文过网，同步密钥也存浏览器里。

要补齐，只需要一个解析到这台服务器的域名：

1. DNS 加一条 A 记录，比如 `todo.example.com → <你的服务器IP>`；
2. 安全组放行 443；
3. 服务器上签证书（nginx 在容器里，宿主机装 certbot 签完把证书挂进去，或者换成 caddy 自动签）。

签完把 `deploy/nginx.conf` 的 `listen 80` 改成 80+443、补 `ssl_certificate`，重启容器即可。
在 HTTPS 之前，建议先别把同步密钥填进手机版。

## iOS「添加到主屏幕」

1. Safari 打开 `http://<你的服务器IP>:8082/`（等端口放行后）。
2. 底部 **分享** → **添加到主屏幕** → 名字保持 `TinyDo` → 添加。
3. 从主屏图标打开就是全屏（没有地址栏），关掉再开数据都在。
4. 进「设置 → 同步」填七牛云 Kodo 的 Bucket / Region / AK / SK，
   和电脑端填同一套，点「连接」后自动拉取合并。

> 数据是按浏览器隔离的：**主屏 App 和 Safari 标签页是同一个存储**（同一个站点），
> 但换浏览器、清空网站数据都会丢。建议偶尔在「设置 → 导出数据」留一份备份。

> iOS 的「7 天不用就清站点存储」规则**不适用于已加到主屏的 Web App**，
> 所以做成主屏 App 反而比收藏成书签更安全。

## 已知限制

- **AI 面板（小柴）在 Web 上不可用**：浏览器直连 `api.deepseek.com` 会被 CORS 拦，
  要么走服务端代理（等于开一个能转发任意 API Key 的口子，没做），要么在桌面端用。
- **外部助手本地 API** 只有 Electron 版有（浏览器里没有本地端口）。
- TTS 的 `edge` 引擎依赖 `/tts-edge` 反代；反代挂了会自动降级系统语音。

## 排错

```bash
# 容器状态 / 日志
ssh root@<server> 'docker ps --filter name=tinydo-web; docker logs --tail 50 tinydo-web'

# 本机直连（绕过安全组，判断是服务问题还是端口没放行）
ssh root@<server> 'curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8082/manifest.webmanifest'

# 容器里看到的文件
ssh root@<server> 'docker exec tinydo-web ls -l /usr/share/nginx/html | head'
```

- **403**：多半是文件权限（`chmod -R a+rX /opt/projects/tinydo/web`）。CI 用 git checkout 出来是 644，正常。
- **改了 nginx 配置不生效**：配置只在启动时读，`docker restart tinydo-web`。
- **手机打开是旧版**：Service Worker 缓存，彻底关掉重开；或 Safari 设置里清该站点数据。
