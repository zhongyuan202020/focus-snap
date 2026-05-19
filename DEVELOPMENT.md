# Focus Snap 开发规范

## 1. 技术栈

| 层 | 技术 |
|----|------|
| 框架 | Electron |
| 构建 | electron-vite |
| 包管理 | pnpm |
| 渲染层 | React 18 + TypeScript |
| 状态管理 | React Context + useReducer（轻量场景，无需外部库） |
| 样式 | Tailwind CSS |
| 持久化 | electron-store（设置存储） |
| 打包 | electron-builder（输出 exe / dmg） |

---

## 2. 目录结构

```
src/
├── main/                    # Electron 主进程
│   ├── index.ts             # 入口：创建窗口、注册 IPC、启动托盘
│   ├── ipc.ts               # IPC 处理器注册（ipcMain.handle）
│   ├── screenshot.ts        # 屏幕捕获 + 剪贴板写入 + 文件保存
│   ├── shortcut.ts          # 全局快捷键注册 + 冲突检测
│   ├── tray.ts              # 系统托盘（菜单：设置 | 退出）
│   └── store.ts             # electron-store 封装（快捷键/自启/路径）
│
├── preload/
│   └── index.ts             # contextBridge — 唯一 IPC 出口
│
├── renderer/                # React 前端
│   ├── index.html
│   └── src/
│       ├── main.tsx         # React 入口
│       ├── App.tsx          # 路由：遮罩窗口 / 设置窗口
│       ├── components/
│       │   ├── Overlay.tsx         # 全屏遮罩（截图背景 + 暗色蒙层）
│       │   ├── SelectionArea.tsx    # 选区交互（拖拽/调整/移动）
│       │   ├── CanvasEditor.tsx     # Canvas 标注绘制引擎
│       │   ├── Toolbar.tsx          # 浮动工具栏
│       │   ├── ToolSettings.tsx     # 颜色选择器 + 粗细滑块
│       │   └── SettingsPanel.tsx    # 设置面板（快捷键/开机自启/路径）
│       ├── hooks/
│       │   ├── useCanvas.ts        # Canvas 绘制逻辑
│       │   ├── useSelection.ts     # 选区状态管理
│       │   └── useHistory.ts       # 撤销/重做栈
│       ├── types/
│       │   └── index.ts            # 共享类型定义
│       ├── utils/
│       │   └── constants.ts        # 常量（默认颜色/粗细/快捷键）
│       └── styles/
│           └── index.css           # 全局样式
│
├── shared/                  # 主进程 + 渲染进程共享类型
│   └── types.ts             # IPC 通道名、消息类型

├── electron-builder.yml     # 打包配置
├── electron.vite.config.ts  # electron-vite 配置
├── tsconfig.json
├── tsconfig.node.json
├── tsconfig.web.json
└── package.json
```

### 目录原则

