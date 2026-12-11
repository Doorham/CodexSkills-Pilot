# Doorham Skills 试用

通过 GitHub 发布的 Codex 插件目录。首个插件「魔兽世界奥山协助」用于在 Windows 上读取奥特兰克山谷的队列、进场与结算状态，并按当前任务授权协助场内操作。当前 Skill 版本为 **0.1.4**。暗矛群岛和战歌峡谷也可按游戏画面核对队列、赛况和路线。安装包自带 AlteracState、信号音和本地接收器。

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

1. 游戏环境需要 Windows x64、包含 `Wow.exe` 的魔兽世界 `_forever_` 客户端 1.60.1（接口 16001），以及可操作游戏窗口的 Computer Use。接收器使用 .NET 8 Runtime，缺失时由准备脚本从微软下载到当前用户目录。
2. 在 Codex 选中 Skill，要求先准备游戏插件和接收器。自动定位失败时，提供实际包含 `Wow.exe` 的 `_forever_` 目录。人与游戏都不在测试机上时，安装 Skill 后可先停在这一步。
3. 游戏内确认 AlteracState 已加载，启动本地监听后输入 `/avstate test`。确认接收器报 `state=test` 后再开始正式任务。

本机已验证 Codex 安装和更新、模拟游戏目录的首次和重复准备、缺少系统 .NET 时的补装，以及随包状态音的解码。游戏实况、现场音频回环和实际异地电脑仍待验证。见 [开发日志](DEVLOG.md)。
