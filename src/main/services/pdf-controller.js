const { app, dialog, clipboard } = require('electron');
const { PdfSelectionStore } = require('./pdf-selection-store');
const { PdfWorkerPool } = require('./pdf-worker-pool');
const { PdfTaskManager } = require('./pdf-task-manager');
const { IPC_CHANNELS } = require('../../shared/ipc-channels');

function isValidId(value) {
  return typeof value === 'string' && value.length >= 8 && value.length <= 128;
}

class PdfController {
  constructor(options) {
    this.getMainWindow = options.getMainWindow;
    this.logger = options.logger;
    this.selectionStore = new PdfSelectionStore();
    this.workerPool = new PdfWorkerPool(options.workerPath, this.logger, 2);
    this.taskManager = new PdfTaskManager(this.workerPool, this.logger, {
      concurrency: 2,
    });

    this.taskManager.on('event', (event) => {
      const mainWindow = this.getMainWindow();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(IPC_CHANNELS.PDF_TASK_EVENT, event);
      }
    });
  }

  registerHandlers(ipcMain) {
    ipcMain.handle(IPC_CHANNELS.PDF_SELECT_FILES, async (event) => {
      this.assertTrustedSender(event);
      const mainWindow = this.getMainWindow();
      const result = await dialog.showOpenDialog(mainWindow, {
        title: '选择 PDF 文件',
        buttonLabel: '选择',
        properties: ['openFile', 'multiSelections'],
        filters: [
          {
            name: 'PDF 文件',
            extensions: ['pdf'],
          },
        ],
      });

      if (result.canceled || result.filePaths.length === 0) {
        return null;
      }

      const pdfPaths = result.filePaths.filter((filePath) =>
        filePath.toLowerCase().endsWith('.pdf'),
      );
      return this.selectionStore.addFiles(pdfPaths);
    });

    ipcMain.handle(IPC_CHANNELS.PDF_SELECT_DIRECTORY, async (event) => {
      this.assertTrustedSender(event);
      const mainWindow = this.getMainWindow();
      const result = await dialog.showOpenDialog(mainWindow, {
        title: '选择包含 PDF 的目录',
        buttonLabel: '选择文件夹',
        properties: ['openDirectory'],
      });

      if (result.canceled || result.filePaths.length === 0) {
        return null;
      }

      return this.selectionStore.addDirectory(result.filePaths[0]);
    });

    ipcMain.handle(IPC_CHANNELS.PDF_SELECT_DROPPED, async (event, payload) => {
      this.assertTrustedSender(event);
      const droppedPaths = payload?.paths;
      if (
        !Array.isArray(droppedPaths) ||
        droppedPaths.length > 5_000 ||
        droppedPaths.some(
          (filePath) =>
            typeof filePath !== 'string' || filePath.length === 0 || filePath.length > 32_767,
        )
      ) {
        throw new Error('Invalid dropped file list');
      }

      if (droppedPaths.length === 0) {
        return null;
      }

      return this.selectionStore.addDroppedPaths(droppedPaths);
    });

    ipcMain.handle(IPC_CHANNELS.PDF_START_TASK, async (event, payload) => {
      this.assertTrustedSender(event);
      const selectionId = payload?.selectionId;
      if (!isValidId(selectionId)) {
        throw new Error('Invalid selection identifier');
      }

      const selection = this.selectionStore.get(selectionId);
      if (!selection) {
        throw new Error('The selected files or directory are no longer available');
      }

      return this.taskManager.start(selection);
    });

    ipcMain.handle(IPC_CHANNELS.PDF_CANCEL_TASK, async (event, payload) => {
      this.assertTrustedSender(event);
      const taskId = payload?.taskId;
      if (!isValidId(taskId)) {
        throw new Error('Invalid task identifier');
      }
      return this.taskManager.cancel(taskId);
    });

    ipcMain.handle(IPC_CHANNELS.PDF_RETRY_TASK, async (event, payload) => {
      this.assertTrustedSender(event);
      const taskId = payload?.taskId;
      if (!isValidId(taskId)) {
        throw new Error('Invalid task identifier');
      }
      return this.taskManager.startRetry(taskId);
    });

    ipcMain.handle(IPC_CHANNELS.CLIPBOARD_WRITE_TEXT, (event, text) => {
      this.assertTrustedSender(event);
      if (typeof text !== 'string' || text.length > 2_000_000) {
        throw new Error('Invalid clipboard text');
      }
      clipboard.writeText(text);
      return true;
    });

    ipcMain.handle(IPC_CHANNELS.APP_GET_VERSION, (event) => {
      this.assertTrustedSender(event);
      return app.getVersion();
    });
  }

  assertTrustedSender(event) {
    const mainWindow = this.getMainWindow();
    if (!mainWindow || event.sender.id !== mainWindow.webContents.id) {
      throw new Error('Untrusted IPC sender');
    }
  }

  dispose() {
    this.taskManager.dispose();
    this.workerPool.dispose();
  }
}

module.exports = {
  PdfController,
};
