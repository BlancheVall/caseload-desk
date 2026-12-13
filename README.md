# Caseload Desk 使用说明

给 NDIS support coordinator 用的桌面应用。界面是英文。数据默认存在本机，也可以放进 OneDrive 文件夹。

## 怎么打开

- **Windows**：双击 `Start Caseload Desk.cmd`。
- **Mac**：先装 Node.js，然后在这个文件夹里打开终端，运行 `npm install`，再运行 `npm start`。
- 做成安装包：`npm run dist`。Windows 安装包在 Windows 上做，Mac 的 .dmg 只能在 Mac 上做。

## 第一次使用

1. 打开后点 **Add a participant** 手动建档，或点 **Load sample data** 先看看效果（示例客户是虚构的，可以逐个删除）。
2. 左下角齿轮进 **Settings**：
   - **Participants folder**：选 OneDrive 同步到电脑上的客户总文件夹。
   - **Billing**：单价默认 $100.14/小时，请改成实际单价；6-minute units 默认开启（可计费时间向上取整到 6 分钟），不需要就关掉。
   - **Passcode lock**：设一个打开应用和闲置后要输入的密码。它只挡屏幕，不加密数据文件。
   - **Your data → Keep in OneDrive**：把数据文件放进 OneDrive 文件夹，换电脑也能用。同一时间只在一台电脑上用。
   - **Claude**：两种接法选一种。**API key**：从 Claude Console 拿密钥填进来，按量计费。**Claude plan**：通过本机装好并登录的 Claude Code 使用你自己的 Claude 订阅额度，不需要密钥；应用不接触登录信息。Anthropic 的条款要求应用使用 API key，所以订阅模式风险自担，出问题就切回 API key。两种都没设置时，下面标了“需要密钥”的功能不能用，其它都能用。
   - **Voice to text**：点一下会下载约 80 MB 的语音模型（只下载一次），之后在本机转文字，不上传。

## 功能

| 功能 | 怎么用 | 需要密钥 |
|---|---|---|
| 客户档案 | Add / Profile：计划起止日期、plan manager、SC 小时数、文件夹 | 否 |
| 从 Word 导入档案 | Participants → Import，选 support summary 的 Word 文件，核对后保存 | 是 |
| 客户文件 | 客户页 Files：直接读客户文件夹里的报告、同意书、service agreement，点击即打开 | 否 |
| Check-in | Start check-in 开始计时；自动记录你切到前台的窗口标题；可开语音转文字；End 后生成 case note 草稿 | 否 |
| Case note 整理 | Tidy into case note：有密钥时由 Claude 写，没有时按简单规则分成 Discussed / Next steps | 可选 |
| SC 经费 | 每条 case note 的分钟数自动从 SC 预算里扣，显示剩余金额、小时和进度 | 否 |
| Progress report 提醒 | 计划结束前 6 个月进入 In prep；每个 support 要有 12 个月内的报告，缺的列在 To chase | 否 |
| 报告草稿 | Draft progress report：按档案、文件、case note、经费生成，缺的文件写在 Outstanding 里；可存到客户文件夹 | 否（润色需要） |
| 读月结单 | 客户页 Funding → Read a statement，选 Capital Guardians 的 PDF，核对数字后保存 | 是 |
| 手动填预算 | Funding → Edit budgets | 否 |
| 经费走势 | 客户页 Funding：每个预算一条小曲线（实线是实际花费，虚线是匀速花完），并估算按当前速度哪天用完 | 否 |
| 每月经费检查 | Funding 页：超支（Running ahead）和用得太少（Under-used）会标出来，逐个 Mark checked | 否 |
| 计费 | Case note 可勾选是否 billable；Case notes 页 → Billing 按月汇总并导出 CSV | 否 |
| 待办 | 保存 case note 时，Next steps 可一键变成带截止日期的任务；Tasks 页看全部，过期会提醒 | 否 |
| 日历 | Tasks 页 → Calendar：计划到期、报告准备开始、任务、同意书/协议到期 | 否 |
| 联系人 | 客户页 Summary → Contacts：provider 和家属；点电话复制，点邮箱写邮件 | 否 |
| 催要邮件 | 缺报告时点 Request，自动写好给 provider 的邮件，可复制或在邮件软件里打开 | 否（润色需要） |
| 同意书/协议到期 | 客户页 Files → Consents and agreements，到期前 30 天提醒 | 否 |
| 目标 | 客户页 Goals 录入 plan 目标；写 case note 时勾选相关目标；报告按目标分段 | 否 |
| 报告存成 Word | 报告草稿 → Save as Word | 否 |
| 导出客户记录 | Profile → Export PDF，整份档案和 case note 存成 PDF | 否 |
| 归档 | Profile → Archive；在客户列表的 Archived 里找回 | 否 |
| 搜索 | 左下角放大镜或 Ctrl+K：搜客户、case note、任务、联系人、文件名 | 否 |
| 录音同意 | 开语音转文字前先确认客户已同意，同意记录会写进 case note | 否 |

## 判断规则（可以改）

- 报告超过 12 个月算过期。
- 已用比例比计划已过时间比例高 10 个点以上，或超过 100%：Running ahead。
- 低 20 个点以上：Under-used。

## 数据和隐私

- 数据文件位置在 Settings → Your data 里能看到，每天在本机自动留一份备份，保留 30 天。数据文件打不开时（比如 OneDrive 还没同步完），应用不会保存任何东西，避免覆盖。
- 屏幕活动只记录窗口标题，不截图、不录屏。
- 语音只在本机转成文字，不保留录音。使用前请先告诉客户并取得同意。
- 用到 Claude 的功能会把那份文字内容发给 Anthropic 处理。密钥在本机加密保存。
- 应用只读取你选过的文件夹。

