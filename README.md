# 📚 Kindle 笔记导出工具 · Kindle Notes Exporter

一个**纯浏览器端**的 Kindle `My Clippings.txt` 笔记解析与导出工具。

> 无需安装、无需注册、无需上传 — 打开网页，拖入文件，即刻导出。

---

## ✨ 为什么你需要它？

Kindle 的标注和笔记默认保存在设备里的 `My Clippings.txt` 中，格式原始、难以阅读。Kindle 官方没有提供便捷的按书籍分类导出功能。这个工具帮你：

- 🚀 **3 秒完成** — 拖拽文件 → 自动解析 → 一键导出
- 📖 **按书分组** — 自动识别书名和作者，每本书独立导出
- 🔒 **绝对隐私** — 所有处理在浏览器本地完成，你的笔记绝不离开你的电脑
- 💸 **完全免费** — 开源工具，没有任何收费计划

---

## 🎯 核心功能

| 功能 | 说明 |
|------|------|
| 🖱️ **拖拽上传** | 支持点击选择或直接拖拽 `My Clippings.txt` 到页面 |
| 📊 **智能解析** | 自动识别书名、作者，按书籍维度分组所有标注 |
| 👁️ **即时预览** | 解析后每本书展示前 3 条笔记预览，一目了然 |
| 📥 **单书导出** | 每本书独立导出为 `《书名》_笔记.txt`，含序号排列 |
| 📦 **批量导出** | 一键合并全部书籍笔记为 `Kindle笔记合集.txt` |
| 🗑️ **快速重置** | 一键清空当前数据，立即开始解析新文件 |
| 📱 **响应式设计** | 桌面 / 平板 / 手机均可正常使用 |
| 🔒 **本地处理** | 零服务端交互，没有网络请求，纯 FileReader API |

---

## 🚀 快速开始

### 方法一：直接打开（推荐）

1. 双击 `index.html`，浏览器打开即可使用
2. 将 Kindle 通过 USB 连接电脑，找到 `documents/My Clippings.txt`
3. 拖入页面，点击导出

### 方法二：部署到服务器

```bash
# 任意静态文件服务器即可
npx serve .           # Node.js
python -m http.server # Python
```

> 不需要 Node.js，不需要 npm install，`index.html` 即服务。

---

## 📂 获取 Kindle 笔记文件

1. **USB 连接 Kindle** — 用数据线将 Kindle 连接到电脑
2. 打开 Kindle 盘符，进入 `documents` 文件夹
3. 找到 `My Clippings.txt`，这就是你的所有标注文件
4. **Kindle APP 用户**：目前仅支持 Kindle 设备导出的 `My Clippings.txt`；APP 端笔记可尝试从设备同步后导出

---

## 📖 Kindle 笔记格式说明

本工具解析标准的 Kindle `My Clippings.txt` 格式：

```
书名 (作者)
- 您在位置 #123-125 的标注 | 添加于 2024年1月15日星期一 下午8:30:00

这是你在书中标注的原文内容
==========
```

解析逻辑：
- 从第一行提取**书名**和**作者**（支持英文书籍格式 `Book Title (Author)`）
- 自动跳过位置信息、日期时间等元数据行
- 仅保留你实际标注的内容
- 按原文出现顺序排列，保持阅读上下文

---

## 📁 导出文件格式

### 单书导出 — `《书名》_笔记.txt`

```
书名

1. 第一条标注内容

2. 第二条标注内容

3. 第三条标注内容
```

### 合集导出 — `Kindle笔记合集.txt`

```
书名1

1. 标注内容
2. 标注内容

==================

书名2

1. 标注内容
2. 标注内容
```

---

## 🛠 技术实现

| 层面 | 方案 |
|------|------|
| **结构** | HTML5 语义标签 |
| **样式** | CSS3 Grid + Flexbox + 渐变 |
| **逻辑** | Vanilla JavaScript (ES6+) |
| **文件读取** | FileReader API |
| **文件下载** | Blob + URL.createObjectURL |
| **编码处理** | UTF-8 自动识别 |

**零依赖** — 不需要任何 npm 包、CDN 资源或框架。一个 HTML 文件约 **430 行**，打开即用。

### 核心流程

```
用户拖拽文件 → FileReader 读取 → 正则拆分条目 → 按书名分组 → 渲染预览 → 按需导出
```

---

## 🌐 浏览器兼容性

| Chrome | Edge | Firefox | Safari |
|:------:|:----:|:-------:|:------:|
| ✅ 67+ | ✅ 79+ | ✅ 55+ | ✅ 10+ |

> 兼容所有支持 ES6 和 FileReader API 的现代浏览器。

---

## ❓ 常见问题

<details>
<summary><strong>我的数据安全吗？会上传到服务器吗？</strong></summary>

绝对不会。本工具是一个纯静态 HTML 页面，没有任何后端服务，不包含任何网络请求代码。所有文件读取和数据解析完全在浏览器本地内存中完成。你可以断网使用，也可以打开浏览器开发者工具的 Network 面板验证。
</details>

<details>
<summary><strong>支持中文 / 英文 / 其他语言的 Kindle 吗？</strong></summary>

支持。解析逻辑基于 Kindle 统一的 `My Clippings.txt` 格式，与界面语言无关。导出文件统一使用 UTF-8 编码。
</details>

<details>
<summary><strong>笔记数量很多时会卡吗？</strong></summary>

不会。解析和分组都是纯内存操作，即使上千条笔记也能秒级完成。预览区设置了 200px 最大高度滚动条，不会撑爆页面。
</details>

<details>
<summary><strong>导出的文件名乱码怎么办？</strong></summary>

工具内部对书名做了文件名安全处理（移除 `<>:"/\\|?*` 等非法字符），导出文件名统一 UTF-8 编码，各系统默认支持。
</details>

<details>
<summary><strong>可以导出为 PDF / Markdown / JSON 吗？</strong></summary>

当前版本仅支持导出纯文本 `.txt` 格式。如果你需要其他格式，欢迎提交 Issue 或 PR。
</details>

---

## 🧩 项目结构

```
kindle_notes_exporter/
├── index.html   # 完整应用（HTML + CSS + JS 内联，约 430 行）
└── README.md    # 本文件
```

---

## 📝 License

MIT © 2025

---

## 🤝 贡献

欢迎提交 Issue 和 Pull Request。目前以下方向需要帮助：

- [ ] 导出格式扩展（Markdown / CSV / JSON）
- [ ] 深色模式支持
- [ ] 笔记搜索与筛选
- [ ] PWA 离线缓存支持
- [ ] 更多 Kindle 格式兼容（如 APP 同步的笔记格式）
