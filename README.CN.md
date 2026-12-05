# 便捷边栏

Chrome / Edge 浏览器侧边栏插件，提供快捷访问、网页嵌入浏览等能力。

## 功能特性

### 快捷访问管理
- 支持添加常用网站到侧边栏工具栏（最多 7 个快捷槽位）和网格视图
- 支持自定义站点图标，可自动抓取站点 favicon 或本地上传
- 支持拖拽排序
- 溢出快捷方式自动收纳至下拉菜单

### 侧边栏嵌入浏览
- 在侧边栏内以 iframe 形式打开网页，无需离开当前页面
- **突破 iframe 检测**：自动移除 `X-Frame-Options`、`Content-Security-Policy` 及 Cookie 同站限制（`SameSite`/`Secure`/`Partitioned`），绕过网站对 iframe 嵌入的拦截
- 支持模拟移动端 User-Agent 访问（Android Chrome）

### 搜索引擎
- 内置 Google、Bing、百度搜索
- 支持自定义搜索 URL 模板

### 加载模式
- **侧边栏加载**：在侧边栏内嵌框架中打开
- **浏览器加载**：在新标签页中打开

### 悬浮显示
- 在 Edge 侧边栏顶部点击 **悬浮显示** 后，普通网页右侧会常驻一列快捷图标
- 网页为右侧图标列预留 48 像素，贴在右侧的网页固定按钮也会尝试移开
- 点击图标，在图标列左侧打开覆盖网页的窗口；点击标题栏 ↻ 可刷新，× 只关闭窗口，图标列保持显示
- 图标列底部可添加快捷访问、切回原生侧边栏或隐藏图标列；隐藏后点击扩展工具栏图标可重新显示
- 拖动悬浮窗口左侧边缘可调整宽度，宽度不会超过当前网页可用区域
- Edge 设置页、扩展管理页等浏览器内置页面不支持网页悬浮窗口

### 启动页设置
- 快捷访问主页
- 自定义启动网址

### 工具栏图标
- 亮色图标 / 暗色图标 / 自定义图标（支持上传本地图片）

### 跨设备同步
- 同一 Edge 账号开启同步，并在每台电脑加载本仓库的相同版本后，设置、快捷访问网址与排序、悬浮模式和宽度会通过浏览器同步存储更新
- 本地上传的图标和站点图标文件不占用同步额度；另一台电脑会重新获取站点图标，可单独上传自定义图标
- 同步状态显示在设置页的「导入与导出」标签中；快捷访问太多超过浏览器同步额度时，本地数据仍保留，可使用 JSON 备份

## 安装

**旧版迁移到固定 ID 版本：** 先在旧扩展的设置页导出 JSON 备份，再安装新版并导入。新增的清单公钥会使本地加载的扩展 ID 改变一次，旧 ID 下的本地数据不会自动迁移。先在一台电脑完成导入并等待同步，再在其他电脑安装相同版本。商店版是另一扩展 ID，无法共享此同步空间。

### Chrome
1. 打开 Chrome 浏览器，进入 `chrome://extensions/`
2. 开启 **开发者模式**
3. 点击 **加载已解压的扩展程序**，选择仓库内的 `extension/` 目录（里面有 `manifest.json`）

### Edge 商店一键安装

已上传 Edge 商店，可直接一键安装：<a href="https://microsoftedge.microsoft.com/addons/detail/%E4%BE%BF%E6%8D%B7%E8%BE%B9%E6%A0%8F/ljdhdniijekhmmanmpbipnbogolilcdo" target="_blank">便捷边栏 - Edge 商店</a>

## 使用

1. 点击工具栏插件图标打开侧边栏
2. 点击工具栏上的 **+** 按钮或快捷访问网格中的 **添加** 按钮，从当前页面快速添加站点
3. 点击快捷方式在侧边栏中打开，或右键在新标签页中打开
4. 在设置页中自定义启动页、搜索引擎、图标主题等

## 项目结构

```
便捷边栏/
├── extension/             # 加载已解压扩展时选择此目录
│   ├── manifest.json      # 插件清单（Manifest V3）
│   ├── sidepanel.html      # 侧边栏入口页面
│   ├── options.html        # 设置页面
│   ├── viewer.html         # 独立页面查看器
│   ├── css/               # 页面样式
│   │   ├── sidepanel.css
│   │   └── options.css
│   ├── js/                # 后台脚本、内容脚本和页面逻辑
│   │   ├── background.js
│   │   ├── floating-content.js
│   │   ├── embed-rules.js
│   │   └── ...
│   └── icons/             # 图标资源
└── scripts/
    └── generate-icons.mjs # 在 extension/icons/ 内生成图标
```

## 技术栈

- **Manifest V3** — 最新扩展标准
- **Service Worker** — 后台常驻脚本
- **declarativeNetRequest** — 声明式网络请求修改（User-Agent、安全头移除）
- **chrome.sidePanel** — 侧边栏 API
- **chrome.storage** — 本地缓存与跨设备同步配置
- **Content Script (MAIN world)** — 在 iframe 中注入 UA 模拟与 Cookie 处理

## 作者

- [刘已然](https://cheng.me/)

## 许可

GPL
