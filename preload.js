const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  runGenerator: (folderPath) => ipcRenderer.send('run-generator', folderPath),
  onLog: (callback) => ipcRenderer.on('log', (_, msg) => callback(msg)),
  selectFolder: () => ipcRenderer.invoke('select-folder')
});
