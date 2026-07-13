# Codex 会话导航 Windows 维护说明

## 当前覆盖的目标

- 本地 Visual Studio Code 中的 Codex 扩展
- 本地 Cursor 中的 Codex 扩展
- 本地 Antigravity IDE 中的 Codex 扩展
- 本地 Antigravity 2 中的 Codex 扩展
- Windows 本地 Codex 桌面端

## 对外分发形态

当前仓库已经整理成适合直接放到 GitHub 的 Windows 成品仓库，核心入口如下：

- `install.ps1`
  - 默认自动探测本机支持的目标并安装
  - 支持 `-Targets` 精确选择
- `status.ps1`
  - 查看当前检测到的 IDE、Codex 扩展和桌面镜像状态
- `uninstall.ps1`
  - 移除已安装的 helper 扩展
- `scripts/package-release.ps1`
  - 生成适合上传到 GitHub Release 的 zip 包

## 安装逻辑

### IDE 宿主

安装器不依赖各家 IDE 自带的 CLI。主流程是：

1. 解包仓库中的 `codex-user-message-navigation-enabler.vsix`
2. 将 helper 扩展直接复制到对应 IDE 的扩展目录
3. 如果系统存在 `node`
   - 立即执行 IDE 内 Codex 资源补丁
4. 如果系统没有 `node`
   - 先完成 helper 安装
   - 等下次打开任一已安装 IDE 时，由 helper 自动完成补丁

### 桌面端

Windows Codex 桌面端的处理流程是：

1. 用 `Get-AppxPackage OpenAI.Codex` 定位当前正式安装版本
2. 同步到可写镜像目录：
   - `LOCALAPPDATA\codex-plusplus\store-apps\OpenAI.Codex_<version>\app`
3. 更新 launcher：
   - `LOCALAPPDATA\Microsoft\WindowsApps\codex-plusplus-codex.cmd`
   - 兼容入口：`LOCALAPPDATA\codex-plusplus\codex-plusplus-codex.cmd`
4. 更新已有的 Codex++ 任务栏和开始菜单快捷方式，使其直接指向镜像中的 `ChatGPT.exe`
5. 如果系统存在 `node`
   - 立即对镜像里的 `app.asar` 打补丁
6. 如果系统没有 `node`
   - 仍然会先准备好镜像和 launcher
   - 后续由 helper 扩展在 IDE 启动时补上桌面端补丁

## 自动维护机制

helper 扩展启动后会持续做这些事情：

- 检查当前宿主里的 `openai.chatgpt` 扩展是否需要重新打补丁
- 检查 Windows Codex 桌面端是否被更新覆盖
- 监听扩展变化
- 每 5 分钟轮询一次，兜住静默更新
- 遇到兼容的新版本时自动重新打补丁
- 遇到未知结构时拒绝修改并报告 `unknown`

## 备份与恢复

### 安装器即时补丁的备份目录

- IDE 备份：
  - `LOCALAPPDATA\codex-user-message-navigation-enabler\host-backups`
- 桌面端备份：
  - `LOCALAPPDATA\codex-user-message-navigation-enabler\desktop-backups`

### helper 扩展运行时的备份目录

由 VS Code 系列宿主自己的 global storage 管理。

## 当前限制

- 当前只支持 Windows
- `uninstall.ps1` 目前只会移除 IDE helper 扩展
- `uninstall.ps1` 不会自动恢复已经打过补丁的桌面端 `app.asar`
- 即时补丁依赖 `node`
- 没有 `node` 时安装器仍可用，但即时补丁会退化为“安装后等待 helper 启动自修复”

## 常用命令

默认安装到所有检测到的目标：

```powershell
.\install.ps1
```

只安装到指定目标：

```powershell
.\install.ps1 -Targets vscode,desktop
```

查看状态：

```powershell
.\status.ps1
```

移除 helper：

```powershell
.\uninstall.ps1
```

重新打包 VSIX：

```powershell
npm run package:vsix
```

生成 GitHub Release zip：

```powershell
npm run package:release
```
