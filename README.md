# 📚 Kindle 笔记导出工具

纯浏览器端 Kindle `My Clippings.txt` 解析导出工具，无需安装、无需上传，保护隐私。

🔗 **在线使用：[sakuraloveforever.github.io/kindle_notes_exporter](https://sakuraloveforever.github.io/kindle_notes_exporter/)**

## 界面预览

![Kindle 笔记导出工具界面](docs/images/kindle-preview.png)

## 功能

- 🖱️ **拖拽上传** — 点击或拖拽 `My Clippings.txt` 到页面
- 📖 **按书分组** — 自动识别书名和作者，独立导出
- 📦 **批量导出** — 一键合并所有笔记
- 🔒 **本地处理** — 数据不离开浏览器，可断网使用
- 📱 **响应式** — 桌面和移动端都适配

## 使用

1. USB 连接 Kindle，找到 `documents/My Clippings.txt`
2. 打开 [在线页面](https://sakuraloveforever.github.io/kindle_notes_exporter/) 或本地双击 `index.html`
3. 拖入文件，点击导出

## 格式说明

工具解析标准 Kindle 笔记格式，自动提取书名、作者和标注内容：

```
书名 (作者)
- 您在位置 #123-125 的标注 | 添加于 2024年1月15日星期一 下午8:30:00

标注内容
==========
```

导出时每本书独立为 `《书名》_笔记.txt`，集合导出为 `Kindle笔记合集.txt`。

## 技术

纯原生 HTML + CSS + JS，零依赖，约 430 行代码，浏览器直接打开即用。

## FAQ

**数据安全吗？** — 无后端、无网络请求，所有数据在浏览器内存中处理，可断网验证。

**支持多语言吗？** — 支持，基于 Kindle 统一格式，导出 UTF-8 编码。

## License

MIT © 2025
