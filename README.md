# Doorham Skills 试用

「魔兽世界奥山协助」**0.1.5** 支持在 Windows 上协助奥特兰克山谷、暗矛群岛、战歌峡谷和阿拉希盆地代排及场内操作。奥山可用安装包内的 AlteracState 和本地接收器识别队列与赛果。其他战场从游戏画面核对队列、赛况和路线，可选用游戏内的复活提示。

## 安装

### Codex 工具箱

在工具箱「插件中心」安装「Skill 中心」，然后到「本机」打开，选择「魔兽世界奥山协助 → 安装 Skill」。新版 [CodexTools 0.32.33](https://github.com/Doorham/CodexPlugins/releases/tag/toolbox-v0.32.33) 已移除旧内置页。点击「检查更新」可以查看版本；出现「更新 Skill」后点击才会更新。目标机器需要 Codex、Git for Windows 和可用的 GitHub 网络。

### Codex 原生命令

在能访问 GitHub 的 Windows 电脑打开 PowerShell。公开仓库可直接读取。

```powershell
codex plugin marketplace add https://github.com/Doorham/CodexSkills-Pilot.git
codex plugin add wow-alterac-valley@doorham-skills-pilot
```

添加目录后，也可在 Codex 桌面端的插件页打开「Doorham Skills 试用」，安装「魔兽世界奥山协助」。新开聊天，在 Skill 选择器中搜「魔兽世界奥山协助」；完整调用名为 `$wow-alterac-valley:wow-alterac-valley`。

## 更新

```powershell
codex plugin marketplace upgrade doorham-skills-pilot
codex plugin list --marketplace doorham-skills-pilot
```

已安装版本显示在列表中。如果当前客户端刷新目录后仍显示旧版，再执行一次安装命令并核对版本。

## 首次准备

需要 Windows 上可操作游戏窗口的 Computer Use。AlteracState 支持 Windows x64 的魔兽世界 `_forever_` 客户端 1.60.1（接口 16001）。自动定位失败时，可提供实际包含 `Wow.exe` 的 `_forever_` 目录。

- **奥山信号监听**可要求 Skill 准备游戏插件和接收器。接收器使用 .NET 8 Runtime，缺失时由准备脚本从微软安装到当前用户目录。在游戏中加载插件后，启动监听并输入 `/avstate test`，确认收到 `state=test`。
- **其他战场**可从游戏画面直接开始。需要本地复活提示时，只安装 AlteracState，加载后用 `/avstate test-revived` 核对本地提示音和文字。

阿拉希真实复活提示在拆分前的本机版本通过实战确认。0.1.5 的安装升级与事件逻辑已在本机隔离环境验证，更新后的游戏内音频回环和异地电脑尚未实测。见 [开发日志](DEVLOG.md)。
