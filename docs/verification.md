# 实现验证记录 · 2026-12-03

**最终状态：第 3 轮独立验收 PASS。** 下方按时间保留最初自验、第 1/2 轮 FAIL 与返工记录；当前交付版本以文末第 3 轮记录为准。

本文包含实现者自验与协调者归档的独立验收记录；自验不代替独立验收。工作分支 `codex/kindle-workspace`，原始基线 `3768064`；未提交、推送或发布。

## 实际运行环境

- Windows / Node.js v24.19.0 / Python 3.14.7。
- 已安装的 Python Playwright；显式启动已有 Chromium `148.0.7778.96`，可执行文件位于本机 `chromium-1223/chrome-win64/chrome.exe` 缓存。
- 所有浏览器操作使用独立临时配置与真实 `file://` 页面，不复用个人登录配置。
- 未安装新的运行时依赖、测试包或浏览器。

## 数据与功能检查

| 命令 | 实际结果 |
|---|---|
| `node --test tests/core.test.cjs` | 6 项通过，0 失败 |
| `node --check core.js` | 退出码 0 |
| `node --check app.js` | 退出码 0 |
| `python tests/browser_test.py` | 主流程、边界场景与万条性能检查通过；主流程 0 pageerror / 0 外部网络请求 |
| `git diff --check` | 退出码 0；Git 提示本机换行配置将在下次触碰 README/index 时转为 CRLF，无 whitespace error |

Node 用手工夹具检查中英文类型与日期、BOM/CRLF、全角分隔、正文换行/短横线、同名不同作者、精确去重保留用户标记、组合筛选、三种导出及严格 JSON 备份校验。

浏览器主流程实际操作：空库、示例切换、真实单/多文件导入、重复统计、全文搜索、脚本文字仅作为文本渲染、阅读弹窗、剪贴板真实写入/读取、收藏、标签、两条标签编辑的焦点返回路径、刷新恢复、勾选 TXT/MD/JSON 下载并读取文件内容、JSON 恢复、类型筛选、主题与刷新、清空取消/确认、错误文件、减少动效、手机可见存储容量错误及清空被拒绝时保留笔记。

独立临时浏览器场景进一步检查：隐藏选择范围提示、筛选导出 payload、单书导出完整范围、阅读上一篇/下一篇及原触发点焦点返回、真正的 DataTransfer 拖放导入、未知格式与空备份不覆盖现有库、长书名/无空格长正文/长标签、1440/1024/768/390 px 页面和阅读弹窗无横向溢出、损坏存储与读取被拒绝的可见提示。IME 合成期间不改变搜索内容。

## 测试失败与修正记录

- 数据功能开发前，`node --test tests/core.test.cjs` 因尚未存在 `core.js` 失败；实现后 6 项转绿。
- UI 开发前，`python tests/browser_test.py` 在新版空库主标题断言处失败，原版没有对应工作台；实现后主流程转绿。
- 第一轮新版浏览器测试走到存储异常注入时，Playwright 对赋值表达式返回的函数执行了求值，测试自身抛 `QuotaExceededError`。改用显式箭头函数包装注入后通过，没有降低产品断言。
- 新增真实剪贴板读取检查最初按 LF 字节比较失败；Windows 剪贴板转换为 CRLF。断言只标准化换行，仍精确检查全部正文，再运行通过。
- 协调者检查发现标签保存后重建卡片导致焦点丢失、存储失败 toast 被成功提示覆盖且移动端状态不可见；已修正为显式焦点恢复、持续页面警告、保存结果返回和清空拒绝时保留数据，并增加实际操作断言。

## 视觉与交互检查

已生成并逐一实际查看：

- `docs/images/workspace-empty.png`：空库、禁用导出、离线引导。
- `docs/images/workspace-demo.png`：原创示例库，作为 README 与产品预览。
- `docs/images/workspace-library.png`：真实测试夹具导入、分书/作者、完整列表。
- `docs/images/workspace-dark.png`：完整暗色样式。
- `docs/images/workspace-mobile.png`：390 px，筛选与操作换行而非压缩文字。
- `docs/images/workspace-reader.png`：阅读 dialog、背景遮罩、长正文文本安全渲染。

