# Handy-Toolbox

一个轻量、实用、持续扩展的 Windows 桌面工具箱。首期提供 **PDF 页数统计**，支持单个文件、多文件和目录递归统计。

## 功能

- 选择或拖入单个、多个 PDF 后自动统计页数。
- 支持直接拖入文件夹，并可与 PDF 文件混合拖入。
- 选择目录后递归扫描全部子目录，仅处理 `.pdf` 文件（扩展名不区分大小写）。
- 显示文件名、完整路径、页数、文件大小、状态和失败原因。
- 实时汇总 PDF 总数、成功数、失败数和总页数。
- 有限并发处理、进度展示、任务取消和失败项重试。
- 跳过符号链接；无权限目录会记录提示并继续处理其他内容。
- 支持复制单条路径和复制全部结果（制表符分隔，可直接粘贴到 Excel）。
- 文件只在本机处理，不上传、不联网、不保存 PDF 内容。

## 环境要求

- Windows 10/11 x64
- Node.js 20.16 或更高版本
- Yarn 1.22

## 开发

```powershell
yarn install
yarn dev
```

首次安装会下载 Electron 运行时。仓库中的 `.yarnrc` 和 `.npmrc` 配置了国内镜像；如需使用其他源，可以自行调整这两个文件。

## 检查与构建

```powershell
yarn format:check
yarn lint
yarn test
yarn build
```

构建后的应用入口为 `dist/main/index.js`，完整前端资源位于 `dist/renderer/`。

## Windows 发布

```powershell
# 安装版
yarn dist:win:installer

# 免安装版
yarn dist:win:portable

# 同时生成两种版本
yarn dist:win
```

发布产物输出到 `release/`：

- `Handy-Toolbox-Setup-1.0.0.exe`：NSIS 安装程序，可选择安装目录、创建桌面和开始菜单快捷方式。
- `Handy-Toolbox-Portable-1.0.0.exe`：免安装可执行文件，无需预先安装 Node.js 或额外运行时。

应用日志保存在 Electron 的系统用户数据目录：`%APPDATA%\Handy-Toolbox\handy-toolbox.log`。卸载应用默认不会删除该目录。

## 架构

```text
src/main/       Electron 主进程、受限文件访问、目录扫描和任务调度
src/preload/    仅暴露白名单 IPC 的安全桥接层
src/renderer/   React 界面、工具注册表和独立工具模块
src/shared/     主进程与预加载层共享的 IPC 通道
test/           目录扫描、PDF 解析和错误映射测试
assets/icons/   可编辑 SVG、256px PNG 和多尺寸 Windows ICO
```

渲染进程不直接访问 Node.js 或文件系统。PDF.js 运行在独立 Worker 中，默认最多并发处理 2 个文件。新增工具时，在 `src/renderer/tools/` 下建立独立模块，并登记到 `src/renderer/registry/index.js`。

## 已知限制

- 受密码保护的 PDF 当前提示无法读取，不提供密码输入。
- 不保留扫描历史，重新启动后界面为空。
- 免安装版同样将日志写入系统用户数据目录，不采用数据随应用目录移动的便携模式。

## 图标资源

应用图标位于 `assets/icons/`：

- `icon.svg`：可编辑矢量源文件。
- `icon.png`：256×256 应用窗口图标。
- `icon.ico`：Windows 可执行文件、安装包和快捷方式图标，内含 16、24、32、48、64、128、256px 多个尺寸。

修改 `icon.svg` 后，可用以下命令重新生成并校验位图资源：

```powershell
yarn icons:generate
yarn icons:verify
```
