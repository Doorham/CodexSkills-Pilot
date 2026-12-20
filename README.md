# Doorham Skills 试用

「魔兽世界奥山协助」**0.1.21** 支持在 Windows 上协助奥特兰克山谷、暗矛群岛、战歌峡谷和阿拉希盆地代排及场内操作。奥山可用安装包内的 AlteracState 和本地接收器识别队列与赛果。其他战场从游戏画面核对队列、赛况和路线，四个战场均核实复活提示。

- 四个战场按原路线推进或守点，受击、队友点名均不触发主动攻击或提前离场。结算后正常离场。
- 萨满进场和复活后先核实本人的闪电之盾。缺盾时先补盾，确认生效、至少间隔两秒且公共冷却结束后再变幽魂之狼。补齐两项后出发。
- 换聊保留待确认的施法及剩余间隔。手动接管期间识别生命变化，调用超时后等待原输入结束再移交。
- 每个新控制器自动读取并校验主文、控制器接口和交接规则，按战场与准备状态补读对应说明。未接收、缺失或版本不符时禁止输入。原接管端在安全时机交出控制器，新端重新导入后读取本会话文档。
- 每次决定限定动作、命令和按钮。声音未通过不能点进场，守点不能附带移动，离场须核实本帧胜负标题和离开比赛按钮。
- 换聊保留停止原因，区分临时让出、明确暂停、实体 Esc、达标、工具交还、不安全状态与技术故障。明确暂停时关闭观察入口，技术恢复需要核实旧调用与现场。
- 启动及明确恢复先开采集再触发测试。奥山独立核对接收器，保留获授权的回显替代。重复画面不延长守点期限，聊天框移位或拆分后按实际位置核对。
- 两种安装方式共用 0.1.21 配套包。四图 128 组连续流程、跨进程交接及 11 项专项测试通过离线验证。未连接游戏，现场识别、实收声音和实际换聊操作仍需实战验证。

## 快速准备

- 小地图旗帜或 `/avstate options` 打开 AlteracState 面板。四项可独立开关并读回，不改音乐开关。
- 启动或恢复时用 `/avstate setup` 一次核对点击移动、两处视角和背景声音。收到 4/4 后跳过对应菜单，只补查未确认项，保留试走和声音实测。
- 支持从 0.1.14 和本地设置预览版升级。游戏已打开时请在安全时机执行 `/reload`。面板和命令已模拟验证，游戏内显示及实际效果待验证。

## 安装方式二选一

两版均为 **0.1.21**，战场说明、游戏插件、信号音和接收器相同。已装其中一版即可使用，无需重复安装。

### 独立版 · 直接用 GitHub 链接安装

无需 Codex 工具箱，也不用添加插件市场。把下面这句话复制给 Codex 发送即可。

```text
请用 skill-installer 安装下方独立 Skill。安装后按 SKILL.md 运行 Prepare，完成依赖安装与自检，不启动游戏接管。
https://github.com/Doorham/CodexSkills-Pilot/tree/main/skills/wow-alterac-valley
```

安装后在新对话中用 `$wow-alterac-valley` 调用。[查看独立版目录](skills/wow-alterac-valley)

### 插件版 · Codex 工具箱

在工具箱「插件中心」安装「Skill 中心」，然后到「本机」打开，选择「魔兽世界奥山协助 → 安装 Skill」。新版 [CodexTools 0.32.33](https://github.com/Doorham/CodexPlugins/releases/tag/toolbox-v0.32.33) 已移除旧内置页。点击「检查更新」可以查看版本；出现「更新 Skill」后点击才会更新。目标机器需要 Codex、Git for Windows 和可用的 GitHub 网络。

#### 插件版也可用 Codex 原生命令安装

在能访问 GitHub 的 Windows 电脑打开 PowerShell。公开仓库可直接读取。

```powershell
codex plugin marketplace add https://github.com/Doorham/CodexSkills-Pilot.git
codex plugin add wow-alterac-valley@doorham-skills-pilot
```

添加目录后，也可在 Codex 桌面端的插件页打开「Doorham Skills 试用」，安装「魔兽世界奥山协助」。新开聊天，在 Skill 选择器中搜「魔兽世界奥山协助」；完整调用名为 `$wow-alterac-valley:wow-alterac-valley`。

## 更新

**独立版**可将上面的链接发给 Codex，要求更新已安装的独立版并保留本地修改。安装器默认会拒绝覆盖已有目录。

**插件版**在工具箱中检查更新，或执行以下命令。

```powershell
codex plugin marketplace upgrade doorham-skills-pilot
codex plugin list --marketplace doorham-skills-pilot
```

已安装版本显示在列表中。如果当前客户端刷新目录后仍显示旧版，再执行一次安装命令并核对版本。

## 新电脑首次准备

两个版本共用 [0.1.21 配套程序](https://github.com/Doorham/CodexSkills-Pilot/releases/tag/wow-alterac-valley-v0.1.21)。安装 Skill 后首次要求准备或接管时，Codex 执行 Prepare，自动获取组件及校验文件。安装器只复制 Skill 的情况下，在新对话调用本 Skill 说「准备战场依赖」即可。无需另取 ZIP，也不需要旧电脑的缓存。每轮启动或从明确暂停恢复时核对背景声音和复活提示。系统音频采集不可用且用户已授权时，可使用本轮「已复活」画面回显。奥山另查本轮接收器的 test 信号。

支持 Windows 10 22H2 或 Windows 11 x64、已安装的 `_forever_` 1.60.1 客户端，以及提供 Computer Use 和 Node 的 Codex。独立职业程序需要 Node 子进程支持。首次准备需要访问 GitHub，缺少 .NET 8 时还需访问微软。若存在多个客户端，需明确目标目录。

- 两个游戏插件装入对应客户端的 `Interface\AddOns`。旧版已识别文件自动升级，未知修改保留。游戏已在运行时需要确认插件实际加载。
- 接收器、信号音、按键程序、源码和 Session.mjs 使用当前用户的版本目录。校验压缩包和 31 个文件的 SHA-256，缺失时优先从本机已校验包恢复。缺少 .NET 8 时从微软获取 x64 Runtime 并验证 SHA-512。
- 程序自检不发键。按键测试只适用于获准的环境，使用前确认适用游戏规则与账号风险。萨满和德鲁伊按当前角色的直接单键绑定工作，宏、组合键、第三方动作条及不同屏幕设置需另行核实。仅在前台接管期间启用，正常等待不因空闲退出，暂停和结束时关闭。

[开发日志](DEVLOG.md)
