# Doorham Skills 试用

「魔兽世界奥山协助」**0.1.19** 支持在 Windows 上协助奥特兰克山谷、暗矛群岛、战歌峡谷和阿拉希盆地代排及场内操作。奥山可用安装包内的 AlteracState 和本地接收器识别队列与赛果。其他战场从游戏画面核对队列、赛况和路线，四个战场均实测复活提示音。

- 四个战场统一禁止主动提前退出。队友明确点名指认时，优先寻找敌方玩家并实际参战。正式结算后按面板正常离场。
- 增加接管与维护双对话分工、转交和换聊模板。普通手动操作结束后按现场接回，明确暂停、实体 Esc 和强制交还继续优先。
- 分开计算输入有效期和守点复查期限，两项上限均为 10 秒。修复重复截图槽位、受限 Node 环境的所有权校验和军官右击交互。
- 补充阿拉希盆地守旗、墓地转送、选敌和奖励核对经验。四图模拟和跨进程交接通过离线回归。
- 插件版与独立版共用 0.1.19 配套包，沿用已校验的 31 个组件文件。更新后在安全时机重新加载控制器。

## 快速准备

- 小地图旗帜或 `/avstate options` 打开 AlteracState 面板。四项可独立开关并读回，不改音乐开关。
- 启动或恢复时用 `/avstate setup` 一次核对点击移动、两处视角和背景声音。收到 4/4 后跳过对应菜单，只补查未确认项，保留试走和声音实测。
- 支持从 0.1.14 和本地设置预览版升级。游戏已打开时请在安全时机执行 `/reload`。面板和命令已模拟验证，游戏内显示及实际效果待验证。

## 安装方式二选一

两版均为 **0.1.19**，战场说明、游戏插件、信号音和接收器相同。已装其中一版即可使用，无需重复安装。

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

两个版本共用 [0.1.19 配套程序](https://github.com/Doorham/CodexSkills-Pilot/releases/tag/wow-alterac-valley-v0.1.19)。安装 Skill 后首次要求准备或接管时，Codex 执行 Prepare，自动获取组件及校验文件。安装器只复制 Skill 的情况下，在新对话调用本 Skill 说「准备战场依赖」即可。无需另取 ZIP，也不需要旧电脑的缓存。每次启动或恢复代排都先核对背景声音并实收复活提示，奥山另查本轮接收器的 test 信号。未确认时在安全时机重载一次并复测，仍失败就报告并暂停新入队。

支持 Windows 10 22H2 或 Windows 11 x64、已安装的 `_forever_` 1.60.1 客户端，以及提供 Computer Use 和 Node 子进程的 Codex。首次准备需要访问 GitHub，缺少 .NET 8 时还需访问微软。若存在多个客户端，需明确目标目录。

- 两个游戏插件装入对应客户端的 `Interface\AddOns`。旧版已识别文件自动升级，未知修改保留。游戏已在运行时需要确认插件实际加载。
- 接收器、信号音、按键程序、源码和 Session.mjs 使用当前用户的版本目录。校验压缩包和 31 个文件的 SHA-256，缺失时优先从本机已校验包恢复。缺少 .NET 8 时从微软获取 x64 Runtime 并验证 SHA-512。
- 程序自检不发键。按键测试只适用于获准的环境，使用前确认适用游戏规则与账号风险。萨满和德鲁伊按当前角色的直接单键绑定工作，宏、组合键、第三方动作条及不同屏幕设置需另行核实。仅在前台接管期间启用，正常等待不因空闲退出，暂停和结束时关闭。

[开发日志](DEVLOG.md)
