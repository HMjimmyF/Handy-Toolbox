const fs = require('node:fs/promises');
const { parentPort } = require('node:worker_threads');
const { classifyPdfError } = require('../utils/errors');

const activeLoadingTasks = new Map();

async function countPdfPages(filePath) {
  const stats = await fs.stat(filePath);
  if (!stats.isFile()) {
    const error = new Error('Not a file');
    error.code = 'ENOENT';
    throw error;
  }
  const size = stats.size;

  if (size === 0) {
    const error = new Error('Empty file');
    error.code = 'EMPTY_FILE';
    throw error;
  }

  const fileData = await fs.readFile(filePath);
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(fileData),
    disableFontFace: true,
    isEvalSupported: false,
    stopAtErrors: true,
    useSystemFonts: false,
    useWorkerFetch: false,
  });

  const requestId = arguments[1];
  if (requestId) {
    activeLoadingTasks.set(requestId, loadingTask);
  }

  let document;
  try {
    document = await loadingTask.promise;
    if (!Number.isInteger(document.numPages) || document.numPages < 1) {
      const error = new Error('Invalid page count');
      error.name = 'InvalidPDFException';
      throw error;
    }
    return document.numPages;
  } finally {
    if (requestId) {
      activeLoadingTasks.delete(requestId);
    }
    try {
      await document?.destroy();
    } catch {
      // The loading task cleanup below is enough when document initialization failed.
    }
    try {
      await loadingTask.destroy();
    } catch {
      // A cancelled loading task may already be closed.
    }
  }
}

async function handleCountRequest(message) {
  const requestId = message.requestId;

  try {
    const pageCount = await countPdfPages(message.filePath, requestId);
    parentPort?.postMessage({
      type: 'result',
      requestId,
      pageCount,
    });
  } catch (error) {
    let code;
    if (error?.code === 'EMPTY_FILE' || error?.code === 'CANCELLED') {
      code = error.code;
    } else {
      code = classifyPdfError(error);
    }

    parentPort?.postMessage({
      type: 'error',
      requestId,
      code,
      detail: `${error?.name ?? 'Error'}: ${error?.message ?? 'Unknown PDF worker error'}`.slice(
        0,
        500,
      ),
    });
  }
}

if (parentPort) {
  parentPort.on('message', (message) => {
    if (!message || typeof message !== 'object') {
      return;
    }

    if (message.type === 'cancel') {
      const loadingTask = activeLoadingTasks.get(message.requestId);
      if (loadingTask) {
        Promise.resolve(loadingTask.destroy()).catch(() => {});
      }
      return;
    }

    if (message.type === 'count' && typeof message.filePath === 'string') {
      void handleCountRequest(message);
    }
  });
}

module.exports = {
  countPdfPages,
};
