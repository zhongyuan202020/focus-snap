import { BrowserWindow, desktopCapturer, screen, ipcMain } from 'electron'
import { join } from 'path'

let overlayWindow: BrowserWindow | null = null

export async function startScreenshot(mainWindow: BrowserWindow | null): Promise<void> {
  try {
    // Hide the main window
    mainWindow?.hide()

    // Capture full screen
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: {
        width: screen.getPrimaryDisplay().size.width * 2,
        height: screen.getPrimaryDisplay().size.height * 2
      }
    })

    if (sources.length === 0) {
      mainWindow?.show()
      return
    }

    const source = sources[0]
    const screenshotDataUrl = source.thumbnail.toDataURL()

    // Create overlay window
    const displays = screen.getAllDisplays()
    const bounds = displays.reduce(
      (acc, display) => {
        const { x, y, width, height } = display.bounds
        acc.x = Math.min(acc.x, x)
        acc.y = Math.min(acc.y, y)
        acc.width = Math.max(acc.width, x + width)
        acc.height = Math.max(acc.height, y + height)
        return acc
      },
      { x: 0, y: 0, width: 0, height: 0 }
    )

    overlayWindow = new BrowserWindow({
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      frame: false,
      transparent: true,
      resizable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      fullscreen: false,
      type: 'toolbar',
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        sandbox: false,
        contextIsolation: true,
        nodeIntegration: false
      }
    })

    // Send screenshot to overlay
    overlayWindow.webContents.on('did-finish-load', () => {
      overlayWindow?.webContents.send('screenshot:capture', screenshotDataUrl, displays)
    })

    // In dev mode
    if (process.env.ELECTRON_RENDERER_URL) {
      overlayWindow.loadURL(`${process.env.ELECTRON_RENDERER_URL}#/overlay`)
    } else {
      overlayWindow.loadFile(join(__dirname, '../renderer/index.html'), {
        hash: '/overlay'
      })
    }
  } catch (error) {
    console.error('Screenshot failed:', error)
    mainWindow?.show()
  }
}

// Handle overlay close
ipcMain.on('screenshot:cancel', () => {
  closeOverlay()
})

ipcMain.handle('screenshot:closeOverlay', () => {
  closeOverlay()
  return true
})

function closeOverlay(): void {
  if (overlayWindow) {
    overlayWindow.close()
    overlayWindow = null
  }
}