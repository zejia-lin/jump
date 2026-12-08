# THEY NEED TO BE FED // ROGUE

一款受 *They Need to Be Fed* 启发的 360° 星球重力动作肉鸽平台游戏，基于 **TypeScript + HTML5 Canvas 2D + Web Audio API** 编写，**零运行时第三方依赖**，同时支持桌面键鼠、移动端多点触控（PWA）与原生 Android WebView APK 离线打包。

---

## 目录结构

```text
.
├── index.html                  # 页面入口（含移动端视口与 PWA 元信息）
├── public/                     # 静态公共资源（构建时原样拷贝至 dist/）
│   ├── manifest.webmanifest    # PWA 清单（横屏全屏配置）
│   └── icon.svg                # 应用图标
├── src/
│   ├── main.ts                 # 应用启动与引擎绑定
│   ├── style.css               # 全局样式、HUD 与移动端安全区适配
│   └── game/
│       ├── types.ts            # 核心类型定义
│       ├── math.ts             # 向量、Circle/RoundedBox SDF 与精确射线检测
│       ├── audio.ts            # Web Audio 程序化音效引擎
│       ├── physics.ts          # 360° 重力、动态星球（公转/自转/弹力/碎裂等）与传送门
│       ├── levelGen.ts         # 星球布局、敌人波次与关卡生成
│       ├── mapGen.ts           # 4 星区分支星图生成
│       ├── combat.ts           # 战斗主循环（血/盾/蓝、敌人 AI、Boss 与连锁爆炸）
│       ├── combat/             # 武器弹道/近战（weapons.ts）与角色技能（skills.ts）
│       ├── data/               # 英雄、24 把武器/模组、星区难度、遗物与配色数据
│       ├── renderer.ts         # 渲染入口
│       ├── render/             # 世界（world.ts）、实体（entities.ts）、特效（fx.ts）
│       ├── ui.ts               # UI 协调器
│       ├── ui/                 # 局内 HUD/雷达（hud.ts）与商店/结算/选人界面（screens.ts）
│       ├── touchControls.ts    # 移动端多点触控虚拟按键（左手滑动转向 + 右手动作区）
│       ├── devPanel.ts         # 开发者作弊面板（F2 / `）
│       └── engine.ts           # 游戏主循环与输入聚合
├── scripts/
│   ├── build.mjs               # 零依赖静态构建脚本（Node 原生 TS 剥离 + 同步 Android）
│   └── serve.mjs               # 零依赖本地/局域网静态预览服务器
├── android/                    # 原生 Android WebView APK 工程（Gradle + Kotlin）
│   └── README.md               # Android 专项构建说明
└── .github/workflows/
    └── build-android-apk.yml   # GitHub Actions 云端自动构建 APK 工作流
```

---

## 本地开发（Development）

### 环境要求

- **零依赖模式（推荐）**：仅需 **Node.js 22.18+**（或 Node 24+ / 26+，利用内置 `module.stripTypeScriptTypes` 直接编译 TypeScript，无需 `npm install`）。
- **Vite 模式（可选）**：Node.js 20+ 且可正常访问 npm 仓库。

### 方式一：零依赖内置服务器（开箱即用）

无需安装 `node_modules`，直接启动即可完成编译并在 `0.0.0.0:5173` 提供服务：

```bash
PORT=5173 npm run serve
# 等价于：PORT=5173 node scripts/serve.mjs
```

启动后终端会打印本机与局域网地址：

```text
Built 25 modules (+ 2 public assets) -> .../dist
Local:   http://localhost:5173/
Network: http://<本机局域网IP>:5173/
```

- 支持通过环境变量自定义监听地址和端口：`HOST=127.0.0.1 PORT=8080 node scripts/serve.mjs`。
- 修改 `src/` 代码后，重新运行 `npm run build:static`（或重启 `npm run serve`）刷新浏览器即可生效（响应已禁用缓存 `Cache-Control: no-store`）。

### 方式二：Vite 热更新开发模式

如果本地网络可以正常安装依赖并希望启用 HMR 热重载与 `tsc` 类型检查：

```bash
npm install
npm run dev
```

默认监听 `http://localhost:5173/`。

### 开发调试与真机联调

