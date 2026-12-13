# Caseload Desk 说明书

Caseload Desk 是给澳洲 NDIS **support coordinator（SC）** 用的桌面软件，Windows 和 Mac 都能用。软件界面是英文，这份说明是中文。

它把 SC 每天的几件事放在一起做：
- 客户档案；
- check-in 计时和记录；
- case note；
- 进度报告的准备和草稿；
- 经费监控；
- 计费；
- 待办事项。

数据默认存在本机，也可以放进 OneDrive。

**目录**
1. [安装和打开](#1-安装和打开)（含 [给 AI 的安装指引](#给-ai-的安装指引macos)）
2. [第一次使用](#2-第一次使用)
3. [界面一览](#3-界面一览)
4. [日常操作方法](#4-日常操作方法)
5. [设置说明](#5-设置说明)
6. [规则介绍](#6-规则介绍)
7. [Claude（AI 功能）](#7-claudeai-功能)
8. [数据、备份和隐私](#8-数据备份和隐私)
9. [待确认事项](#9-待确认事项)
10. [上线前检查清单](#10-上线前检查清单)
11. [已知限制](#11-已知限制)
12. [打包、签名和发布](#12-打包签名和发布)
13. [开发者说明](#13-开发者说明)
14. [更新记录](#14-更新记录)

---

## 1. 安装和打开

> 这个仓库是**私有**的：要先让仓库主人在 GitHub 上邀请你的 GitHub 账号，你接受邀请后才能下载。

### Windows
1. 打开 [Releases 页面](https://github.com/BlancheVall/caseload-desk/releases)，下载最新的 `Caseload-Desk-Setup-<版本>.exe`。
2. 双击安装，可以自己选安装位置。装好后桌面和开始菜单都会出现 Caseload Desk 图标：黑底，白色的 C 字圆环，旁边一个红点。
3. 安装包目前还没有签名，第一次运行会弹出"Windows 已保护你的电脑"。点 **更多信息 → 仍要运行** 即可。签名后就不会再弹，见第 12 节。
4. 卸载在 Windows 的"设置 → 应用 → 已安装的应用"里。卸载**不会删除数据**，重装后数据还在。

### Mac：让 Claude 帮你装（推荐）
在 Mac 上打开 **Claude 桌面版的 Code 标签页**（或在终端里运行 Claude Code），对它说：

> 帮我安装这个 GitHub 项目：https://github.com/BlancheVall/caseload-desk

Claude 会按照下面"给 AI 的安装指引"一节自动完成：检查电脑、下载代码、安装依赖、在你的 Mac 上打包并装进"应用程序"。整个过程大约 5–15 分钟。中间有几步需要你自己点一下：
- 登录 GitHub（仓库是私有的，Claude 会打开浏览器让你登录）；
- 如果电脑上没有开发工具，macOS 会弹窗问是否安装"命令行开发者工具"，点 **安装**；
- 如果没有 Node.js，Claude 会请你下载安装（需要输入电脑密码，这一步只能你自己来）。

注意：普通的 Claude 聊天网页没法在你电脑上运行命令，一定要用 **Claude Code**（桌面版的 Code 标签页或终端）。

### Mac：自己手动装
1. 先装好 [Node.js](https://nodejs.org)（LTS 版，20 以上）和命令行开发者工具（终端里运行 `xcode-select --install`）。
2. 在终端里运行：
   ```bash
   git clone https://github.com/BlancheVall/caseload-desk.git ~/caseload-desk
   cd ~/caseload-desk
   bash scripts/install-mac.sh
   ```
3. 脚本会在你的 Mac 上按你的芯片（Apple 芯片或 Intel）打包，签上本机可用的签名，装到 `~/Applications/Caseload Desk.app` 并打开。之后在启动台或聚焦搜索里找 "Caseload Desk" 就能打开。
4. **更新**：`cd ~/caseload-desk && git pull && bash scripts/install-mac.sh`，数据会保留。
5. **卸载**：删除 `~/Applications/Caseload Desk.app`。数据在 `~/Library/Application Support/Caseload Desk`，想彻底清除再删这个文件夹。

Mac 第一次使用时，系统可能会问：
- **麦克风**：用语音转文字时需要，点"允许"。
- **自动化 / 辅助功能**：check-in 记录"当前前台窗口标题"需要。在"系统设置 → 隐私与安全性 → 辅助功能"（以及"自动化"）里给 Caseload Desk 打勾。不允许也能用，只是不记录窗口标题。

### 开发或试用（不安装）
- Windows：双击项目文件夹里的 `Start Caseload Desk.cmd`。
- Mac：在项目文件夹里运行 `npm install`，再运行 `npm start`。

同一台电脑只能开一个 Caseload Desk。再次打开时，只会把已经开着的窗口带到前面。

---

## 给 AI 的安装指引（macOS）

*This section is written for an AI coding agent (Claude Code or similar) asked to "install this GitHub project" on a Mac. Follow it step by step. Speak to the user in their language.*

**Goal:** `~/Applications/Caseload Desk.app` is installed, signed ad hoc, and opens. Everything is built locally from this repository by `scripts/install-mac.sh`; nothing is downloaded except npm packages and the Electron runtime.

**Ground rules**
- Do not use `sudo`. Do not turn off Gatekeeper (`spctl --master-disable`) or any other security setting.
- Never type passwords, tokens or keys for the user. Sign-ins and admin-password prompts are done by the user.
- The repository is **private**. Cloning needs the user to be signed in to GitHub with an account that has been invited to the repository.
- The build takes several minutes. Run long commands with a long timeout (10 minutes) or in the background, and tell the user what is happening.

**Steps**
1. **Get the code.** If `~/caseload-desk` already exists and is this repository, run `git -C ~/caseload-desk pull`. Otherwise:
   ```bash
   git clone https://github.com/BlancheVall/caseload-desk.git ~/caseload-desk
   ```
   - If macOS says git needs the command line developer tools, run `xcode-select --install`, ask the user to click **Install** in the window that opens, wait until it finishes, then retry.
   - If cloning fails with "Repository not found" or an authentication error: check `gh auth status`. If GitHub CLI is missing and Homebrew is present, `brew install gh`. Then run `gh auth login --web --git-protocol https` and let the user finish the sign-in in the browser; then `gh auth setup-git` and retry the clone. If it still says "not found", the user's GitHub account has not been invited (or has not accepted the invite): ask them to accept it at https://github.com/BlancheVall/caseload-desk/invitations, or to ask the repository owner for an invite.
2. **Check the Mac.**
   ```bash
   cd ~/caseload-desk && bash scripts/install-mac.sh --check
   ```
   It prints `READY` (exit 0) or a `MISSING:` line (exit 2):
   - `node` or `npm` or `node>=20`: if `brew` is installed, run `brew install node`. Otherwise ask the user to download and run the **LTS** installer from https://nodejs.org (it asks for their Mac password), then open a new shell and re-check.
   - `xcode-command-line-tools`: run `xcode-select --install` and ask the user to click **Install**; wait for it to finish.
   - `disk-space`: ask the user to free at least 2 GB.
   Repeat until it prints `READY`.
3. **Build and install.**
   ```bash
   cd ~/caseload-desk && bash scripts/install-mac.sh
   ```
   Success ends with a line starting `INSTALLED:` and the app opens. If `npm ci` fails the script retries with `npm install` by itself. If the build fails, read the error, fix the cause (usually a network problem or missing tools), and run the script again; it is safe to re-run.
4. **Tell the user**, briefly:
   - The app is in `~/Applications` and in Launchpad/Spotlight as "Caseload Desk".
   - On first use macOS may ask for **Microphone** (voice to text) and **Accessibility/Automation** (recording the front window's title during a check-in), under System Settings → Privacy & Security. Both are optional.
   - The app works without Claude; to use its Claude features they add an API key, or choose "Claude plan", in the app's Settings → Claude.
   - All data stays on this Mac, in `~/Library/Application Support/Caseload Desk`.
   - To update later: say "update Caseload Desk", which means `git -C ~/caseload-desk pull && bash ~/caseload-desk/scripts/install-mac.sh`.

**Do not** run `npm run dist:mac` for a personal install: it builds signed DMGs for distribution and needs an Apple Developer certificate. `scripts/install-mac.sh` is the right path.

---

## 2. 第一次使用

1. 打开后会看到欢迎页，有两个选择：
   - **Add a participant**：手动新建第一位客户；
   - **Load sample data**：载入 8 位虚构客户，先看看效果。示例数据可以逐个删除。
2. 点左下角齿轮进入 **Settings**，按顺序设置下面这些：
   - **Participants folder**：选 OneDrive 同步到电脑上的"客户总文件夹"。每位客户在里面有一个子文件夹。
   - **Billing**：把时薪改成实际金额，默认是 $100.14。确认要不要按 6 分钟取整。
   - **Passcode lock**：设一个打开软件和闲置后都要输入的密码。
   - **Your data**：决定数据放本机还是 OneDrive，见第 8 节。
   - **Check-in capture**：决定要不要记录前台窗口、要不要语音转文字。
   - **Claude 标签页**：接上 Claude 才能用 AI 功能，见第 7 节。不接也能用大部分功能。
3. 回到 **Participants** 新建或导入客户，就可以开始用了。

---

## 3. 界面一览

左侧竖栏从上到下：

| 图标 | 页面 | 用途 |
|---|---|---|
| 房子 | **Overview** | 今天要做的事：到期任务、要准备的报告、经费异常、最近的 case note |
| 两个人 | **Participants** | 客户列表和每位客户的详细页 |
| 勾选框 | **Tasks** | 全部待办，可切换到日历视图 |
| 文档 | **Progress reports** | 哪些客户进入报告准备期、缺哪些文件 |
| 钱包 | **Funding** | 所有客户的经费情况，标出超支和用得太少的 |
| 对话框 | **Case notes** | 全部 case note，按月计费汇总 |
| 放大镜（下方） | **Search** | 搜索，快捷键 Ctrl+K |
| 锁（下方） | **Lock now** | 立即锁屏，设了密码才会出现 |
| 齿轮（最下方） | **Settings** | 设置 |

- 图标右上角的小红点表示有事要处理：有报告要准备、有任务过期，或者 Claude 还没设置。
- 右下角浮着的黑色按钮是 **Start check-in**，在任何页面都能点。

每位客户的详细页有这些标签：
- **Summary**：概况和联系人；
- **Notes**：case note；
- **Goals**：计划目标；
- **Files**：客户文件夹里的文件、同意书和协议；
- **Funding**：预算、走势、月结单。

---

## 4. 日常操作方法

### 4.1 新建和管理客户
- **手动新建**：Participants → **Add a participant**，填姓名、NDIS 号、计划起止日期、plan manager、SC 小时数、时薪（可留空，用默认值）、"今天之前已用的小时数"、客户文件夹。
- **从 Word 导入**：Participants → **Import from Word**，选客户的 support summary Word 文件，软件会读出姓名、日期、目标、provider 等信息，核对后保存。**需要 Claude。**
- **修改**：客户页 → **Profile**。
- **添加 support（provider）**：客户页 Summary → **Support**。选服务类型，比如 OT、心理、物理治疗、言语治疗、行为支持、支持工作、SIL，再填 provider 名称和邮箱。
- **联系人**：客户页 Summary → Contacts → **Contact**。点电话号码会复制，点邮箱会打开邮件软件。
- **归档**：Profile → Archive。归档后在客户列表的 Archived 里点 **Restore** 可以恢复。
- **删除**：Profile → Delete。会再确认一次，删除后无法恢复，只能从备份找回。

### 4.2 Check-in（和客户或 provider 沟通时计时）
1. 点右下角 **Start check-in**。
2. 在底栏两个下拉框里选**客户**和**联系方式**：Phone call、Video call、Face to face、Email、Provider liaison。下拉框可以用鼠标点，也可以用方向键、回车，或输入首字母跳转。
3. 点 **Start**，开始计时。底栏变成红点加计时器。
4. 进行中会自动记录：
   - **前台窗口标题**：比如你切到了哪封邮件、哪个文件。只记标题，不截图。
   - **语音转文字**：要先在 Settings 打开，并且**每次都要先确认客户同意**。
   - 点底栏的麦克风图标可以显示或隐藏 Live capture 面板。
5. 结束时点 **End and write note**，会打开一份带时长和记录内容的 case note 草稿。如果在 Settings 打开了"结束前确认"，会先问你一次。

### 4.3 写 case note
- check-in 结束后会自动打开草稿；也可以在客户页点 **Case note** 直接写。
- **Tidy into case note**：把零散的记录整理成规范的 case note。接了 Claude 时由 Claude 写；没接时按简单规则分成 Discussed 和 Next steps 两段。
- 填写：
  - 选联系方式；
  - 勾选这次沟通涉及的**计划目标**；
  - 勾选是否 **billable**。
- 保存时，费用自动从客户的 SC 预算里扣除，下方会显示这条扣多少钱、还剩多少。
- 保存后，Next steps 里的内容可以一键变成带截止日期的任务（"Add follow-up tasks?"）。
- 写到一半关窗口：要关两次才会丢弃草稿，防止误关。

### 4.4 准备进度报告
1. 客户的计划结束日前 6 个月，软件会把他放进 **Progress reports** 页的 In prep，同时在 Overview 和侧栏图标上提醒。
2. **To chase** 列出这位客户每个 support 缺的文件：没有最近 12 个月内的 provider 报告就算缺。
3. 收到报告后，在客户页 Supports 里点 **Add report**，从客户文件夹选文件，并填报告日期。可以点 **Read from file** 让软件从文件里读日期。
4. 点 **Draft progress report**。软件会按客户档案、目标、文件、case note 和经费生成一份草稿，缺的文件写在 Outstanding 段。
5. 可以：
   - **Rewrite with Claude**：润色，需要 Claude；
   - **Copy report**：复制；
   - **Save as Word**：存成 Word，放进客户文件夹。

### 4.5 催要 provider 报告
- 在缺文件的 support 旁边点 **Request**，软件会写好一封给 provider 的邮件。
- 可以点 **Rewrite**（Claude 润色）、**Copy**，或 **Open in email app** 用默认邮件软件打开。
- 如果已经用别的方式要过了，点 **Only mark as requested** 记一笔即可。

### 4.6 经费监控
- **SC 预算**：按 case note 自动扣，客户页 Funding 能看到剩余金额、剩余小时和进度。
- **其它预算**（Core、Capacity Building 等）有两种录入方式：
  - **手动**：客户页 Funding → **Edit budgets**；
  - **读月结单**：**Read a statement**，选 Capital Guardians 的 PDF 月结单，软件读出各项数字，你核对后保存。**需要 Claude。**
- **走势图**：每个预算一条小曲线，实线是实际花费，虚线是匀速花完的理想线，同时估算按当前速度哪天会用完。
- **每月检查**：Funding 页标出 **Running ahead**（花得太快）和 **Under-used**（花得太慢）的客户。看过后点 Mark checked。

### 4.7 计费
- Case notes 页 → **Billing**：按月汇总每位客户的 billable 记录、小时数和金额。
- **Save as CSV**：导出当月明细，一条 case note 一行，包括日期、客户、NDIS 号、联系方式、记录分钟、计费分钟、时薪、金额、摘要。可以直接拿去开票。

### 4.8 任务和日历
- 任务来源有三种：
  - case note 的 follow-up；
  - 客户页手动加的 **Task**；
  - Tasks 页的 **New task**。
- 过期任务会标红，侧栏 Tasks 图标出现红点。
- Tasks 页 → **Calendar**：月历上显示计划到期、报告准备开始、任务截止、同意书和协议到期。点 **Today** 回到本月。

### 4.9 同意书和服务协议
- 客户页 Files → Consents and agreements → 添加，选类型（Consent form、Service agreement、Other document）并填到期日。
- 到期前 30 天提醒。

### 4.10 目标
- 客户页 Goals → **Goal** 录入计划目标。
- 写 case note 时勾选相关目标；进度报告会按目标分段汇总。

### 4.11 客户文件
- 客户页 Files 直接读取客户文件夹，包括子文件夹，点击就能打开。
- 点 **Refresh** 刷新，点 **Open folder** 在资源管理器里打开。
- 如果客户文件夹被移动过，点 **Choose the folder again** 重新指定。

### 4.12 导出
- **Export PDF**（客户页 Profile）：把整份客户档案和 case note 存成 PDF。
- **Save a backup**（Settings → Your data）：手动存一份全部数据的备份。

### 4.13 搜索和快捷键
| 按键 | 作用 |
|---|---|
| Ctrl+K（Mac 上是 Cmd+K） | 打开搜索：客户、case note、任务、联系人、文件名 |
| / | 在列表页跳到筛选框 |
| Esc | 关闭弹窗或菜单 |

### 4.14 锁屏
- 设了密码后，软件打开时要输入密码；闲置一段时间（默认 5 分钟，可改为 1–240 分钟）也会自动锁屏。
- 左下角锁图标可以立即锁屏。
- check-in 进行中锁屏，计时会继续。

### 4.15 小人 Pip（可选装饰）
- 默认关闭。在 Settings → General → Appearance 打开 **Pip** 开关后显示。
- 她站在右下角 Start check-in 按钮的上边；live capture 面板打开时，站在面板上边。
- 动作跟着软件当前在做的事变化：

| 软件状态 | Pip 的动作 |
|---|---|
| 平时 | 抱着笔记本站着，偶尔眨眼、抖耳朵、翘尾巴 |
| 选择参与者 | 翻开笔记本低头看，再抬头 |
| check-in 进行中 | 戴耳麦，头顶有红点，边听边写 |
| Claude 正在处理 | 头顶冒出三个点，飞快地写 |
| case note 保存成功 | 闭眼微笑，比一个 OK 手势（播一次） |
| 在 Progress reports 页，且有文件要催 | 举起带感叹号的便签 |
| 在 Funding 页，且有预算异常 | 拿放大镜认真看 |
| 锁屏 | 坐在地上抱着笔记本睡着 |

- **可以拖动**：按住她拖动，她会被拎着后领晃来晃去；松手后她直接掉下去，趴在地上，然后爬起来、捡起笔记本站好。
  - 在 Start check-in 按钮（或打开的 live capture 面板）上方松手，她会落回按钮上，之后跟着按钮走。
  - 在别的地方松手，她会落到窗口最底下，就站在那里。下次打开软件，她还在这个位置。
  - 想让她回到按钮上，把她拖回按钮上方松手即可。
  - 掉得越高，下落时间越长（最长约 0.56 秒）。
  - 从很高的地方摔下来（下落距离超过窗口高度的三分之二）时，整个页面会在她落地的一瞬间一起晃一下：所有卡片方框和左侧栏图标（连同选中的白色块）以同样的方向、同样的节奏左右旋转摇几下再停住。卡片转 0.35°–0.9°，图标转 6°–12°，掉得越高越明显，大约半秒停下。高度不够就不晃。
  - 她正在下落或爬起的时候，也可以随时再把她拎起来。
  - 打开"减少动画"时，没有下落、晃动和爬起的过程，直接到位。
- 点她一下（不拖动）会轻轻跳一下，并冒出一句很短的话，比如今天有几条提醒、有几份报告要催、有几项预算要看。**只说数量，不显示任何客户的名字或个案内容。**
- **Video call 类型的 check-in 进行时她会自动隐藏**，以防你正在共享屏幕。
- 不发出任何声音，不会出现在导出的 PDF、Word 或 CSV 里。
- 打开"减少动画"时，她只显示静止的姿势。
- 窗口太小时自动隐藏，不挡内容。
---

## 5. 设置说明

设置页左边有两个标签：**General** 和 **Claude**。

### General
| 分组 | 选项 | 默认值 |
|---|---|---|
| Appearance | 主题：跟随系统 / 浅色 / 深色 | 跟随系统 |
| | 文字大小：小 / 正常 / 大 / 更大 | 正常 |
| | 动画：跟随系统 / 少一点 | 跟随系统 |
| | 小人 Pip：显示 / 不显示，见 4.15 | **不显示** |
| Start-up and reminders | 打开时进入哪一页 | 自动 |
| | 每日提醒通知 | 开 |
| | 结束 check-in 前确认 | 关 |
| Reports and funding | 计划结束前几个月开始准备报告（3–9） | 6 个月 |
| | provider 报告在多少个月内算有效（6 / 12 / 18 / 24） | 12 个月 |
| | 超支提醒阈值（5–25 个百分点） | 10 |
| | 用得太少提醒阈值（10–30 个百分点） | 20 |
| Participants folder | OneDrive 里的客户总文件夹 | 未设置 |
| Billing | 默认时薪；6 分钟取整开关 | $100.14；开 |
| Check-in capture | 记录前台窗口；语音转文字 | 记录窗口开；语音关 |
| Passcode lock | 设置、修改、取消密码；自动锁屏分钟数 | 无密码；5 分钟 |
| Your data | 数据文件位置、移到 OneDrive、手动备份 | 本机 |

这些偏好保存在本机，不随 OneDrive 同步，每台电脑可以设得不一样。

### Claude
- **Connection**：选择接入方式，见第 7 节。
- **Model and effort**：选模型和思考深度。
- **Usage**：用量统计直接显示在这一页。

---

## 6. 规则介绍

下面是软件判断和计算用的规则。带"可改"的都在 Settings 里能调。

### 计费和 SC 预算
- **时薪**：默认 $100.14 / 小时（可改）。每位客户也可以在档案里单独设时薪，单独设的优先。
- **6 分钟取整**（可改，默认开）：每条 billable case note 的分钟数向上取整到 6 的倍数。例如 7 分钟算 12 分钟，13 分钟算 18 分钟。
- **每条记录的金额** = 计费分钟 ÷ 60 × 时薪，四舍五入到分。
- **记录保存时会锁定当时的时薪和计费分钟。** 以后改时薪或取整开关，只影响之后的新记录，旧记录金额不变。
- **SC 预算** = 档案里的 SC 小时数 × 时薪。
- **已用** = 档案里"今天之前已用的小时数" + 计划开始日当天及以后的 billable 记录。计划开始日之前的记录属于上一份计划，不计入，列表里标注 "earlier plan"。
- 不勾 billable 的记录不扣钱。

### 经费预警
- **时间进度** = 计划已经过去的天数 ÷ 计划总天数。
- **已用比例** = 已用金额 ÷ 预算。
- **Running ahead（超支）**：已用比例比时间进度高 **10** 个百分点以上（可改），或者已经超过 100%。
- **Under-used（用得太少）**：已用比例比时间进度低 **20** 个百分点以上（可改）。
- 其它情况算正常。
- SC 预算和其它各项预算都用同样的规则。
- 走势图的"预计用完日期"按目前为止的平均花费速度推算。

### 进度报告
- **准备期**：计划结束日前 **6 个月**（可改）开始进入 In prep。
- **文件有效期**：provider 报告日期在最近 **12 个月**（可改）内算有效，超过就算缺，列入 To chase。
- 点过 Request 的会显示"已索要"，直到加入新报告。

### 提醒
- 同意书和服务协议：到期前 30 天提醒。
- 任务：过了截止日期标红。
- 每日提醒通知：每天第一次打开时，如果有到期事项会弹系统通知（可关）。

### 数据保护
- 每天第一次保存前自动备份一份，保留 30 天。
- 数据文件读不出来时（比如 OneDrive 还没同步完），软件不会保存任何东西，避免覆盖。
- 两台电脑同时改了 OneDrive 里的数据文件时，软件不会覆盖，而是让你选 **Open the newer file** 或 **Keep this window's version**。

### 锁屏
- 连续输错密码，等待时间逐次加倍，最长 30 秒。
- 锁屏期间软件不交出任何数据，也不接受保存。

---

## 7. Claude（AI 功能）

### 哪些功能需要 Claude
| 功能 | 没接 Claude 时 |
|---|---|
| 从 Word 导入客户档案 | 不能用，只能手动建档 |
| 读 Capital Guardians 月结单 | 不能用，只能手动填预算 |
| Tidy into case note | 按简单规则整理 |
| 报告和邮件的 Rewrite | 不能用，草稿本身照常生成 |

其它功能都不需要 Claude。

### 两种接入方式（Settings → Claude → Connection）
- **API key**（推荐）：
  1. 在 console.anthropic.com 创建一个 key，建议单独给这个软件用，并设置每月花费上限；
  2. 粘贴进来，点 **Save key**，再点 **Test the key** 测试。
  - 按用量付费。key 在本机加密保存。
- **Claude plan**：通过这台电脑上已经安装并登录的 Claude Code，使用你自己的 Claude 订阅额度，不需要 key。
  - 软件不接触你的登录信息，只是调用这个程序。
  - **风险提示**：Anthropic 的条款要求第三方应用使用 API key，用订阅模式的风险由账号持有人自己承担。出问题就切回 API key。

### 模型和思考深度（Model and effort）
| 模型 | 特点 | 价格（美元 / 百万 token，输入 / 输出） |
|---|---|---|
| Opus 5.5（默认） | 质量最好，速度适中 | 4 / 20 |
| Sonnet 5.5 | 更快、更便宜 | 2 / 10 |
| Haiku 5.5 | 最便宜，适合简单整理 | 0.10 / 0.50 |
| Fable 5.2 | 最强，也最贵 | 8 / 40 |

- **Effort**：选"Automatic"时，整理笔记和邮件用 low，改写报告和读文件用 medium。也可以固定成 low / medium / high / xhigh / max 中的一档，档位越高越慢、越贵，也想得越深。
- API key 模式下，如果请求被 Claude 的安全机制拒绝，会自动换一个备用模型重试（Haiku 没有备用模型）。

### 用量（Settings → Claude 下方）
- 可以看到：
  - 今天和本月的 token 数和估算费用；
  - 每天的柱状图，可选 7 / 30 / 90 天；
  - 按任务、按模型的统计。
- 只记录数字（时间、任务、模型、token 数、估算费用），**从不记录发送的内容**。最多保留 20000 条，可以点 **Clear the record** 清空。
- 费用按 Anthropic 公布的价格估算，以 Anthropic 后台的账单为准。
- Claude plan 模式下显示的是"如果按 API 计价大概多少钱"，只作参考，订阅本身不按次收费。订阅还剩多少额度，Anthropic 不对外提供，所以软件显示不了。

---

## 8. 数据、备份和隐私

- **数据位置**：Settings → Your data 里能看到，点 **Show file** 可以在资源管理器里定位。
- **放进 OneDrive**：点 **Keep in OneDrive**，换电脑也能用同一份数据。
  - **同一时间只在一台电脑上用。**
  - 想放回本机，点 **Move back to this computer**。
- **备份**：
  - 每天自动备份一份，保留 30 天；
  - 也可以随时点 **Save a backup** 手动存一份。
- **隐私**：
  - 前台窗口只记录标题，不截图、不录屏。
  - 语音只在本机转成文字，用的是本机的语音模型，不上传，也不保留录音。
    - 第一次打开语音功能会下载约 80 MB 的模型，只下载一次。
    - **录音或转文字前必须先取得客户同意。** 软件每次都会先问，同意记录会写进 case note。
  - 用到 Claude 的功能，会把那一份文字内容发给 Anthropic 处理。
  - 软件只读取你选过的文件夹。点开文件时只直接打开文档和图片，其它类型只在资源管理器里定位，不会运行。
  - 密码锁只挡屏幕，**不加密数据文件**。电脑本身请设好 Windows 登录密码或开启 BitLocker。

---

## 9. 待确认事项

下面这些需要 SC 本人确认。软件里的值都可以改，但默认值最好和实际做法一致。

### 业务规则
| # | 规则 | 软件现在的做法 | 状态 |
|---|---|---|---|
| 1 | SC 默认时薪 | $100.14 / 小时 | ⬜ 待确认 |
| 2 | 计费取整 | 向上取整到 6 分钟 | ⬜ 待确认 |
| 3 | 预算起算 | 只算计划开始日及以后的记录，加上"今天之前已用小时数" | ⬜ 待确认 |
| 4 | 旧记录的时薪 | 保存时锁定，改时薪不影响旧记录 | ⬜ 待确认 |
| 5 | 超支预警 | 比时间进度快 10 个百分点以上，或超过 100% | ⬜ 待确认 |
| 6 | 用得太少预警 | 比时间进度慢 20 个百分点以上 | ⬜ 待确认 |
| 7 | 进度报告准备期 | 计划结束前 6 个月 | ⬜ 待确认 |
| 8 | provider 报告有效期 | 最近 12 个月内 | ⬜ 待确认 |
| 9 | 同意书和协议提醒 | 到期前 30 天 | ⬜ 待确认 |
| 10 | 联系方式类型 | Phone call、Video call、Face to face、Email、Provider liaison | ⬜ 待确认，是否还要加别的 |

### 其它待决定
| # | 事项 | 说明 |
|---|---|---|
| 11 | 代码签名证书 | 正式发给别人用之前要买，见第 12 节 |
| 12 | Claude 接入方式 | 建议正式使用时用 API key，订阅模式风险自担 |

---

## 10. 上线前检查清单

自动自测（72 项）已经覆盖了软件内部逻辑。下面这些要用真实电脑、真实账号和真实文件确认，做完一项就把 `[ ]` 改成 `[x]`。

**测试时请用示例数据或虚构的测试客户，不要用真实客户资料。**

### 安装包（Windows）
- [x] 安装、桌面和开始菜单图标、卸载清理：已经在开发电脑上用静默安装测过，安装后自测 71/71 通过。
- [ ] 在 SC 自己的电脑上双击安装一次，确认能选安装位置、图标正常。
- [ ] 卸载后重装，之前的数据还在。

### 真实 OneDrive 文件夹
- [ ] Participants folder 选 OneDrive 里新建的**测试文件夹**。
- [ ] 建一个客户子文件夹，放一份 PDF 和一份 Word，Files 页能看到。
- [ ] 文件只在云端（OneDrive 图标是云朵）时，打开或读取会先下载，不报错。
- [ ] 在另一台电脑或网页版改一个文件名，点 Refresh 后能看到变化。
- [ ] OneDrive 暂停同步或断网时，软件照常能打开。
- [ ] 数据文件放进 OneDrive 后，在第二台电脑打开，数据一致。

### 真实麦克风（语音转文字）
- [ ] 打开语音功能，第一次会请求麦克风权限，并下载约 80 MB 的模型。
- [ ] check-in 中正常说一分钟话，Live capture 里能看到文字。
- [ ] 试澳洲口音、人名和 NDIS 术语（support coordination、plan review、OT 等），记下识别错得多的词。

### Claude（API key）
- [ ] 新建专用 key 并设置花费上限，填入后点 Test the key。
- [ ] 分别试一次 Tidy、生成报告后点 Rewrite、读一份月结单、从 Word 导入档案。
- [ ] 用量表里的数字和 Anthropic 后台的账单大致一致。
- [ ] 把 key 删掉或填错，软件给出清楚的提示，不会卡住。

### Mac 版
- [ ] 在 Mac 上运行 `npm run dist:mac` 打包，并成功安装、打开。
- [ ] 麦克风权限弹窗的说明文字正确，语音能用。
- [ ] 前台窗口记录：要在"系统设置 → 隐私与安全性"里允许屏幕录制或辅助功能。

### 业务规则
- [ ] 第 9 节的 1–10 项都已确认。

---

## 11. 已知限制

- **还没验证的环境**：Mac 版（包括 `scripts/install-mac.sh` 安装脚本，目前只做过语法检查，还没在真 Mac 上跑过）、真实 OneDrive、真实麦克风、用真实 API key 调用 Claude、深色主题和大字号下每一页的显示。
- **还没签名**：Windows 和 Mac 第一次打开都会有安全提示。
- **语音识别**：本机的英文模型对口音和专有名词不一定准，转出的文字要人工核对。
- **数据文件放 OneDrive 时，不要两台电脑同时开着改。** 软件会检测冲突并让你选，但不会自动合并两边的改动。
- **其它下拉框**：底栏的两个已经换成软件自己画的样式，设置页和表单里的下拉框还是系统样式。
- **安装包体积**：约 160 MB，装好后约 495 MB，主要是 Electron 本身和语音识别组件。
- Electron 的几个接口提示"将来会移除"（加密存储 key 用的同步接口），目前能正常用，以后升级 Electron 时需要一起改。

---

## 12. 打包、签名和发布

### 打包
| 命令 | 结果 |
|---|---|
| `npm run dist:win` | Windows 安装包 `dist\Caseload-Desk-Setup-<版本>.exe`（只能在 Windows 上做） |
| `npm run dist:mac` | Mac 正式发布用的安装包，Apple 芯片和 Intel 各一个 `.dmg`（只能在 Mac 上做，需要 Apple 开发者证书才能给别人用） |
| `bash scripts/install-mac.sh` | 在这台 Mac 上打包并安装给自己用，不需要开发者证书（见第 1 节） |

- 发新版前先改 `package.json` 里的 `version`。
- 软件图标的源文件是 `build/icon.svg`，打包用的是 `build/icon.png`（1024×1024）。改图标时两个一起换。
- 安装包设置：
  - 可以选安装位置；
  - 只给当前用户安装，不需要管理员权限；
  - 会建桌面和开始菜单快捷方式；
  - 卸载不删用户数据。

### 签名（正式发给别人前要做）
配置已经预留好，买到证书后只需要设置环境变量再打包，不用改代码。

**Windows**，二选一：
- 普通代码签名证书（OV），一年大约 200–400 澳元。拿到 `.pfx` 文件后运行：
  ```powershell
  $env:CSC_LINK = "C:\path\to\cert.pfx"
  $env:CSC_KEY_PASSWORD = "证书密码"
  npm run dist:win
  ```
- 或者用 Microsoft 的 Azure Artifact Signing：按月付费，比较便宜，但要注册 Azure 并通过身份验证。

**Mac**：
- 需要 Apple Developer 账号，每年 99 美元。
- 设置 `APPLE_ID`、`APPLE_APP_SPECIFIC_PASSWORD`、`APPLE_TEAM_ID` 和签名证书后运行 `npm run dist:mac`，会自动签名并提交 Apple 公证。

证书文件和密码**不要**放进项目文件夹，也不要提交到 git。`.gitignore` 已经排除了 `.pfx`、`.p12` 和 `.env`。

---

## 13. 开发者说明

### 项目结构
| 路径 | 内容 |
|---|---|
| `main.js` | 主进程：窗口、数据读写、锁屏、文件访问、Claude 调用、用量记录、设置 |
| `preload.js` | 主进程和界面之间允许通信的接口白名单 |
| `renderer/` | 界面：`index.html`、`app.js`、`pip.js`（小人）、`more.js`（最后加载，启动在这里），三个脚本共用全局变量；`styles.css` |
| `renderer/pip/` | 小人的 8 个动画（WebP，256×384，粗线条小尺寸版），`still/` 里是减少动画时用的静止图，`drag/` 里是拖动和爬起的 13 张关键帧（384×384，抓取点在 (233.5, 63)） |
| `lib/ai.js` | 用 API key 调用 Claude |
| `lib/cc.js` | 通过本机 Claude Code 调用（Claude plan 模式） |
| `lib/selftest.js` | 自动自测 |
| `lib/bench.js` | 性能测试 |
| `build/` | 图标和 Mac 权限配置 |
| `scripts/install-mac.sh` | Mac 一键打包安装脚本（`--check` 只检查不安装） |
| `CLAUDE.md`、`AGENTS.md` | 给 AI 工具看的入口说明，指向本文的安装指引 |
| `screenshots/preview/` | 各个界面的预览截图 |
| `prototype/` | 早期界面设计稿 |

### 命令
| 命令 | 作用 |
|---|---|
| `npm start` | 直接运行 |
| `npm run selftest` | 72 项自动检查。需要先把环境变量 `CASELOAD_TEST_DIR` 设成一个空文件夹，只用临时数据，不碰真实数据 |
| `npm run bench` | 在 40 位和 300 位客户两种规模下给每个界面计时，同样需要 `CASELOAD_TEST_DIR` |

在 PowerShell 里跑自测：
```powershell
$env:CASELOAD_TEST_DIR = "$env:TEMP\caseload-test"; npm run selftest
```

打包后的程序也能自测：先设好 `CASELOAD_TEST_DIR`，再运行 `"Caseload Desk.exe" --selftest`。结果写在测试文件夹的 `result.json` 里。

### 版本管理
- 项目用 git 管理，主分支是 `main`。
- `node_modules`、`dist`、证书和 `.env` 不进版本库。
- 改完先跑自测，全部通过后再提交。

### 实现要点
- 保存是原子的：先写临时文件，再替换正式文件。同一时间只有一次保存在执行。
- 数据文件有变更检测，发现别处改过就提示，不覆盖。
- 设置文件有备用副本。
- 界面的点击统一通过 `data-act` 分发到 `ACT` 里的函数，表单通过 `data-form` 分发到 `FORMS`。
- 动画都遵守"减少动画"设置（`html.calm`）和系统的减少动画选项。

---

## 14. 更新记录

**2026-12**
- 上传到 GitHub（私有仓库）；README 加入 Windows 和 Mac 的安装方法，以及给 AI 的 Mac 安装指引；新增 Mac 一键安装脚本 `scripts/install-mac.sh`。
- 小人可以拖动：拎起、晃动、松手下落、爬起；落点会记住；从高处摔下时卡片方框和左侧图标会同步晃一下；下落和爬起中也能再拎起；起身动作精简为 8 帧。修复了小人样式误把侧栏提醒红点隐藏的问题。
- 小人换成粗线条小尺寸版素材。
- 加入可选的小人 Pip（默认关闭）：8 种状态动画，跟随 check-in、Claude 处理、保存、报告和经费页变化；视频通话时自动隐藏。
- 打包和上线准备：新软件图标、Windows 安装包（可选安装位置，卸载保留数据）、Mac 双架构和麦克风权限、预留签名配置、改用 git 管理版本。
- 底栏 check-in 的两个下拉框改成软件自己画的深色菜单，支持键盘操作。
- 设置页分成 General 和 Claude 两个标签，新增主题、文字大小、动画、启动页、提醒和规则阈值等偏好；用量直接显示在 Claude 页。
- 左侧栏和 Start check-in 加了动画，后来又按反馈调轻、调短：选中块约 0.25 秒滑动，不回弹；图标小动作约 0.3 秒。
- Claude 可以选模型和 effort，新增 token 用量统计。
- 数据保护和性能优化：主要操作提速约 70 倍，安装后体积从 874 MB 降到 495 MB，修了约 45 个问题；修了同时保存可能互相冲突的问题。

**更早**
- 初版功能：客户档案、Word 导入、check-in 计时和记录、本地语音转文字、case note、进度报告准备和草稿、催要邮件、经费监控和月结单读取、计费导出、任务和日历、目标、同意书提醒、搜索、归档、锁屏、Claude 两种接入方式。