查看后将过小的辅助字提升为至少 12 px（品牌/装饰性英文除外），主筛选/按钮 13–14 px，摘录 16 px，阅读 18–20 px；窄屏操作变为堆叠/换行，卡片操作按钮 40 px；单条卡片占满书组宽度。CSS 覆盖 hover、按压、禁用、focus-visible；真实 Playwright 控件点击、键盘焦点与减少动效检查已运行。未使用 axe-core 自动审计，也未声称通过完整 WCAG 认证。

## 10,000 条 / 100 本书性能

最新原始数据由同一浏览器脚本写入 `docs/performance.json`，重跑会更新。一次更早的完整运行记录：纯解析+精确合并 131.7–240.3 ms、文件导入到两个绘制帧 481 ms、搜索到两个绘制帧 23.7 ms。最新运行的准确值见该 JSON（受同机任务/绘制调度影响，导入约 1.22 s、搜索约 46.7 ms）。

- 每页只有 24 张卡片，初始页面 1,223 个 DOM 元素；417 页分页可用，唯一正文查询正确返回 1 条。
- 纯核心耗时：5 次解析+精确合并，不包含 DOM。
- 完整导入耗时：从真实文件 change 事件开始，包含 File.text、解析、去重、本地存储、筛选选项与 24 条卡片渲染，再等待两帧。
- 搜索耗时：关键词输入事件、过滤/重渲染及两帧。
- 原版仅每书预览前三条，协调者测量口径为同步解析+DOM 插入；不能据此宣称新版比原版快几倍。

## 未运行 / 已知边界

- 没有 Firefox、Safari、实体手机或真实 Kindle 设备连接验收；中英文之外的本地化元数据未承诺支持。
- 未联网发布当前候选；现有线上页面不代表此改动已部署。
- 文件读取 I/O 系统故障处理有实现，但没有在真实磁盘损坏环境中制造故障；没有完整辅助技术/屏幕阅读器测试。
- 本地存储的容量和 `file://` 存储隔离由浏览器控制；应用明确提示与提供 JSON 备份，不实现跨浏览器同步。
- 当前实现待协调者安排的新 reviewer 独立验收。

## 第 1 轮独立验收 FAIL 与定向返工

第 1 轮独立 reviewer 确认两项真实数据完整性缺陷，故该轮结论为 **FAIL**，不能以原自验通过覆盖该结论：

1. **P1**：原 `={3,}` 分隔正则把正文内独占行 `===`（以及其他非标准长度等号行）识别为记录界限，使其后正文丢失。reader 和下载 JSON 均受影响。
2. **P2**：页码正则只保存 `page 42-43` / `第 72–75 页` 的起始页码，reader 与导出范围元数据被截断。

### 红 → 绿证据

先新增 2 项 Node 回归和 `tests/fixtures/ranges.txt`、浏览器 `check_parser_regressions`，在旧候选上实际运行：

- `node --test tests/core.test.cjs`：旧 6 项通过、新 2 项失败。`===` 场景期望 skipped=0，实际为 1；页码期望 `["42-43","72-75"]`，实际 `["42","72"]`。
- 单独运行真实 Chromium 的 `check_parser_regressions(browser)`：导入夹具、打开完整阅读、切换中文记录并下载 JSON 后，正文/页码联合断言失败。

随后只修改 `core.js` 3 行产品代码：整行标准 10 个等号（允许两侧空格/制表符）作为边界；页码捕获保留完整范围；与位置一致将 Unicode 连字符规范化为 ASCII `-`。没有更改 UI、CSS、app.js、导出接口或添加新功能。