- **开发者作弊面板**：局内按 `F2`、`` ` `` 或点击左下角 **`[DEV 作弊]`** 展开：
  - 随时修改 HP / 护盾 / 蓝量及上限、金币，开关**无敌**与**无限蓝**；
  - 任意发放 / 掉落 24 把武器（可选 5 档稀有度与 2 个星核模组）；
  - 一键跳转任意星区（Sector 1–4）与节点类型（战斗 / 精英 / 商店 / 祭坛 / Boss）；
  - 清空当前敌人、击破 Boss 护盾；
  - 勾选 **「模拟手机触控」** 可在桌面浏览器中直接调试移动端虚拟按键。
- **手机同 Wi-Fi 联调**：运行 `PORT=5173 npm run serve`，在同局域网下的手机浏览器中访问 `Network` 地址即可直接游玩；点击浏览器菜单「添加到主屏幕」可测试全屏横屏 PWA 体验。
- **代码约定**：
  - 保持零运行时第三方依赖，确保 `scripts/build.mjs` 可完全离线编译；
  - 仅使用可擦除的 TypeScript 语法（避免 `enum`、参数属性等需运行时转译的特性，保证 `stripTypeScriptTypes({ mode: 'strip' })` 兼容）；
  - 相对模块导入会自动补全 `.js` 扩展名，并在构建时做全量路径存在性校验。

### 基础操作说明

| 平台 | 移动 | 跳跃 | 攻击 | 切换武器 | 技能 | 拾取 / 交互 | 暂停 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **桌面端** | `A` / `D` 或 `←` / `→` | `Space` / `W` / `↑` | 鼠标左键 / `J` | `Q` / 滚轮 | 鼠标右键 / `K` / `Shift` | `E` | `Esc` / `P` |
| **手机触屏** | 左手 `↺` / `↻`（支持滑动连贯换向） | 右手 `▲ 跳` | 右手 `⚔ 攻击` | 右手 `⇄ 切武` | 右手 `✦ 技能` | 靠近武器自动弹出 `E 拾取` | 右上角 `⏸` |

---

## 构建（Build）

### 命令速查

| 命令 | 说明 |
| --- | --- |
| `npm run serve` | 构建 `dist/` 并启动本地/局域网静态服务器（默认 `0.0.0.0:5173`） |
| `npm run build:static` | 零依赖构建纯静态产物至 `dist/`，并自动同步到 `android/app/src/main/assets/www/` |
| `npm run android:sync` | 显式构建 `dist/` 并同步到 Android WebView 资产目录 |
| `npm run dev` | 使用 Vite 启动热更新开发服务器（需先 `npm install`） |
| `npm run build` | 执行 `tsc && vite build` 生成压缩版生产构建（需先 `npm install`） |
| `npm run preview` | 预览 Vite 生产构建产物 |

### 1. Web 静态构建

**零依赖静态构建（推荐，无需 `node_modules`）：**

```bash
npm run build:static
```

该脚本会执行以下步骤：
1. 清空并重建 `dist/`；
2. 将 `src/**/*.ts` 剥离类型并重写为浏览器原生 ES Modules（`dist/**/*.js`）；
3. 拷贝 `src/style.css` 与 `public/*`（含 `manifest.webmanifest`、`icon.svg`）至 `dist/`；
4. 校验所有相对 `import/export` 路径，避免线上 404；
5. 生成相对路径的 `dist/index.html`；
6. 若存在 `android/app/src/main`，自动同步一份到 `android/app/src/main/assets/www/`。

**Vite 压缩构建（可选，产物体积更小）：**

```bash
npm install
npm run build
```

> 注意：若使用 Vite 构建并需要打包 Android APK，可将 `dist/` 复制到 `android/app/src/main/assets/www/`，或直接使用 `npm run android:sync`。

### 2. Android APK 构建

本项目在 `android/` 下提供基于原生 Android WebView + AndroidX `WebViewAssetLoader` 的离线 APK 封装工程（强制横屏、沉浸式全屏、返回键映射 `Escape`、内置自适应图标，完整细节见 [android/README.md](./android/README.md)）。

#### 方式 A：GitHub Actions 云端自动构建（无需本地安装 Android SDK）

工作流位于 [.github/workflows/build-android-apk.yml](./.github/workflows/build-android-apk.yml)：

1. 将仓库推送到 GitHub 的 `main` 分支，或在 GitHub 页面打开 **Actions → Build Android APK → Run workflow** 手动触发；
2. 工作流会自动完成 Node 静态构建、同步 WebView 资源、使用 JDK 17 + Gradle 8.10.2 编译 Debug APK；
3. 在构建详情页 **Artifacts** 中下载 `fed-rogue-android-apk`，解压获得 `app-debug.apk` 安装到安卓手机。

#### 方式 B：本地构建 APK

前置环境：Node.js 22.18+、JDK 17、Gradle 8.10.2、Android SDK（`compileSdk 35`，已配置 `ANDROID_HOME`）。

```bash
# 1. 构建前端并同步到 Android 资产目录
npm run android:sync

# 2. 编译 Debug APK
cd android && gradle assembleDebug
```

输出路径：`android/app/build/outputs/apk/debug/app-debug.apk`。

可通过 ADB 直接安装到 USB 调试设备：

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

> 如需发布正式签名包（`gradle assembleRelease`），请先在 `android/app/build.gradle.kts` 中配置 `signingConfigs` 密钥库信息。

---

## 部署（Deployment）

`dist/` 是完全自包含的**纯前端静态目录**（所有引用均为 `./` 相对路径，无后端 API 依赖），支持以下任意方式部署：

### 1. 静态托管平台（GitHub Pages / Cloudflare Pages / Vercel / Netlify）

直接连接 Git 仓库并配置：
- **Node 版本**：`22`（或以上）
- **Build Command**：`node scripts/build.mjs`（若希望开启 Vite 打包压缩，也可改为 `npm run build`）
- **Output / Publish Directory**：`dist`

部署到 HTTPS 域名后，移动端访问将自动支持标准 PWA（「添加到主屏幕」全屏横屏游玩）。

### 2. Nginx / Caddy / 对象存储静态托管

先在本地或 CI 执行 `npm run build:static`，将生成的 `dist/` 目录上传至服务器（如 `/var/www/fed-rogue`）。

Nginx 最小配置示例：

```nginx
server {
    listen 80;
    server_name your-domain.example;
    root /var/www/fed-rogue;
    index index.html;

    include /etc/nginx/mime.types;
    types {
        application/manifest+json webmanifest;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }

    # 静态资源缓存（若频繁覆盖部署可调短或使用 etag）
    location ~* \.(?:js|css|svg|png|webmanifest)$ {
        add_header Cache-Control "public, max-age=3600";
    }
}
```

### 3. 轻量 Node 进程直接托管

适合内网体验服或单机 VPS，无需额外 Web 服务器：

```bash
HOST=0.0.0.0 PORT=5173 node scripts/serve.mjs
```

生产长驻可配合 `pm2` 或 `systemd` 守护：

```bash
pm2 start scripts/serve.mjs --name fed-rogue --env production
```

### 4. Android 分发

- **内测分发**：直接使用 GitHub Actions 产物 `app-debug.apk` 或本机 `gradle assembleDebug` 输出的 APK；
- **正式发布**：在 `android/app/build.gradle.kts` 中配置签名后执行 `gradle assembleRelease`（或 `bundleRelease` 生成 `.aab` 上传应用商店）。

---

## 常见问题

- **为什么不能直接双击 `dist/index.html` 打开？**
  浏览器出于 CORS 安全策略，禁止在 `file://` 协议下加载 ES Modules（`<script type="module">`）。请始终通过 `npm run serve`、Vite 或任意 HTTP 静态服务器访问。
- **启动 `npm run serve` 提示 `EADDRINUSE` 端口被占用？**
  部分终端环境预置了 `PORT` 环境变量，启动时显式指定空闲端口即可，例如 `PORT=5173 npm run serve`。
- **公司内网 / 代理环境下 `npm install` 证书报错怎么办？**
  无需执行 `npm install`，本项目默认提供零依赖的 `npm run serve`、`npm run build:static` 与 `npm run android:sync`，仅依赖 Node.js 即可完成完整开发、静态构建与 Android 资源同步。