- **main/** — 不引入 React / DOM 相关代码
- **renderer/** — 不引入 Node.js API（通过 contextBridge 通信）
- **shared/** — 仅类型定义，无运行时逻辑
- 每个组件一个文件，文件名 = 组件名（PascalCase）

---

## 3. 命名规范

| 类别 | 规范 | 示例 |
|------|------|------|
| 组件文件 | PascalCase | `SelectionArea.tsx` |
| 组件函数 | PascalCase | `function SelectionArea()` |
| Hook 文件 | camelCase, 前缀 `use` | `useCanvas.ts` |
| Hook 函数 | camelCase, 前缀 `use` | `useCanvas()` |
| 普通函数 | camelCase | `captureScreen()` |
| 类型/接口 | PascalCase | `Annotation`, `SelectionRect` |
| 枚举 | PascalCase | `ToolType` |
| IPC 通道 | 点分隔小写 | `screenshot:capture`, `settings:save` |
| 常量 | UPPER_SNAKE | `DEFAULT_SHORTCUT`, `MAX_BRUSH_SIZE` |
| CSS 类名 | kebab-case | `.toolbar-button` |

---

## 4. IPC 通信规范

### 4.1 安全原则

```
渲染进程                      preload                        主进程
─────────                    ──────                        ──────
window.electronAPI           contextBridge                  ipcMain
     │                          │                              │
     │──── invoke ──────────►  ipcRenderer.invoke  ──────►   handle
     │◄──── result ──────────      ◄── response  ◄────────   return
     │
     │──── onEvent ──────────►  ipcRenderer.on     ──────►   send
```

- 禁止 `nodeIntegration: true`
- 禁止 `contextIsolation: false`
- 所有 API 通过 contextBridge 白名单暴露
- 禁止在渲染进程直接使用 `require` / `import` Node 模块

### 4.2 IPC 通道定义

所有通道名在 `shared/types.ts` 中集中定义：

```typescript
export const IPC_CHANNELS = {
  // 截图
  CAPTURE: 'screenshot:capture',
  SAVE_TO_CLIPBOARD: 'screenshot:save-to-clipboard',
  SAVE_TO_FILE: 'screenshot:save-to-file',
  
  // 设置
  GET_SETTINGS: 'settings:get',
  SAVE_SETTINGS: 'settings:save',
  CHECK_SHORTCUT_CONFLICT: 'shortcut:check-conflict',
  
  // 窗口
  CLOSE_OVERLAY: 'window:close-overlay',
  OPEN_SETTINGS: 'window:open-settings',
  
  // 应用
  SET_AUTO_LAUNCH: 'app:set-auto-launch',
  QUIT_APP: 'app:quit',
} as const;
```

### 4.3 IPC 处理器规范

- 每个 handler 包裹 try-catch，失败返回 `{ success: false, error: string }`
- 成功返回 `{ success: true, data: T }`
- 参数和返回值必须有完整类型定义

---

## 5. Canvas 引擎规范

### 5.1 分层结构

```
┌─────────────────────────────┐
│  截图背景层 (Image)          │  ← 不可变
├─────────────────────────────┤
│  暗色遮罩层 (dimming)        │  ← 选区镂空
├─────────────────────────────┤
│  选区层 (Selection)          │  ← 交互绘制
├─────────────────────────────┤
│  标注层 (Annotations)        │  ← 用户绘制
├─────────────────────────────┤
│  UI 层 (尺寸/光标/工具提示)   │  ← 不写入最终结果
└─────────────────────────────┘
```

### 5.2 标注数据结构

```typescript
interface Annotation {
  id: string;
  type: 'rectangle' | 'ellipse' | 'arrow' | 'freehand' | 'text' | 'mosaic' | 'blur';
  color: string;
  thickness: number;
  points: Point[];          // 路径点/坐标
  text?: string;            // 文字内容（仅 text 类型）
  opacity?: number;         // 透明度
  createdAt: number;
}

interface HistoryStack {
  past: Annotation[][];     // 每次操作是一个完整快照
  present: Annotation[];
  future: Annotation[][];
}
```

### 5.3 渲染性能

- 标注层使用 **双缓冲**：离屏 Canvas + 显示 Canvas
- 每次绘制操作后 → 渲染到离屏 Canvas → 一次 `drawImage` 同步到显示 Canvas
- 马赛克/模糊在原始截图像素上实时计算，不叠加多次处理
- 选区拖拽过程中不重绘标注，仅重绘选区边框 + 尺寸信息

---

## 6. 组件职责边界

| 组件 | 职责 | 不负责 |
|------|------|--------|
| `Overlay` | 全屏遮罩窗口、背景截图渲染、暗色蒙层 | 选区逻辑、标注绘制 |
| `SelectionArea` | 鼠标事件（拖拽/调整/移动）→ 输出选区 Rect | 工具栏、标注渲染 |
| `CanvasEditor` | 管理 Canvas 图层、执行绘制操作、撤销/重做 | 选区交互、UI 布局 |
| `Toolbar` | 工具切换、触发生成 Annotation | 具体绘制逻辑 |
| `ToolSettings` | 颜色选择器、粗细滑块 → 更新工具参数 | 绘制逻辑 |
| `SettingsPanel` | 快捷键输入、开机自启、路径选择 | 截图流程 |

### 数据流向

```
App
├── Overlay
│   ├── SelectionArea ──── 选区 rect ──► CanvasEditor
│   ├── CanvasEditor ──── Canvas DOM ──► 用户可见
│   ├── Toolbar ────────── 当前工具 ───► CanvasEditor
│   └── ToolSettings ───── 颜色/粗细 ──► Toolbar → CanvasEditor
└── SettingsPanel ──────── electron-store ──► 主进程
```

---

## 7. 状态管理

项目规模不大，使用 React Context + useReducer 即可，不引入 Zustand / Redux。

### Context 划分

```typescript
// 编辑状态（遮罩窗口内）
EditorContext {
  tool: ToolType;
  color: string;
  thickness: number;
  annotations: Annotation[];
  history: HistoryStack;
  selection: Rect | null;
}

// 设置状态（设置面板）
SettingsContext {
  shortcut: string;
  autoLaunch: boolean;
  savePath: string;
}
```

---

## 8. 错误处理

### 8.1 主进程 IPC

```typescript
// 统一返回格式
type IpcResult<T> = 
  | { success: true; data: T }
  | { success: false; error: string };

// 所有 handler 遵循此格式
ipcMain.handle('screenshot:capture', async (): Promise<IpcResult<Buffer>> => {
  try {
    const image = await captureScreen();
    return { success: true, data: image };
  } catch (err) {
    return { success: false, error: `截图失败: ${err.message}` };
  }
});
```

### 8.2 渲染进程

- 所有 contextBridge API 调用检查 `result.success`
- 失败时在 UI 显示 toast / 错误提示
- Canvas 绘制异常捕获，不阻塞后续操作

### 8.3 权限错误

- **macOS 屏幕录制权限**：检测 `systemPreferences.getMediaAccessStatus('screen')` → 未授权则弹窗引导用户到系统偏好设置
- **剪贴板写入失败**：降级为文件保存提示

---

## 9. 性能基线

| 指标 | 目标 | 检查方式 |
|------|------|----------|
| 快捷键按下 → 遮罩可见 | ≤ 200ms | 手动计时 / performance.now |
| Canvas 绘制帧率 | ≥ 30fps | Chrome DevTools Performance |
| 选区拖拽响应 | 无卡顿 | 目测 |
| 运行时内存 | ≤ 200MB | 任务管理器 / Activity Monitor |
| 安装包体积 | ≤ 100MB | electron-builder 产物 |

---

## 10. Git 工作流

```
简短但清晰的项目
├── main        ← 稳定版本
├── dev         ← 日常开发
├── feat/xxx    ← 功能分支
└── fix/xxx     ← 修复分支
```

- 提交信息格式：`[模块] 做了什么`
  - `[main] 注册全局快捷键 + 冲突检测`
  - `[renderer] 实现选区拖拽交互`
  - `[fix] macOS 屏幕录制权限检测遗漏`
- 功能开发在 `feat/` 分支，完成后合并到 `dev`
- PRD 和开发规范变更直接提交到 `dev`

---

## 11. 实现顺序

按功能依赖关系编排：

```
Phase 1: 项目初始化 + 主进程骨架
  快捷键注册 → 全屏截图 → 剪贴板 → 托盘

Phase 2: 遮罩窗口 + 选区交互
  Overlay → SelectionArea → 暗色蒙层 + 镂空效果

Phase 3: Canvas 编辑引擎
  CanvasEditor → 标注数据结构 → 撤销/重做栈

Phase 4: 标注工具
  矩形 → 圆形 → 箭头 → 涂鸦 → 文字 → 马赛克 → 模糊

Phase 5: 工具栏 + 工具设置
  Toolbar → ToolSettings → 颜色/粗细切换

Phase 6: 确认/取消/保存流程
  剪贴板输出 → 保存对话框 → 完整流程串联

Phase 7: 设置面板
  快捷键设置 → 冲突检测 → 开机自启 → 保存路径

Phase 8: 打包
  electron-builder → exe + dmg
```

---

## 12. TypeScript 配置

```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "exactOptionalPropertyTypes": true,
    "forceConsistentCasingInFileNames": true
  }
}
```
