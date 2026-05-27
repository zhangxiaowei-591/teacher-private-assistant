# 教师私人助理服务启动手册

更新时间：2026-05-21

## 用途

这份文档记录教师私人助理本地开发服务的日常启动、停止、访问和排错命令，适合放在 Obsidian 项目知识库中作为固定运维入口。

## 日常启动

在终端运行：

```bash
cd "/Volumes/文件资料等/守之的超级大脑/2.创意工坊&行动系统/2.1 太素元启 Ai/2.1.7 教师私人助理/99.教师私人助理_系统开发/deer-flow-src"
./scripts/serve.sh --dev --daemon --skip-install
```

启动成功后访问：

```text
http://localhost:2026
```

## 参数说明

`--dev`：以开发模式启动，支持前端热更新和后端开发调试。

`--daemon`：后台运行服务，终端可以关闭或继续执行其他命令。

`--skip-install`：跳过依赖安装，日常启动更快。只要依赖没有变化，优先使用这个参数。

## 什么时候不要使用 `--skip-install`

如果出现缺包、依赖变更、安装后首次启动，或刚执行过代码合并，可以去掉 `--skip-install`：

```bash
cd "/Volumes/文件资料等/守之的超级大脑/2.创意工坊&行动系统/2.1 太素元启 Ai/2.1.7 教师私人助理/99.教师私人助理_系统开发/deer-flow-src"
./scripts/serve.sh --dev --daemon
```

## 停止服务

在项目根目录运行：

```bash
./scripts/serve.sh --stop
```

如果当前终端不在项目根目录，先进入目录：

```bash
cd "/Volumes/文件资料等/守之的超级大脑/2.创意工坊&行动系统/2.1 太素元启 Ai/2.1.7 教师私人助理/99.教师私人助理_系统开发/deer-flow-src"
./scripts/serve.sh --stop
```

## 服务端口

启动脚本会拉起三个本地服务：

| 服务 | 端口 | 说明 |
| --- | --- | --- |
| Frontend | `localhost:3000` | Next.js 前端开发服务 |
| Gateway | `localhost:8001` | 后端 REST API 与 agent runtime |
| Nginx | `localhost:2026` | 统一访问入口与反向代理 |

日常使用优先访问：

```text
http://localhost:2026
```

## 查看日志

前端日志：

```bash
tail -f logs/frontend.log
```

后端日志：

```bash
tail -f logs/gateway.log
```

Nginx 日志：

```bash
tail -f logs/nginx.log
```

如果不在项目根目录，先执行：

```bash
cd "/Volumes/文件资料等/守之的超级大脑/2.创意工坊&行动系统/2.1 太素元启 Ai/2.1.7 教师私人助理/99.教师私人助理_系统开发/deer-flow-src"
```

## 快速检查服务是否可用

```bash
curl -I http://127.0.0.1:2026/workspace/chats/new
```

如果返回 `HTTP/1.1 200` 或可重定向状态，说明入口服务已响应。

也可以分别检查：

```bash
curl -I http://127.0.0.1:3000/workspace/chats/new
curl -I http://127.0.0.1:8001/
```

## 常见情况

### 访问 `localhost:2026` 无响应

先确认是否已经启动：

```bash
cd "/Volumes/文件资料等/守之的超级大脑/2.创意工坊&行动系统/2.1 太素元启 Ai/2.1.7 教师私人助理/99.教师私人助理_系统开发/deer-flow-src"
curl -I http://127.0.0.1:2026/workspace/chats/new
```

如果仍无响应，查看日志：

```bash
tail -80 logs/frontend.log
tail -80 logs/gateway.log
tail -80 logs/nginx.log
```

### 端口被占用或状态混乱

先停止，再重新启动：

```bash
cd "/Volumes/文件资料等/守之的超级大脑/2.创意工坊&行动系统/2.1 太素元启 Ai/2.1.7 教师私人助理/99.教师私人助理_系统开发/deer-flow-src"
./scripts/serve.sh --stop
./scripts/serve.sh --dev --daemon --skip-install
```

### 修改了前端代码但页面没有更新

开发模式通常会自动热更新。若页面没有刷新，可以手动刷新浏览器；仍不生效时重启服务：

```bash
./scripts/serve.sh --stop
./scripts/serve.sh --dev --daemon --skip-install
```

## 代码检查

前端静态检查命令：

```bash
cd "/Volumes/文件资料等/守之的超级大脑/2.创意工坊&行动系统/2.1 太素元启 Ai/2.1.7 教师私人助理/99.教师私人助理_系统开发/deer-flow-src/frontend"
pnpm typecheck
pnpm lint
```

最近一次确认结果：

- `pnpm typecheck` 通过
- `pnpm lint` 通过
