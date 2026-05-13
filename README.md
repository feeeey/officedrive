# OfficeDrive

> 面向企业内网的轻量文件共享系统：登录后管理自己的文件、管理员看全局、任何内网同事可凭直链不登录下载。
> 单 Docker 镜像、SQLite + 本地磁盘、Go + React。

## 功能特性

- **用户系统**：基于用户名 / 密码 + httpOnly Cookie 的会话，密码使用 bcrypt 哈希。
- **角色**：
  - 普通用户：上传/下载/管理自己的文件，可为任意文件生成下载直链。
  - 管理员：能看到所有用户与所有文件，能创建/删除用户、重置密码、提升/撤销管理员。
- **直链下载**：任何文件可生成或撤销一条 `/d/<token>` 公开链接，内网任何人**无需登录**即可下载；撤销后立即失效。
- **现代 UI**：React + Tailwind，深色玻璃拟态风格，简洁有质感，移动端友好。
- **单容器部署**：前端构建产物嵌入 Go 二进制，启动后只暴露一个 HTTP 端口。
- **完全离线运行**：所有依赖在镜像构建阶段拉取，运行时不需要任何外网连接。

## 目录结构

```
.
├── backend/                Go 后端（chi + SQLite + embed 前端）
├── frontend/               React + Vite + TS + Tailwind 前端
├── Dockerfile              多阶段构建：前端 → 后端嵌入 → 极小运行镜像
├── docker-compose.yml      一键启动
├── .env.example            环境变量样例（复制为 .env 后修改）
└── data/                   运行时挂载卷（SQLite 库 + 上传文件，首次启动自动创建）
```

## 快速开始

```bash
git clone <your-fork-url> officedrive
cd officedrive
cp .env.example .env
# 修改 .env 中的 ADMIN_PASSWORD 与 JWT_SECRET（推荐 openssl rand -hex 32）
docker compose up -d --build
```

打开浏览器访问 `http://<服务器内网 IP>:8080`，使用 `.env` 中设定的 `ADMIN_USERNAME` / `ADMIN_PASSWORD` 登录。

> **首次启动**：当数据库中尚不存在任何 admin 用户时，会用 `.env` 里的 admin 账号自动创建初始管理员。后续修改 `.env` 中的 `ADMIN_PASSWORD` **不会**改动已存在用户的密码，请在管理控制台里改。

## 环境变量

| 变量             | 默认       | 说明                                                    |
|------------------|------------|---------------------------------------------------------|
| `HOST_PORT`      | `8080`     | 宿主机暴露端口（容器内部始终 8080）                     |
| `ADMIN_USERNAME` | `admin`    | 仅在首次启动且无任何管理员时使用                        |
| `ADMIN_PASSWORD` | `admin`    | 同上，**生产部署前请务必修改**                          |
| `JWT_SECRET`     | *(空)*     | 留空则启动时随机生成；为了保持会话不被重启吹掉请显式设置 |
| `TOKEN_TTL`      | `168h`     | 登录会话有效期，Go duration 写法                        |
| `MAX_UPLOAD_MB`  | `1024`     | 单个文件最大上传大小（MB）                              |

## 内网/离线部署方案

### 方案 A：构建机有外网 + 服务器有外网（最简单）

```bash
git clone <repo> officedrive && cd officedrive
cp .env.example .env && vim .env
docker compose up -d --build
```

### 方案 B：仅构建机能联网，目标服务器纯离线

```bash
# 1. 在能联网的机器上构建镜像
docker compose build

# 2. 导出镜像
docker save officedrive:latest | gzip > officedrive.tar.gz

# 3. 把以下文件拷贝到离线服务器
#    - officedrive.tar.gz
#    - docker-compose.yml
#    - .env.example  (或编辑好的 .env)

# 4. 在离线服务器上：
docker load < officedrive.tar.gz
cp .env.example .env && vim .env
docker compose up -d   # 注意：不要带 --build
```

### 方案 C：服务器能拉 git，但 docker build 缺外网

在 `docker-compose.yml` 中把 `build` 改成 `image: <你内网 registry>/officedrive:latest`，
在构建机上执行 `docker push`，目标机执行 `docker compose pull && docker compose up -d` 即可。

## 数据与备份

- 所有数据存储在 compose 挂载的 `./data` 目录：
  - `data/officedrive.db` — SQLite 元数据（用户、文件、直链 token）
  - `data/uploads/` — 实际文件存储
- 想备份就把 `data/` 目录打包搬走；想迁移就一并 rsync 到新机即可。
- 升级版本时只需 `git pull && docker compose up -d --build`，挂载卷的数据不会丢。

## 安全建议

- 部署在受信内网，前面**强烈建议**加一层 HTTPS 反代（Nginx / Traefik / Caddy），并在反代层做 IP 白名单。
- 修改默认管理员密码，并将 `JWT_SECRET` 设置为足够长的随机串。
- 上传目录所在磁盘建议预留充足空间，必要时挂独立卷。
- 直链 token 是 32 字节随机 UUID，不可枚举；但任何人拿到链接都能下载，请按需撤销。

## 本地开发

后端：
```bash
cd backend
go run .            # 监听 :8080，使用 ./data 目录
```

前端（新窗口）：
```bash
cd frontend
npm install
npm run dev         # 监听 :5173，自动反代 /api 和 /d 到 :8080
```

修改前端样式后用 `npm run build` 重新构建（生产环境由 Dockerfile 自动完成）。

## License

MIT
