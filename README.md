# Doorham Skills 试用

奥特兰克山谷协助。安装包带 AlteracState 游戏插件、信号音和 Windows x64 接收器。GitHub 私有仓库的读取权限由 GitHub 管理，目标电脑的 Git 需要能访问仓库。

## 安装

```powershell
codex plugin marketplace add https://github.com/Doorham/CodexSkills-Pilot.git
codex plugin add wow-alterac-valley@doorham-skills-pilot
codex plugin list --marketplace doorham-skills-pilot
```

也可添加目录后在 Codex 桌面端的插件页选择「Doorham Skills 试用」，安装「魔兽世界奥山协助」。新开 Codex 聊天，在 Skill 选择器中搜索「魔兽世界奥山协助」，或在聊天里输入 `$wow-alterac-valley:wow-alterac-valley`。

## 更新

```powershell
codex plugin marketplace upgrade doorham-skills-pilot
codex plugin list --marketplace doorham-skills-pilot
```

如果刷新后已安装版本仍旧，再运行一次 `codex plugin add wow-alterac-valley@doorham-skills-pilot`，并核对已安装版本。

## 首次启动

1. 使用 Windows x64、魔兽世界 `_forever_` 客户端 1.60.1（接口 16001）及可用的 Computer Use。运行组件使用 .NET 8 Runtime，若缺失，准备脚本会从微软下载到当前用户目录。
2. 让 Codex 先按 Skill 做首次准备。自动识别失败时，把实际包含 `Wow.exe` 的 `_forever_` 目录交给 Codex。已装的 AlteracState 有冲突时先保留现有插件。
3. 在游戏中确认 AlteracState 已加载，启动监听并输入 `/avstate test`，收到 `state=test` 后再决定是否开始正式任务。
