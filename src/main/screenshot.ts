import { BrowserWindow, desktopCapturer, screen, ipcMain } from 'electron'
import { join } from 'path'
import { execSync } from 'child_process'

let overlayWindow: BrowserWindow | null = null

/** Get visible window bounds from the system (macOS only for now) */
function getWindowBounds(): Array<{ id: number; title: string; x: number; y: number; width: number; height: number }> {
  if (process.platform !== 'darwin') return []

  try {
    // Use osascript to get all visible windows with position, size, and name
    const script = `
      tell application "System Events"
        set windowList to {}
        set visibleProcesses to every process whose visible is true
        repeat with proc in visibleProcesses
          try
            set winList to every window of proc
            repeat with w in winList
              try
                set pos to position of w
                set sz to size of w
                set winName to name of w
                set end of windowList to {id:(id of w), name:winName, x:(item 1 of pos), y:(item 2 of pos), width:(item 1 of sz), height:(item 2 of sz)}
              end try
            end repeat
          end try
        end repeat
      end tell
      return windowList
    `

    const output = execSync(`osascript -e '${script.replace(/'/g, "'\\''")}'`, {
      timeout: 2000,
      encoding: 'utf-8'
    }).trim()

    if (!output) return []

    // osascript returns a list like: {{id:123, name:"Terminal", x:0, y:0, width:800, height:600}, ...}
    // Parse it - format is: {id:N, name:"str", x:N, y:N, width:N, height:N}
    const windows: Array<{ id: number; title: string; x: number; y: number; width: number; height: number }> = []

    const items = output.split('}, {')
    for (const item of items) {
      const clean = item.replace(/[{}]/g, '')
      const m = clean.match(/id:(\d+),\s*name:"([^"]*)",\s*x:(-?\d+),\s*y:(-?\d+),\s*width:(\d+),\s*height:(\d+)/)
      if (m) {
        windows.push({
          id: parseInt(m[1]),
          title: m[2],
          x: parseInt(m[3]),
          y: parseInt(m[4]),
          width: parseInt(m[5]),
          height: parseInt(m[6])
        })
      }
    }

    // Filter out tiny or off-screen windows (likely menu extras etc.)
    const allDisplays = screen.getAllDisplays()
    const totalBounds = allDisplays.reduce(
      (acc, d) => {
        acc.x = Math.min(acc.x, d.bounds.x)
        acc.y = Math.min(acc.y, d.bounds.y)
        acc.width = Math.max(acc.width, d.bounds.x + d.bounds.width)
        acc.height = Math.max(acc.height, d.bounds.y + d.bounds.height)
        return acc
      },
      { x: 0, y: 0, width: 0, height: 0 }
    )

    return windows.filter((w) => {
      // Must be at least 100x50 to be a real window
      if (w.width < 100 || w.height < 50) return false
      // Must overlap with screen bounds
      const overlapsScreen =
        w.x + w.width > totalBounds.x &&
        w.x < totalBounds.width &&
        w.y + w.height > totalBounds.y &&
        w.y < totalBounds.height
      return overlapsScreen
    })
  } catch {
    return []
  }
}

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

    // Get window boundaries
    const windowBounds = getWindowBounds()
    console.log(`[FocusSnap] Detected ${windowBounds.length} visible windows`)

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

    // Send screenshot and window bounds to overlay
    overlayWindow.webContents.on('did-finish-load', () => {
      overlayWindow?.webContents.send('screenshot:capture', screenshotDataUrl, displays, windowBounds)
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