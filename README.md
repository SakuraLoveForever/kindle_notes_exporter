# 拾页 · Kindle 笔记工作台

一个零运行时依赖、纯本地的 Kindle 摘录整理工具。将 `My Clippings.txt` 变成可搜索、收藏、标记和重读的阅读空间。

![拾页示例笔记库](docs/images/workspace-demo.png)

## 功能

- **本地导入**：点击或拖入多个 TXT 文件；增量合并，精确去重，显示新增、重复、跳过及失败明细。
- **完整阅读**：按书名与作者分组，保留标注/笔记类型、页码、位置、原始日期和正文换行；阅读弹窗支持上一篇/下一篇。
- **搜索整理**：全文搜索书名、作者、正文与标签；书籍、类型、标签、收藏组合筛选；导入顺序、最近导入、书名与位置排序。
- **个人标记**：收藏、标签编辑、复制摘录。重复导入保留已添加的收藏与标签。
- **灵活导出**：TXT、Markdown、JSON；选择整个笔记库、当前筛选、某本书或已勾选摘录。筛选不会悄悄丢弃已勾选项目，界面会标明隐藏选择。
- **完整备份**：JSON 保留收藏、标签和元数据，并可重新导入。Markdown 可直接放入 Obsidian。
- **持续使用**：自动保存到当前浏览器，刷新恢复；固定深色界面、键盘快捷键、明确标识的演示库。
- **细腻交互**：错峰入场、弹窗过渡、悬停/按压反馈、拖拽高亮、导入忙碌状态；尊重系统“减少动态效果”设置。
- **长列表**：每页最多 24 条摘录，避免一次创建成千上万张卡片；桌面与移动端均可使用。

## 使用

1. USB 连接 Kindle，找到 `documents/My Clippings.txt`。
2. 保持 `index.html`、`styles.css`、`core.js`、`app.js` 在同一个目录，双击 `index.html`。
3. 拖入文件或点击“添加文件”。无须启动服务器、构建项目、安装依赖或联网。
4. 搜索、收藏、添加标签，点击“导出笔记”选择范围与格式。

[现有线上站点](https://sakuraloveforever.github.io/kindle_notes_exporter/)（本次工作台改动需发布后才会在线生效）。也可把上述四个文件直接部署到静态托管服务。

### 快捷键

| 按键 | 操作 |
|---|---|
| `/` 或 `Ctrl / ⌘ + K` | 聚焦搜索（笔记库非空时） |
| `Esc` | 关闭最上层弹窗 |
| `Tab` / `Enter` | 移动焦点 / 执行操作 |

输入文字、编辑标签或中文输入法合成期间，搜索快捷键不会抢走焦点。

### 数据与隐私

- 界面与原生表单始终使用深色，不跟随系统亮色或旧主题偏好；不提供主题切换。禁用 JavaScript 时首屏也保持深色。
- 无后端、无上传、无追踪、无 CDN、无在线字体，运行时不会请求外部网络。
- 笔记保存在**当前浏览器、当前站点/本地文件路径的 localStorage**，不是跨设备同步，也不等于永久备份。更换浏览器、移动本地文件或清理浏览器数据后，原笔记库可能不再可见。
- 建议定期导出 **JSON 完整备份**。本地存储被禁用或容量不足时，页面保留当前内容，并持续提示尚未保存；刷新前请导出备份。
- 清空需要确认；如果浏览器拒绝删除存储，当前笔记仍保留，并显示“清空未完成”。原始 Kindle 文件始终不受影响。
- 复制功能需要浏览器授予剪贴板权限；若被拒绝，可在完整阅读中选择文字复制。
- 示例库是原创演示内容，不会自动保存；导入真实文件会替换示例，而非把演示摘录混入你的笔记。

## 格式与边界

已测试常见中文/英文 Kindle 元数据、UTF-8 BOM、CRLF、全角括号与分隔符；没有宣称覆盖所有 Kindle 语言与固件。空书签、空正文和非标准条目会跳过并计数。

```text
书名 (作者)
- 您在位置 #123-125 的标注 | 添加于 2024年1月15日星期一 下午8:30:00

标注内容
==========
```

相同书名、不同作者分别归类。精确去重基于书名、作者、类型、位置、页码与正文；不同内容或位置会保留，不做可能误删内容的相似度合并。再次导入相同摘录时保留库中已有的用户标记。

## 开发与验证

生产端为原生 HTML/CSS/JavaScript，无打包流程。`core.js` 可直接在 Node 中测试；浏览器测试使用 Python Playwright 与已安装的 Chromium，不自动安装软件。

```powershell
node --test tests/core.test.cjs
node --check core.js
node --check app.js
python tests/browser_test.py
```

需要指定本机 Chromium 时：

```powershell
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE = 'C:\Users\10524\AppData\Local\ms-playwright\chromium-1223\chrome-win64\chrome.exe'
python tests/browser_test.py
```

浏览器测试从真实 `file://` 页面操作导入、筛选、阅读、下载、存储及窄屏布局，并生成 `docs/images/workspace-*.png` 与 `docs/performance.json`。测试会在独立临时浏览器配置内运行，不触碰个人浏览器数据。测试夹具里的脚本文字用于验证安全文本渲染，不会执行。

设计依据与边界见 [设计系统](design-system/kindle-notes/MASTER.md)，实测结果见 [验证记录](docs/verification.md)。Chromium 是本机实际验收环境；Firefox、Safari 尚未实机验收。

## 开源复用

设计流程参考 UI UX Pro Max；数据解析选择性适配 Marginalia 的无依赖 Kindle 解析器；阅读、去重和键盘交互参考 Kindle Clippings Viewer。图标使用少量内联 Lucide/Feather 路径，不加载完整图标包。来源及许可证全文见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## License

MIT © 2025。第三方部分遵循各自许可。
