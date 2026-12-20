# A4 台历生成器

一个纯前端的 A4 台历（月历）生成器：选款式、传照片、写备注，一键打印 / 导出 PDF。所有农历、节气、节日算法都在前端内置，**无需后端、无需联网即可生成**（字体首次加载需联网，断网自动回退系统字体）。

## ✨ 功能

- **9 种整体款式**：经典斜切 / 商务 / 国潮 / 文创 / 卡通 / 简约 / 复古 / 日系 / 小清新，一键整套换版（配色 + 图片编排 + 字体排印）。
- **横版 / 竖版**：A4 横版 297×210mm 与竖版 210×297mm 自由切换。
- **封面 + 12 个月**：年份数字、生肖文案、祝福语可自定义。
- **照片编排**：4 种版式（斜切对角 / 柔化融合 / 竖幅留白 / 满版水印），支持全左 / 全右 / 自动，拖动取景、滚轮缩放、双击复位、透明度、完整显示、限制在纸内。
- **日历内容**：农历、节日、节气、日期备注、细线网格、A4 虚线裁切框开关。
- **月格尺寸**：格宽 / 格高 / 整体上移 / 底色不透明 / 备注栏高度可调，可压到照片上。
- **穿线孔**：顶部一排孔，孔径 / 孔距 / 距顶 / 左边距可调，纸宽放不下自动少孔。
- **主题配色**：主题色与纸张底色自由挑选。
- **打印 / 导出 PDF**：基于浏览器打印，所见即所得。
- **本地保存**：所有设置与备注存在浏览器 localStorage，刷新不丢。

## 🛠 技术栈

零依赖的原生 HTML / CSS / JavaScript。农历计算使用内联的开源库 `lunar-javascript@1.7.7`。源码被拆成模块，通过构建脚本组装成单文件 `dist/index.html`。

## 📁 项目结构

```
.
├── src/
│   ├── head.html      # <head> 元信息与 print 样式
│   ├── lunar.js       # 内联农历库（lunar-javascript 1.7.7）
│   ├── styles.css     # 全部样式
│   ├── body.html      # 控制台 + 舞台的 DOM 结构
│   ├── app.js         # 应用逻辑（状态、渲染、事件、打印）
│   └── tail.html
├── scripts/
│   ├── build.mjs      # 构建：组装 src → dist/index.html
│   └── serve.mjs      # 本地预览服务器
├── .github/workflows/
│   └── deploy.yml     # GitHub Actions：自动构建并部署到 Pages
└── dist/index.html    # 构建产物（自动生成，勿手改）
```

## 🚀 本地运行

```bash
npm run build     # 构建出 dist/index.html
npm run dev       # 构建 + 启动本地预览 http://localhost:5173
```

直接用浏览器打开 `dist/index.html` 也能用。

## 🖨 导出 PDF 的正确姿势

在打印窗口里：**目标**选「另存为 PDF」→ 纸张 **A4** → 方向跟随页面横/竖版 → 边距选「**无**」→ 勾选「**背景图形**」。否则会被缩小、底色变白。

## ⚙️ 自动部署

`main` 分支每次 push 都会触发 `.github/workflows/deploy.yml`：安装 → 构建 → 部署到 GitHub Pages。首次使用请在仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。

## License

MIT
