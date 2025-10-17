const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const isDev = !app.isPackaged;
const generateThumbsAndZips = require('./generate-thumbs.js');

function createWindow() {
  const win = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    }
  });

  if (isDev) {
    win.loadURL('http://localhost:3000');
  } else {
    win.loadFile(path.join(__dirname, 'thumbs-zips-generator/build/index.html'));
  }
}

app.whenReady().then(createWindow);

ipcMain.handle('select-folder', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openDirectory']
  });

  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }

  return result.filePaths[0];
});

ipcMain.on('run-generator', async (event, folderPath) => {
  try {
    await generateThumbsAndZips(folderPath, (msg) => {
      event.sender.send('log', msg);
    });
  } catch (err) {
    event.sender.send('log', '❌ Unexpected error: ' + err.message);
  }
});
