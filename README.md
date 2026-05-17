# Focus Snap - 截图工具

Focus Snap 是一款轻量级的截图工具，允许用户随时截图而无需依赖聊天工具或其他第三方应用。

## 功能特性

- **快速截图**：使用快捷键 `Cmd/Ctrl + Shift + S` 快速启动截图
- **多种截图模式**：支持全屏、窗口、区域等多种截图模式
- **即时编辑**：内置编辑器，可直接添加标注、文字、箭头等
- **自动保存**：截图自动保存到图片文件夹
- **复制到剪贴板**：截图完成后自动复制到剪贴板
- **自定义设置**：支持快捷键、保存位置等自定义配置

## 安装和使用

### 系统要求

- Windows 10 或更高版本
- macOS 10.14 或更高版本
- Linux (Ubuntu 18.04+, Fedora 30+, Debian 10+)

### 安装步骤

1. 克隆或下载项目
2. 进入项目目录
3. 安装依赖：
   ```bash
   npm install
   ```
4. 启动应用：
   ```bash
   npm start
   ```

### 构建应用

要构建可分发的应用程序包，请运行：

```bash
npm run build
```

## 使用说明

- 启动应用后，可以通过点击主界面的“立即截图”按钮开始截图
- 或者使用全局快捷键 `Cmd/Ctrl + Shift + S` 启动截图
- 在截图界面中，拖拽鼠标选择截图区域
- 使用底部工具栏进行编辑操作
- 点击“完成”保存截图，或“取消”退出

## 项目结构

```
focus-snap/
├── main.js                 # Electron 主进程
├── renderer.js             # 主窗口渲染进程
├── screenshot.html         # 截图界面
├── screenshot.js           # 截图界面逻辑
├── index.html              # 主界面
├── settings.html           # 设置界面
├── settings.js             # 设置界面逻辑
├── package.json            # 项目配置
└── README.md               # 项目说明
```

## 技术栈

- **Electron**：跨平台桌面应用框架
- **HTML/CSS/JavaScript**：用户界面
- **Node.js**：系统交互

## 许可证

MIT License

## 贡献

欢迎提交 Issue 和 Pull Request 来改进 Focus Snap。