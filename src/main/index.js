const { app, session } = require('electron');
const { createMainWindow } = require('./windows/create-main-window');
const { registerIpc } = require('./ipc/register-ipc');

let mainWindow = null;
let ipcRegistration = null;

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
}

function getMainWindow() {
  return mainWindow;
}

app.setAppUserModelId('com.handytoolbox.desktop');

app.on('second-instance', () => {
  if (!mainWindow) {
    return;
  }
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.focus();
});

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false);
  });

  ipcRegistration = registerIpc({ getMainWindow });
  mainWindow = createMainWindow();

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  app.on('activate', () => {
    if (!mainWindow) {
      mainWindow = createMainWindow();
    }
  });
});

app.on('before-quit', () => {
  ipcRegistration?.dispose();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
