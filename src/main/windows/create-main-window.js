const path = require('node:path');
const { app, BrowserWindow, Menu, shell } = require('electron');

function getWindowIconPath() {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'app.asar', 'assets', 'icons', 'icon.png')
    : path.join(__dirname, '..', '..', 'assets', 'icons', 'icon.png');
}

function isAllowedExternalUrl(url) {
  try {
    const parsedUrl = new URL(url);
    return parsedUrl.protocol === 'https:' || parsedUrl.protocol === 'http:';
  } catch {
    return false;
  }
}

function createMainWindow() {
  const mainWindow = new BrowserWindow({
    width: 1000,
    height: 680,
    minWidth: 800,
    minHeight: 560,
    show: false,
    backgroundColor: '#f4f6f8',
    icon: getWindowIconPath(),
    title: 'Handy-Toolbox',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  Menu.setApplicationMenu(null);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternalUrl(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event) => {
    event.preventDefault();
  });

  mainWindow.webContents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });

  void mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  return mainWindow;
}

module.exports = {
  createMainWindow,
  isAllowedExternalUrl,
};
