# Codex 桌面端侧边栏补丁安装指南

这份说明给另一台 Windows 机器上的 Codex 阅读和执行用。目标只包含 **Codex 桌面端**，暂时不要安装 VS Code、Cursor、Antigravity 或 Remote SSH 里的 Codex 插件补丁。

## 目标效果

安装后，Codex 桌面端的长会话右侧会出现一个窄导航条：

- 点击小箭头展开用户消息列表。
- 展开时，列表会自动定位到当前滚动位置附近的用户消息。
- 当前附近的用户消息会高亮。
- 点击某条用户消息预览，会跳转到会话中的对应位置。
- 在列表内部滚动或移动鼠标，不应自动关闭列表。
- 只有点击导航列表外部区域或按 `Escape` 才收起。

## 前置条件

在目标机器上需要：

- Windows
- 已安装 Codex 桌面端
- PowerShell
- Node.js，可以在 PowerShell 中运行 `node --version`
- 能访问这个 GitHub 仓库

检查 Node.js：

```powershell
node --version
```

如果没有 Node.js，先安装 Node.js LTS。

## 获取仓库

如果目标机器配置了 GitHub SSH：

```powershell
git clone git@github.com:liuxin2560/codex-user-message-navigation-enabler.git
cd codex-user-message-navigation-enabler
```

如果没有 SSH，就使用 GitHub 页面上的 HTTPS 地址克隆，或者下载 zip 后解压。

## 只安装 Codex 桌面端补丁

在仓库根目录运行：

```powershell
.\install.ps1 -Targets desktop -RemoteHosts none
```

这条命令的含义：

- `-Targets desktop`：只处理 Codex 桌面端。
- `-RemoteHosts none`：不连接任何远程服务器。
- 不会安装 VS Code、Cursor、Antigravity 等 IDE 插件补丁。

安装脚本会：

1. 检测当前 Windows 上安装的 Codex 桌面端。
2. 把桌面端程序镜像到：

```text
%LOCALAPPDATA%\codex-plusplus\store-apps
```

3. 在镜像里的 `app.asar` 上应用侧边栏补丁。
4. 生成启动脚本：

```text
%LOCALAPPDATA%\Microsoft\WindowsApps\codex-plusplus-codex.cmd
```

同时会保留兼容启动脚本 `%LOCALAPPDATA%\codex-plusplus\codex-plusplus-codex.cmd`，并更新已有的 Codex++ 任务栏和开始菜单快捷方式，使它们指向当前版本镜像中的 `ChatGPT.exe`。

## 启动方式

完全退出 Codex 桌面端后，用这个启动脚本打开：

```powershell
& "$env:LOCALAPPDATA\Microsoft\WindowsApps\codex-plusplus-codex.cmd"
```

如果桌面端已经打开，必须完全退出再重新打开。已经运行中的 Codex 进程不会自动加载刚写入磁盘的新前端代码。

## 检查状态

运行：

```powershell
.\status.ps1 -RemoteHosts none
```

重点看输出里的 `Codex Desktop` 部分，应该能看到：

- Codex 桌面端版本
- 镜像目录
- `app.asar` 路径
- 启动脚本路径

如果安装阶段提示 `patched-now`，说明补丁已经立即写入镜像包。

## 常见问题

### 安装后没有看到侧边栏

先确认是通过这个脚本启动的：

```powershell
& "$env:LOCALAPPDATA\Microsoft\WindowsApps\codex-plusplus-codex.cmd"
```

然后完全退出所有 Codex 桌面端进程，再重新打开。

### 提示 unknown 或 unsafe state

这表示 Codex 桌面端内部前端包结构和当前安全规则不匹配。不要强行修改 `app.asar`。需要回到这个仓库更新补丁规则。

### Codex 更新后功能消失

重新运行：

```powershell
.\install.ps1 -Targets desktop -RemoteHosts none
```

如果新版本结构兼容，脚本会重新应用补丁。如果结构不兼容，脚本会拒绝修改并报告原因。

## 回滚

最简单的桌面端回滚方式：

1. 完全退出 Codex 桌面端。
2. 删除：

```text
%LOCALAPPDATA%\codex-plusplus\store-apps
%LOCALAPPDATA%\Microsoft\WindowsApps\codex-plusplus-codex.cmd
%LOCALAPPDATA%\codex-plusplus\codex-plusplus-codex.cmd
```

3. 从系统开始菜单或官方入口正常启动 Codex 桌面端。

补丁备份和记录在：

```text
%LOCALAPPDATA%\codex-user-message-navigation-enabler\desktop-backups
```

## 给执行安装的 Codex 的注意事项

- 不要运行默认 `.\install.ps1`，默认会尝试处理 IDE 和远程主机。
- 本任务只运行：

```powershell
.\install.ps1 -Targets desktop -RemoteHosts none
```

- 不要手动编辑未知版本的 `app.asar`。
- 如果脚本报告结构不匹配，把错误输出记录下来，停止安装。
