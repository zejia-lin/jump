# Fed Rogue Android APK 构建指南

本目录是一个基于原生 Android WebView + `androidx.webkit` (`WebViewAssetLoader`) 的离线 APK 封装工程，将游戏网页静态构建产物 (`dist/`) 打包进 `app/src/main/assets/www/`，通过 `https://appassets.androidplatform.net/assets/www/index.html` 加载，完整离线支持原生 ES Modules、Canvas 2D、Web Audio 与 `localStorage`，并内置横屏沉浸式全屏与返回键暂停映射。

---

## 方式一：GitHub Actions 云端自动构建（无需本地安装 Android SDK）

1. 将代码推送到 GitHub 仓库的 `main` 分支（或在仓库页面进入 **Actions** -> **Build Android APK** -> 点击 **Run workflow** 手动触发）。
2. 等待工作流自动执行：
   - 打包前端静态资源并同步到 `android/app/src/main/assets/www/`
   - 配置 Java 17 与 Gradle 8.10.2
   - 编译 `app-debug.apk`
3. 构建完成后，在本次运行页面的 **Artifacts** 区域下载 `fed-rogue-android-apk`，解压得到 `app-debug.apk` 并传到安卓手机直接安装即可。

---

## 方式二：本地构建 APK（适合已安装 Android Studio / Android SDK 的电脑）

前置要求：
- Node.js 22+
- JDK 17
- Gradle 8.10.2（或使用 Android Studio 打开 `android/` 目录）
- Android SDK（`compileSdk 35`，环境变量 `ANDROID_HOME` 已配置）

在项目根目录执行：

```bash
# 1. 构建前端并同步静态资源到 android/app/src/main/assets/www/
npm run android:sync

# 2. 编译 Debug APK
cd android && gradle assembleDebug
```

编译产物位于：

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

也可以直接用 USB 连接已开启“开发者选项 -> USB 调试”的手机，执行 `adb install -r android/app/build/outputs/apk/debug/app-debug.apk` 一键安装。

---

## 局域网免安装直玩（开发调试推荐）

如果只想在同 Wi-Fi 下的安卓手机立即体验最新版，无需打包 APK：

```bash
npm run serve
```

终端会打印 `Local` 与 `Network`（局域网 IP）地址，在手机浏览器打开 `Network` 链接，还可通过浏览器菜单“添加到主屏幕”以全屏 PWA 形态游玩。
