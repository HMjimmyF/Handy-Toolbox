const { contextBridge, ipcRenderer, webUtils } = require('electron');
const { IPC_CHANNELS } = require('../shared/ipc-channels');

function invoke(channel, payload) {
  return ipcRenderer.invoke(channel, payload);
}

const toolboxApi = Object.freeze({
  app: Object.freeze({
    getVersion: () => invoke(IPC_CHANNELS.APP_GET_VERSION),
  }),
  pdf: Object.freeze({
    selectFiles: () => invoke(IPC_CHANNELS.PDF_SELECT_FILES),
    selectDirectory: () => invoke(IPC_CHANNELS.PDF_SELECT_DIRECTORY),
    selectDroppedFiles: (files) => {
      const filePaths = Array.from(files ?? [])
        .map((file) => {
          try {
            return webUtils.getPathForFile(file);
          } catch {
            return null;
          }
        })
        .filter(Boolean);
      return invoke(IPC_CHANNELS.PDF_SELECT_DROPPED, { paths: filePaths });
    },
    startTask: (selectionId) => invoke(IPC_CHANNELS.PDF_START_TASK, { selectionId }),
    cancelTask: (taskId) => invoke(IPC_CHANNELS.PDF_CANCEL_TASK, { taskId }),
    retryTask: (taskId) => invoke(IPC_CHANNELS.PDF_RETRY_TASK, { taskId }),
    onTaskEvent: (callback) => {
      if (typeof callback !== 'function') {
        throw new TypeError('Task event callback must be a function');
      }

      const listener = (_event, taskEvent) => {
        callback(taskEvent);
      };

      ipcRenderer.on(IPC_CHANNELS.PDF_TASK_EVENT, listener);
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.PDF_TASK_EVENT, listener);
      };
    },
  }),
  clipboard: Object.freeze({
    writeText: (text) => invoke(IPC_CHANNELS.CLIPBOARD_WRITE_TEXT, text),
  }),
});

contextBridge.exposeInMainWorld('toolbox', toolboxApi);
