# 腾讯云服务器部署

博客以动态版运行在腾讯云服务器 `129.211.11.127` 上：Next.js 服务端渲染 + MySQL，文章、生活记录和上传的图片都存在数据库里，写作入口是 `/write/`。HTTPS 和反向代理复用服务器上 `pi-native-crm` 项目的 Caddy 容器。

- 域名：`https://blog.noova.cloud`
- 服务器目录：`/home/ubuntu/noova-blog`
- Compose 项目名：`noova-blog`（容器 `noova-blog-blog-1`、`noova-blog-db-1`）
- 服务名必须叫 `blog` 而不是 `app`：博客与 CRM 共用 `pi-native-crm_internal` 网络，若两边服务名都叫 `app`，Docker DNS 会让 Caddy 的 `app:3000` 随机转发到博客容器，`noova.cloud` 就会间歇变成博客。Caddy 只通过唯一的 `blog-app` 别名访问博客。
- 数据卷：`noova-blog_mysql_data`（在 `/home/ubuntu/noova-blog` 下执行 compose 命令）
- 开发与部署分支：`codex/fullstack`（`codex/static` 保持静态版不变）

## 首次部署

```sh
ssh ubuntu@129.211.11.127
git clone -b codex/fullstack https://github.com/dingzhencoding/personal-blog-template.git /home/ubuntu/noova-blog
cd /home/ubuntu/noova-blog
```

如果服务器直连 GitHub 克隆/拉取卡住，临时改用镜像（克隆后 origin 仍设回 GitHub 官方地址）：

```sh
git clone --depth 1 -b codex/fullstack https://ghfast.top/https://github.com/dingzhencoding/personal-blog-template.git /home/ubuntu/noova-blog
cd /home/ubuntu/noova-blog
git remote set-url origin https://github.com/dingzhencoding/personal-blog-template.git
# 以后 pull 卡住时：
git -c url."https://ghfast.top/https://github.com/".insteadOf="https://github.com/" pull --ff-only
```

继续首次部署：

```sh
cp .env.example .env
# 填写 .env：数据库密码、管理员密码、会话密钥（至少 32 位随机字符）
openssl rand -base64 24   # 可用于生成密码/密钥

docker compose -f compose.yaml -f compose.caddy.yaml up -d --build --remove-orphans
docker compose -f compose.yaml -f compose.caddy.yaml ps
docker compose -f compose.yaml -f compose.caddy.yaml logs --tail=80 blog
```

`.env` 里的 `MYSQL_ROOT_PASSWORD`、`MYSQL_PASSWORD`、`BLOG_ADMIN_PASSWORD`、`BLOG_SESSION_SECRET` 必须全部替换，`.env` 不入 Git。`BLOG_ADMIN_PASSWORD` 是初始管理密码，首次部署后建议登录 `/write/` 点「改密码」改成自己的密码（存在数据库里，立即生效）；数据库里有自定义密码后，`.env` 里的值只在数据库不可用时兜底。如需改回环境变量方式，先删掉 `settings` 表中 `admin_password_hash` 这一行。

`settings` 表（简历指针、管理密码哈希）由 `db/schema.sql` 在首次建库时创建。对已经在运行的数据库，升级后执行一次迁移：

```sh
docker compose -f compose.yaml -f compose.caddy.yaml exec -T db sh -c \
  'MYSQL_PWD="$MYSQL_PASSWORD" mysql -u "$MYSQL_USER" blog' < db/migrations/002-settings.sql
```

修改 `.env` 中的其他配置后重启 `blog` 容器即可：

```sh
docker compose -f compose.yaml -f compose.caddy.yaml up -d blog
```

## 接入共享 Caddy

Caddy 容器 `pi-native-crm-caddy-1` 已占用服务器的 80/443，博客应用加入它的 Docker 网络 `pi-native-crm_internal`（Compose 中别名 `blog-app`）。在宿主机 Caddyfile `/home/ubuntu/pi-native-crm/Caddyfile` 末尾追加站点块（先备份原文件）：

```caddyfile
blog.noova.cloud {
	encode gzip
	reverse_proxy blog-app:3000
}
```

然后重载配置：

```sh
docker exec pi-native-crm-caddy-1 caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
```

Caddyfile 是宿主机文件的 bind mount，CRM 容器重建后配置不会丢失。证书由 Caddy 自动申请和续期，前提是 DNS 的 A 记录已指向 `129.211.11.127`。DNS 在 DNSPod 管理：`blog` 主机记录类型 `A`、记录值 `129.211.11.127`。GitHub 仓库 Settings → Pages 中的 Custom domain 可以清除，静态版已停用。

## 日常发布

在 `codex/fullstack` 修改代码后：

```sh
npm run typecheck && npm run build   # 本地验证
git add <相关文件> && git commit && git push origin codex/fullstack
```

服务器上更新：

```sh
cd /home/ubuntu/noova-blog
git pull --ff-only
docker compose -f compose.yaml -f compose.caddy.yaml up -d --build --remove-orphans
```

内容（文章、生活记录、图片）不需要重新部署，直接在 `/write/` 编辑发布，立即生效。若要把 `content/*.md` 里的既有 Markdown 导入数据库（可重复执行，按类型和 slug 覆盖更新）：

```sh
docker compose -f compose.yaml -f compose.caddy.yaml exec -T blog node scripts/import-content.mjs
```

长期删改文章或替换图片后，可先预览再清理数据库中未被任何文章（含草稿）和简历引用的孤儿媒体文件（默认仅扫描 24 小时前上传的记录）：

```sh
docker compose -f compose.yaml -f compose.caddy.yaml exec -T blog node scripts/cleanup-orphan-media.mjs
docker compose -f compose.yaml -f compose.caddy.yaml exec -T blog node scripts/cleanup-orphan-media.mjs --delete
```

## 备份

定期备份数据库（含图片二进制）：

```sh
umask 077
docker compose -f compose.yaml -f compose.caddy.yaml exec -T db sh -c \
  'MYSQL_PWD="$MYSQL_PASSWORD" mysqldump -u "$MYSQL_USER" --single-transaction --hex-blob --no-tablespaces blog' \
  > blog-backup-$(date +%F).sql
```

更新应用时不要删除 `noova-blog_mysql_data` 卷。恢复：

```sh
docker compose -f compose.yaml -f compose.caddy.yaml exec -T db sh -c \
  'MYSQL_PWD="$MYSQL_PASSWORD" mysql -u "$MYSQL_USER" blog' < blog-backup.sql
```

## 排障

```sh
docker compose -f compose.yaml -f compose.caddy.yaml ps
docker compose -f compose.yaml -f compose.caddy.yaml logs --tail=100 blog
docker compose -f compose.yaml -f compose.caddy.yaml logs --tail=100 db
docker exec pi-native-crm-caddy-1 caddy validate --config /etc/caddy/Caddyfile
curl -I http://127.0.0.1:4173/            # 应用直连（绕过 Caddy）
```

MySQL 只监听 `127.0.0.1:3307`，应用只监听 `127.0.0.1:4173`，公网入口只有 Caddy 的 80/443。
