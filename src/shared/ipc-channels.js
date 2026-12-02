const IPC_CHANNELS = Object.freeze({
  PDF_SELECT_FILES: 'pdf:select-files',
  PDF_SELECT_DIRECTORY: 'pdf:select-directory',
  PDF_SELECT_DROPPED: 'pdf:select-dropped',
  PDF_START_TASK: 'pdf:start-task',
  PDF_CANCEL_TASK: 'pdf:cancel-task',
  PDF_RETRY_TASK: 'pdf:retry-task',
  PDF_TASK_EVENT: 'pdf:task-event',
  CLIPBOARD_WRITE_TEXT: 'clipboard:write-text',
  APP_GET_VERSION: 'app:get-version',
});

module.exports = {
  IPC_CHANNELS,
};