新增 Node 测试覆盖 1/2/3/4/9/11/12 个等号的正文行、带空白的标准分隔行、英语和中文页码范围、ASCII 与 3 种 Unicode 连字符、TXT/MD 元数据和 JSON 往返。浏览器回归逐条读取英文/中文 reader、检查导入 skipped=0，并检查真实下载 JSON 的完整正文及页码范围。

### 返工后全量验证

- `node --test tests/core.test.cjs`：**8/8 通过，0 失败**。
- `python tests/browser_test.py`：主流程、既有边界、新解析 reader/真实下载回归及 10k 性能检查均通过；主流程 **0 pageerror / 0 外部请求**。
- `node --check core.js`、`node --check app.js`：退出码 0。
- `git diff --check`：退出码 0；仅既有 CRLF 配置提示。
- 此轮全量浏览器脚本重新生成既有 6 张截图与 `docs/performance.json`；未更改界面布局。最新 10k 导入到两帧 536.2 ms、搜索到两帧 28.6 ms，24 张卡片 / 1223 DOM；仍不与旧版同步三条预览口径比较。

### 待验候选标识

未产生提交，使用 Git blob hash 标识实际文件：

| 文件 | `git hash-object` |
|---|---|
| `core.js` | `ea45a571102cbaccbdb2d9fedc945290af452a53` |
| `app.js`（本轮未改） | `150784e24228bcea316dd15b102d0a76a9ce0805` |
| `styles.css`（本轮未改） | `36a9c6d769aa250f60e494be692a8024af671c58` |
| `index.html`（本轮未改） | `6c517705069238ca250ca4621042ea91b69b26e7` |
| `tests/core.test.cjs` | `a672136b87f2e872cfc971e0a7ac4e54085a92b3` |
| `tests/browser_test.py` | `aff6b3ffebd11d241d7e10ab1cec0288356bf5b5` |
| `tests/fixtures/ranges.txt` | `7d025e1f5350540f71dc562d512db9fca24335af` |

当前候选等待协调者启动全新 reviewer 的第 2 轮复验。保留前述首轮自验失败及独立 FAIL 记录；未提交、推送或部署。

## 第 2 轮独立复验 FAIL：测试导入同步竞态

第 2 轮 reviewer 确认前述两项产品解析修复及 reader/真实下载回归均通过，未发现新的产品缺陷；但完整浏览器脚本首次失败、重跑通过，因此该轮结论仍为 **FAIL**。

### 失败原因与可复现证据

`wrong.exe` 导入报告已经含有“新增 0”，库中已有 4 条。测试设置 `empty.json` 后，原“新增 0 / 4 条”断言会立即命中旧状态；随后在这次异步导入仍处于 busy 时设置 `long.json`，后一次入口按既有产品规则被忽略。

在未修复的脚本上，使用临时浏览器配置仅将 `empty.json` 的 `File.text()` 延迟 200 ms，实际运行 `check_boundaries(browser)`：在 long.json 后期望 5 条、实际 4 条，稳定复现 AssertionError。这是测试时序问题，不是新增产品队列需求。

### 最小测试修正

本轮只修改 `tests/browser_test.py` 的同步：全部 `set_input_files` / DataTransfer drop 动作统一经过 `import_notes` 小 helper。导入前等待“添加文件”可用，执行真实导入，再等待该按钮恢复可用；产品处理事件时在首次 await 前同步禁用此按钮，恢复可用即表示本次异步导入结束。`empty.json` 另外检查文件名独有的报告文本，不再只用重复数量判断本次完成。

没有保留 MutationObserver、测试代次状态、多个等价忙碌检查或固定睡眠等待；既有行为断言均保留。所有产品文件保持不变。临时注入的 200 ms 是复现 I/O 延迟的对抗条件，不是同步方案，也没有写入正式测试脚本。

### 绿测与连续验证

