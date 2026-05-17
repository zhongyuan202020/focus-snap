const { app, BrowserWindow, globalShortcut, ipcMain, screen } = require('electron');
const path = require('path');

// 保持对窗口对象的全局引用，如果不这样做，当JavaScript对象被垃圾回收时，窗口将自动关闭。
let mainWindow;
let screenshotWindow;

function createWindow() {
  // 创建浏览器窗口
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    },
    resizable: false,
    icon: path.join(__dirname, 'assets/icon.png') // 如果有图标的话
  });

  // 加载index.html文件
  mainWindow.loadFile('index.html');

  // 打开开发者工具
  // mainWindow.webContents.openDevTools();

  // 当窗口关闭时的回调函数
  mainWindow.on('closed', function () {
    mainWindow = null;
  });
}

// 当Electron完成初始化并准备好创建浏览器窗口时调用此方法
app.whenReady().then(() => {
  createWindow();

  // 注册全局快捷键
  registerGlobalShortcuts();

  // 当所有窗口都关闭后退出应用（macOS除外）
  app.on('window-all-closed', function () {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

// 注册全局快捷键
function registerGlobalShortcuts() {
  // 截图快捷键: Cmd/Ctrl + Shift + S
  const ret = globalShortcut.register('CommandOrControl+Shift+S', () => {
    captureScreenshot();
  });

  if (!ret) {
    console.log('截图快捷键注册失败');
  } else {
    console.log('截图快捷键已注册: CommandOrControl+Shift+S');
  }
}

// 截图功能
function captureScreenshot() {
  // 获取屏幕信息
  const displays = screen.getAllDisplays();
  const primaryDisplay = displays[0];
  const { width, height } = primaryDisplay.size;

  // 创建截图窗口
  screenshotWindow = new BrowserWindow({
    width: width,
    height: height,
    x: primaryDisplay.bounds.x,
    y: primaryDisplay.bounds.y,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    resizable: false,
    movable: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });

  // 加载截图页面
  screenshotWindow.loadFile('screenshot.html');

  // 全屏显示截图窗口
  screenshotWindow.setFullScreen(true);

  // 开发时打开开发者工具
  // screenshotWindow.webContents.openDevTools();

  // 当截图窗口关闭时清理引用
  screenshotWindow.on('closed', () => {
    screenshotWindow = null;
  });
}

// 处理渲染进程发送的截图请求
ipcMain.on('trigger-screenshot', () => {
  captureScreenshot();
});

// 处理截图完成事件
ipcMain.on('screenshot-complete', async (event, dataUrl) => {
  try {
    // 将dataURL转换为Buffer
    const base64Data = dataUrl.replace(/^data:image\/png;base64,/, '');
    const imageBuffer = Buffer.from(base64Data, 'base64');
    
    // 保存截图到文件
    const fs = require('fs');
    const path = require('path');
    const os = require('os');
    
    const screenshotsDir = path.join(os.homedir(), 'Pictures', 'FocusSnap');
    if (!fs.existsSync(screenshotsDir)) {
      fs.mkdirSync(screenshotsDir, { recursive: true });
    }
    
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `screenshot-${timestamp}.png`;
    const filepath = path.join(screenshotsDir, filename);
    
    fs.writeFileSync(filepath, imageBuffer);
    
    // 将截图复制到剪贴板
    const nativeImage = require('electron').nativeImage;
    const image = nativeImage.createFromBuffer(imageBuffer);
    require('electron').clipboard.writeImage(image);
    
    console.log(`截图已保存至: ${filepath}`);
    console.log('截图已复制到剪贴板');
    
    // 显示通知
    if (require('electron').Notification.isSupported()) {
      const notification = new require('electron').Notification({
        title: '截图已保存',
        body: `截图已保存至 ${screenshotsDir} 文件夹`
      });
      notification.show();
    }
    
  } catch (error) {
    console.error('处理截图时出错:', error);
  }
  
  // 关闭截图窗口
  if (screenshotWindow) {
    screenshotWindow.close();
  }
});

// 退出应用时注销所有快捷键
app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});
