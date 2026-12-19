# 在场 Web

仓库以 npm workspaces 管理。使用 Node.js 24 和独立的 PostgreSQL 数据库。在仓库根目录执行 `npm ci`，然后进入 `apps/web`。

## 本地运行

在终端为迁移工具、导入脚本和 Next.js 设置同一组环境变量。以下示例只用于本地开发。请将连接串替换为自己的开发库地址。

```bash
export DATABASE_URL='postgresql://localhost:5432/zaichang_dev'
export DATABASE_ADAPTER=pg
export AUTH_SECRET="$(openssl rand -hex 32)"
export NEXT_PUBLIC_API_ENABLED=true
export NEXT_PUBLIC_APP_ENV=development
export NEXT_PUBLIC_PULSE_ENABLED=false
export INVITE_REQUIRED=false
export COMMUNITY_PREVIEW_LIVE=true

npm run db:migrate
node scripts/import-company-directory.mjs
node scripts/import-company-directory.mjs --apply
npm run dev
```

保留同一份密钥，避免重启后所有会话失效。可以通过不纳入 Git 的 `.env.development.local` 向 Next.js 传递配置。直接执行的数据库脚本需要进程环境变量。无数据库时，开发版可浏览公司快照，真实注册、评分和社区写入需要 PostgreSQL。

从 `/rate` 进入独立打分，`/community` 浏览全站信息流。任一可评价的公司都有 `/company/<uuid>/ratings` 和 `/company/<uuid>/community`。完整的文字评价保留在 `/submit/review`。

### 本地预览随开发服务恢复

使用本机 PostgreSQL 且环境休眠后数据库进程会退出时，可在未提交的 `.env.development.local` 同时设置 `PREVIEW_PG_CTL` 和 `PREVIEW_PG_DATA`。前者是可信的 `pg_ctl` 可执行文件绝对路径，后者是已初始化的独立数据目录绝对路径。仅在开发环境、`DATABASE_ADAPTER=pg` 且连接串明确指定 `127.0.0.1` 和非特权端口时生效。开发服务启动时先检查端口，必要时启动数据库并等待就绪。不会创建或重置数据库。使用托管数据库时保留空值。

## 验证

```bash
npm run db:check
npm run lint
npm run typecheck
npm run test:unit
npm run test:integration
npm run research:test:algorithm
npm run build
```

下列测试在已导入公司目录的本地测试库上运行，会创建和清理测试账号。先启动开发服务，并安装 Playwright Chromium。不要使用线上数据库。账号测试会消耗本地注册限流额度。

```bash
PREVIEW_ORIGIN=http://127.0.0.1:3000 node --test scripts/company-directory.test.mjs
npx playwright test tests/account-flow.spec.ts tests/community-flow.spec.ts --project=chromium
RELEASE_BASE_URL=http://127.0.0.1:3000 npm run test:e2e:release
```

## 发布

生产实例继续使用既有的发布检查、邀请制和密钥管理。先备份数据库并执行迁移，再启动新版服务。`COMMUNITY_PREVIEW_LIVE` 只在开发模式且应用环境为 development 时生效。生产帖子和回复在 `/moderation/company-comments` 审核。邮件找回使用已配置的 DirectMail 或 Resend。详见[架构与发布说明](docs/web-architecture-review.md)。