- 同一个 `empty.json` 延迟 200 ms 探针在最终最小 helper 版本通过。
- 最终脚本固定后，再明确运行 `1..3 | ForEach-Object { python tests/browser_test.py; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }`：**连续 3 次全量通过**。每次均包含主流程、边界场景、两项解析 reader/下载回归、万条性能与分页检查；每次主流程 0 pageerror / 0 外部请求。
- `node --test tests/core.test.cjs`：**8/8 通过，0 失败**。
- `node --check core.js`、`node --check app.js`、`git diff --check`：退出码 0；仅既有 CRLF 配置提示。
- 三轮既有截图与 `docs/performance.json` 按脚本重新生成，UI 源码未改。三次万条导入到两帧分别 227.0 / 273.1 / 234.8 ms；搜索到两帧 20.0 / 31.2 / 19.4 ms；始终 24 张卡片、1223 DOM。这里只记录实测，不宣称产品性能因测试同步修正而提升。

### 第 3 轮待验候选

- 新 `tests/browser_test.py` blob：`5b9197ad05a3c4bbdea4795ac98654b1cdef019f`。
- `core.js` 仍为 `ea45a571102cbaccbdb2d9fedc945290af452a53`。
- `app.js` 仍为 `150784e24228bcea316dd15b102d0a76a9ce0805`。
- `styles.css` 仍为 `36a9c6d769aa250f60e494be692a8024af671c58`。
- `index.html` 仍为 `6c517705069238ca250ca4621042ea91b69b26e7`。

以上保留第 1、2 轮独立 FAIL 及各次失败证据。最终候选等待协调者启动全新 reviewer 的第 3 轮验收；未提交、推送或部署。


## 第 3 轮独立验收 PASS（最终交付版本）

全新只读 reviewer 对完整候选及前两轮修复进行独立验收，结论 **PASS**，未发现阻止交付的问题。实现与测试在复验前后哈希一致；验收后仅由协调者补记本文和计划完成状态，没有更改实现或测试。

- `node --test tests/core.test.cjs`：8/8 通过；协调者最终另行运行也为 8/8。
- `python tests/browser_test.py`：reviewer 连续两次完整运行通过，每次主流程均为 0 pageerror / 0 外部请求。
- `node --check core.js`、`node --check app.js`、`git diff --check`：退出码 0，仅既有 CRLF 提示；协调者最终再次运行结果相同。
- 独立浏览器注入 `empty.json` 的 File.text 200 ms 延迟，原样运行边界检查通过；另一个探针确认延迟触发一次、报告属于 empty.json，随后立即导入下一 JSON，计数从 4 正确增至 5。
- 第一轮正文等号与页码范围缺陷，再次经 Node、真实完整阅读和实际下载 JSON 检查通过。
- 补测实际书籍/标签筛选、最近导入/位置排序、键盘焦点、加载禁用、错误显示通过。
- 逐张查看六张项目截图，并查看额外真实 hover/focus/loading/error 截图，未见阻断布局问题。
- 万条两轮完整导入至两帧 254.9 / 162.1 ms，搜索至两帧 31.4 / 16.9 ms；均 24 张卡片、1,223 DOM。只记录这台机器的实测，不与旧版不同功能和计时口径作倍数比较。

最终 Git blob：

| 文件 | hash |
|---|---|
| core.js | ea45a571102cbaccbdb2d9fedc945290af452a53 |
| app.js | 150784e24228bcea316dd15b102d0a76a9ce0805 |
| styles.css | 36a9c6d769aa250f60e494be692a8024af671c58 |
| index.html | 6c517705069238ca250ca4621042ea91b69b26e7 |
| tests/core.test.cjs | a672136b87f2e872cfc971e0a7ac4e54085a92b3 |
| tests/browser_test.py | 5b9197ad05a3c4bbdea4795ac98654b1cdef019f |

独立状态截图保存在本机临时目录 `C:\Users\10524\AppData\Local\Temp\kindle-r3-review-s5htt3ch`；项目内六张截图与性能 JSON 为可持续保留的证据。

未验范围仍为 Firefox/Safari、实体手机/Kindle、完整屏幕阅读器与 WCAG 审计、真实磁盘损坏。候选保留在当前 checkout 的 `codex/kindle-workspace`，没有提交、推送或发布。
