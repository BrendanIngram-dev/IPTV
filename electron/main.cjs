const { app, BrowserWindow, ipcMain, dialog, net } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    fullscreen: true,
    frame: true,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  const isDev = process.argv.includes('--dev');
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => { mainWindow = null; });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (mainWindow === null) createWindow();
});

ipcMain.handle('download-stream', async (event, { url, filename }) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: filename || 'stream.ts',
    filters: [
      { name: 'All Files', extensions: ['*'] },
      { name: 'Video', extensions: ['mp4', 'ts', 'm3u8', 'mkv'] },
      { name: 'Playlist', extensions: ['m3u8', 'm3u'] },
    ],
  });

  if (result.canceled || !result.filePath) return { success: false, reason: 'canceled' };

  try {
    const response = await net.fetch(url);
    const buffer = await response.arrayBuffer();
    fs.writeFileSync(result.filePath, Buffer.from(buffer));
    return { success: true, path: result.filePath };
  } catch (err) {
    return { success: false, reason: err.message };
  }
});

ipcMain.handle('save-file', async (event, { content, defaultName }) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: defaultName || 'streamos_export.txt',
    filters: [{ name: 'All Files', extensions: ['*'] }],
  });

  if (result.canceled || !result.filePath) return { success: false, reason: 'canceled' };

  try {
    fs.writeFileSync(result.filePath, content, 'utf-8');
    return { success: true, path: result.filePath };
  } catch (err) {
    return { success: false, reason: err.message };
  }
});

ipcMain.handle('get-version', () => app.getVersion());

ipcMain.handle('toggle-fullscreen', () => {
  if (mainWindow) {
    mainWindow.setFullscreen(!mainWindow.isFullScreen());
  }
});

ipcMain.handle('minimize-window', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.handle('close-window', () => {
  if (mainWindow) mainWindow.close();
});

ipcMain.handle('get-file-path', async (event, defaultName) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: defaultName || 'stream.m3u8',
    filters: [{ name: 'Stream URL', extensions: ['m3u8', 'm3u'] }],
  });
  if (result.canceled || !result.filePath) return null;
  return result.filePath;
});
