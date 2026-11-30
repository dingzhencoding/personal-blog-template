# 个人博客 · 动态版

保留星空极光与赛博编程主题、代码雨、搜索、Markdown 阅读、Mermaid、生活照片图库和其他浏览交互。博客以 Next.js 服务端渲染运行在腾讯云服务器上，文章、生活记录和上传的图片存 MySQL，写作入口为 `/write/`。

## 版本与分支

- `codex/fullstack`：动态版的开发与部署分支，服务器直接部署此分支。
- `codex/static`：静态版，保持不变，可继续作为静态发布方案参考。
- `main`：旧的 GitHub Pages 静态发布分支（已停用），保留在历史中可回退。

## 本地开发

```sh
npm ci
cp .env.local.example .env.local   # 指向本地 MySQL，并填写密码
npm run dev
```

开发地址为 `http://localhost:3000`。本地数据库需要先建库建表（`db/schema.sql`），例如：

```sh
mysql -h127.0.0.1 -uroot -p < db/schema.sql
```

生产构建：

```sh
npm run build
npm start          # http://127.0.0.1:3000
```

`/write/` 的登录密码来自环境变量 `BLOG_ADMIN_PASSWORD`，会话签名密钥来自 `BLOG_SESSION_SECRET`（至少 32 位），数据库连接使用 `MYSQL_*`。生产部署见 [DEPLOYMENT.md](DEPLOYMENT.md)。

## 内容管理

导航右侧的「＋」按钮打开 `/write/`，输入管理密码后可以新建、编辑、存草稿、发布、删除技术文章和生活记录，并直接上传图片：

- 内容保存在 MySQL（`entries` 表），发布后站点即时生效，无需重新构建。
- 上传的图片压缩为 WebP（GIF 保留动画）后存入数据库（`media` 表），通过 `/api/media/<id>` 访问；正文里的 Markdown 图片引用会自动插入。
- 草稿不会出现在网站和搜索中。
- 文章地址为 `/moments/tech/<slug>/`；最新的 7 篇技术文章会挂在首页「近期星历」的北斗七星上。
- 「简历」标签页可上传 / 替换 / 删除 PDF（不超过 20 MB），同样存进数据库，上传后立即生效。
- 页头「改密码」可在线修改管理密码（scrypt 哈希存数据库，立即生效，无需重启）；`.env` 里的 `BLOG_ADMIN_PASSWORD` 只在数据库还没有自定义密码时作为初始密码。

`content/articles`、`content/life` 下的 Markdown 仅作导入来源，`_example.md` 是模板（`draft: true`）。需要把 Markdown 批量导入数据库时运行 `npm run import-content`（服务器上用 `docker compose exec app node scripts/import-content.mjs`），按类型和 slug 覆盖更新。

## 简历

简历页 `/resume/` 读取数据库中的 PDF：有 PDF 时提供在线预览、「下载 PDF」和新窗口查看；没有 PDF 时显示「简历整理中」。在 `/write/` 的「简历」标签页上传或替换即可，立即生效。PDF 通过 `/api/resume/` 提供，pdf.js 查看器由 `scripts/prepare-resume.mjs` 在构建时发布到 `/vendor/pdfjs/`（只在访问者滚动到简历附近时加载）。

## 搜索

导航搜索在输入时才加载 `/api/search`，接口从数据库读取已发布文章的标题、标签、摘要和正文，不依赖预生成的静态索引文件。

## 构建说明

- 文章、生活记录、搜索和 sitemap 均为请求时渲染（`force-dynamic`），其余页面（首页、关于、友链、工具箱、简历）在构建时预渲染。
- 主题样式由 `scripts/build-theme-css.mjs` 从 `src/styles/theme-source.css` 生成：去掉页面用不到的规则，并按页面拆分（`theme.*.generated.css`，不提交）。`npm run dev` 和 `npm run build` 会自动生成。
- 首页和抓取页面的大段 HTML 通过 `RawHtml` 组件直接内联输出；站内链接都是整页跳转，请不要为这些页面改用 `next/link`。
- 站点名称、描述和分享图集中在 `src/lib/site.ts`，修改一处即可全站生效。

## 背景视频兼容

首页、技术和生活页先显示背景封面图，再启用视频。百度 App / 百度浏览器，以及开启系统「减少动态效果」的设备使用静态封面，避免内置播放器覆盖网页；主题切换、菜单、搜索和星空交互仍可使用。其他浏览器保留静音内联背景视频。

首页轨道视频使用折中高清版 `public/media/starlight-orbit-lite.mp4`（1280 × 932、30 fps、约 4.2 MB、约 1.3 Mbps；轻量降噪后转码），以 0.82 透明度叠在闪烁星空画布上（首页与其他页面共用 `.home-doc-bg`）。服务器上行带宽实测约 2.5–3 Mbps：原始 35.6 MB/10.4 Mbps 的素材会边下边播、明显卡顿，折中版约为带宽之一半，清晰度明显高于 950 kbps 版本且不掉帧。原版素材保留在 Git 历史中；若以后愿意用腾讯云 COS 托管或升级带宽，改 `homeBackgroundVideo.src` 一处即可切回原版。首屏封面就是视频第一帧，视频就绪前后画面完全一致；视频在页面加载时立即起播（海报会一直显示到第一帧解码完成，出帧后自动移除底层海报 img，避免两张半透明图长期叠加），中途缓冲不足时积累约 1.5 秒后恢复。早期版本曾在 `window.load` 后等缓冲再起播，但部分浏览器会推迟媒体预加载，结果可能一直停在海报图上，已改回立即起播。主题样式直接打包，避免嵌套 CSS 请求。字体与宠物精灵图也在页面完成后加载，即使这些装饰资源无响应，也不会拖住浏览器标签页的加载状态。星域的 WebGL 模块在进入视口后加载，背景音乐和宠物音效在启用或点击时加载，避免抢占首屏带宽。音乐使用约 200 KB、带前置索引的 AAC 短循环文件，支持跨页续播；超过 6 秒仍未播放会停止请求并显示重试，不再无限停留在加载状态。自动播放被浏览器拦截时，等下一次点击或按键再重试。

赛博主题的代码雨由 HTML 内联启动，不等待 React 主脚本；客户端功能加载后接管同一画布继续动画，慢网或脚本延迟时不会先显示一大片空黑背景。

运行 `node scripts/verify-background-video.mjs` 检查背景兼容逻辑。该检查在 Chrome 中模拟百度的浏览器标识；百度实际设备的播放器表现仍需在手机上验证。

## 部署

服务器（`129.211.11.127`）从 `codex/fullstack` 部署：`git pull` 后 `docker compose up -d --build`，共享 Caddy 负责 HTTPS 和反向代理。完整步骤、备份与排障见 [DEPLOYMENT.md](DEPLOYMENT.md)。