## 开发检查

`npm run selftest`（需要先设置环境变量 `CASELOAD_TEST_DIR` 指向一个空文件夹）会用临时数据跑一遍自动检查，不碰真实数据。

## 数据保护与性能（2026-12 优化）

**数据不会被悄悄覆盖或丢失**

- 保存是原子的：先写临时文件并落盘，再替换正式文件；多次保存排队执行。
- 数据文件放在 OneDrive 时，如果另一台电脑改了它，本机不会覆盖，而是弹窗让你选「打开较新的文件」或「保留本窗口的版本」。
- 关闭窗口、窗口失去焦点、锁屏之前都会先把未保存的改动写盘；保存失败会自动重试。
- 同一台电脑只能开一个 Caseload Desk，再次启动只会把已打开的窗口带到前面。
- 每天第一次保存前自动备份一份（保留 30 天），应用连开多天也照常备份。
- 设置文件有备用副本；两份都读不出时会明确提示，而不是当成全新安装。

**锁屏**

- 锁定状态下主进程不交出任何数据、不接受保存；启动时输入口令之后才读取数据。
- 连续输错口令，等待时间逐次加倍（最长 30 秒）。
- Check-in 进行中也会自动锁屏，计时在锁屏后继续。

**计费**

- 每条 case note 保存时记下当时的费率和计费分钟数；以后改费率或 6 分钟取整开关，只影响之后新写的笔记。
- SC 预算只统计当前计划开始日之后的笔记；更早的笔记标注「earlier plan」。

**其它**

- 没写完的 case note 需要关两次才会丢弃。
- 长笔记列表每次显示 40 条，点「Show more」继续。
- 应用开着过了零点，所有「剩余天数」会自动更新。
- `files:open` 只直接打开文档和图片类型，其它文件只在资源管理器里定位，不会运行。

**开发用命令**（都只在设置了 `CASELOAD_TEST_DIR` 临时目录时生效，不会碰真实数据）

- `npm run selftest`：65 项自动检查。
- `npm run bench`：在 40 位和 300 位客户两种规模下给每个界面计时。

## Claude 模型、effort 和用量（2026-12）

- **Settings → Claude** 里可以选模型：Opus 5.5（默认）、Sonnet 5.5、Haiku 5.5、Fable 5.2。API key 和 Claude plan 两种方式都生效。
- **Effort**：「Automatic」保持按任务分配（整理笔记和邮件用 low，改写报告和读文件用 medium）；也可以固定为 low / medium / high / xhigh / max 中的一档，所有请求统一使用。
- **用量页面**：在 Claude 卡片里点「See token usage」。可以看到今天和本月的 token 数与估算费用、每天的柱状图（7 / 30 / 90 天），以及按任务、按模型的统计。
  - 只记录数字（时间、任务、模型、token 数、估算费用），从不记录发送的内容；记录保存在本机的 `usage.json`，最多 20000 条，可以一键清空。
  - 费用按 Anthropic 公布的 API 标价估算（美元）。Claude plan 模式下用的是 Claude Code 自己算出的同等 API 价格，只作参考，套餐并不按次收费；套餐剩余额度 Anthropic 不对应用开放，所以无法显示。

## 设置页改版和动画（2026-12）

- 设置分成两个标签，放在左侧导航栏右边的第二栏里：
  - **General**：外观（主题 跟随 Windows / 浅色 / 深色，文字大小 4 档，减少动画）、启动和提醒（打开时进入哪一页、每日提醒通知、结束 check-in 前确认）、报告和资金规则（提前几个月开始准备进度报告、提供者文件多少个月内有效、超用 / 少用的提醒阈值），以及原来的参与者文件夹、计费、check-in 记录、密码锁、数据位置。
  - **Claude**：连接方式、模型和 effort，用量（今天 / 本月 token 和估算费用、每日柱状图、按任务和按模型统计）直接显示在同一页。
- 这些偏好保存在本机的 `settings.json`，不跟随 OneDrive 同步。
- 左侧栏：打开时图标依次出现；切换页面时白色选中块快速滑到新位置（约 0.25 秒，无回弹），新图标用描线方式画出来；每个图标悬停时有一个约 0.3 秒的小动作。
- Start check-in：播放按钮周围有扩散的波纹，文字上有一道扫光；切换到选择参与者和计时状态时，浮窗会平滑变形；计时中红点呼吸、浮窗带淡红光。
- 选择「减少动画」或在 Windows 里关闭动画效果时，以上动画全部停止。

## 打包和上线（2026-12）

- 软件图标在 `build/icon.svg`（源文件）和 `build/icon.png`（打包用）。
- Windows 安装包：`npm run dist:win`，生成 `dist\Caseload-Desk-Setup-<版本>.exe`。安装时可以选位置，会建桌面和开始菜单图标；卸载不会删除用户数据。
- Mac 安装包：在 Mac 上运行 `npm run dist:mac`，同时打 Apple 芯片和 Intel 两个版本。
- 签名：配置已经预留，买到证书后设置环境变量再打包即可，见 `上线前检查清单.md` 第 6 项。
- 真机、真实账号的检查步骤和待确认的业务规则见 `上线前检查清单.md`。
- 项目用 git 管理版本，`node_modules`、`dist`、证书文件和 `.env` 不会进版本库。
