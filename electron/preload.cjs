const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  downloadStream: (options) => ipcRenderer.invoke('download-stream', options),
  saveFile: (options) => ipcRenderer.invoke('save-file', options),
  getVersion: () => ipcRenderer.invoke('get-version'),
  toggleFullscreen: () => ipcRenderer.invoke('toggle-fullscreen'),
  minimizeWindow: () => ipcRenderer.invoke('minimize-window'),
  closeWindow: () => ipcRenderer.invoke('close-window'),
  getFilePath: (defaultName) => ipcRenderer.invoke('get-file-path', defaultName),
  isElectron: true,
});
