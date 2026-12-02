const { app, ipcMain } = require('electron');
const { PdfController } = require('../services/pdf-controller');
const { Logger } = require('../services/logger');

function resolveWorkerPath() {
  const path = require('node:path');
  if (app.isPackaged) {
    return path.join(
      process.resourcesPath,
      'app.asar.unpacked',
      'dist',
      'worker',
      'pdf-parser-worker.js',
    );
  }
  return path.join(__dirname, '..', 'worker', 'pdf-parser-worker.js');
}

function registerIpc({ getMainWindow }) {
  const logger = new Logger(app.getPath('userData'));
  const pdfController = new PdfController({
    getMainWindow,
    logger,
    workerPath: resolveWorkerPath(),
  });

  pdfController.registerHandlers(ipcMain);

  return {
    dispose: () => pdfController.dispose(),
  };
}

module.exports = {
  registerIpc,
};
