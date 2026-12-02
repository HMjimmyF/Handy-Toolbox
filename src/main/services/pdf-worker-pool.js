const { Worker } = require('node:worker_threads');

function createRequestError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

class WorkerSlot {
  constructor(workerPath, logger) {
    this.workerPath = workerPath;
    this.logger = logger;
    this.worker = null;
    this.activeRequest = null;
    this.disposed = false;
  }

  get busy() {
    return this.activeRequest !== null;
  }

  ensureWorker() {
    if (this.worker) {
      return;
    }

    const worker = new Worker(this.workerPath);
    this.worker = worker;

    worker.on('message', (message) => {
      if (!message || message.requestId !== this.activeRequest?.requestId) {
        return;
      }

      const activeRequest = this.activeRequest;
      this.activeRequest = null;

      if (message.type === 'result' && Number.isInteger(message.pageCount)) {
        activeRequest.resolve({ pageCount: message.pageCount });
      } else if (message.type === 'error') {
        const requestError = createRequestError(
          message.code ?? 'PARSE_ERROR',
          message.detail ?? 'PDF parsing failed',
        );
        if (message.detail) {
          void this.logger?.error(
            `PDF Worker 返回 ${message.code ?? 'PARSE_ERROR'}`,
            message.detail,
          );
        }
        activeRequest.reject(requestError);
      } else {
        activeRequest.reject(createRequestError('WORKER_ERROR', 'Unexpected PDF worker response'));
      }
    });

    worker.on('error', (error) => {
      void this.logger?.error('PDF 处理进程发生异常', error);
      this.failActiveRequest(createRequestError('WORKER_ERROR', 'PDF worker encountered an error'));
    });

    worker.on('exit', (code) => {
      if (this.worker === worker) {
        this.worker = null;
      }
      if (!this.disposed && code !== 0) {
        void this.logger?.error(`PDF 处理进程退出，代码 ${code}`);
      }
      this.failActiveRequest(createRequestError('WORKER_ERROR', 'PDF worker exited unexpectedly'));
    });
  }

  run(filePath, requestId) {
    if (this.busy) {
      return Promise.reject(
        createRequestError('WORKER_BUSY', 'The PDF worker is already processing a file'),
      );
    }

    this.ensureWorker();

    return new Promise((resolve, reject) => {
      this.activeRequest = {
        requestId,
        resolve,
        reject,
      };

      try {
        this.worker.postMessage({
          type: 'count',
          requestId,
          filePath,
        });
      } catch (error) {
        this.activeRequest = null;
        reject(createRequestError('WORKER_ERROR', error.message));
      }
    });
  }

  cancel(requestId) {
    if (!this.activeRequest || this.activeRequest.requestId !== requestId) {
      return;
    }

    try {
      this.worker?.postMessage({
        type: 'cancel',
        requestId,
      });
    } catch {
      // The exit handler reports the failed request if the worker is unavailable.
    }
  }

  failActiveRequest(error) {
    const activeRequest = this.activeRequest;
    this.activeRequest = null;
    activeRequest?.reject(error);
  }

  dispose() {
    this.disposed = true;
    this.failActiveRequest(
      createRequestError('WORKER_ERROR', 'The PDF worker pool has been disposed'),
    );
    const worker = this.worker;
    this.worker = null;
    if (worker) {
      void worker.terminate();
    }
  }
}

class PdfWorkerPool {
  constructor(workerPath, logger, concurrency = 2) {
    this.workerPath = workerPath;
    this.logger = logger;
    this.concurrency = concurrency;
    this.slots = Array.from({ length: concurrency }, () => new WorkerSlot(workerPath, logger));
    this.disposed = false;
  }

  run(filePath, requestId) {
    if (this.disposed) {
      const error = new Error('PDF worker pool is unavailable');
      error.code = 'WORKER_ERROR';
      return Promise.reject(error);
    }

    const slot = this.slots.find((candidate) => !candidate.busy);
    if (!slot) {
      const error = new Error('No PDF worker is currently available');
      error.code = 'WORKER_BUSY';
      return Promise.reject(error);
    }

    return slot.run(filePath, requestId);
  }

  cancel(requestId) {
    for (const slot of this.slots) {
      slot.cancel(requestId);
    }
  }

  dispose() {
    this.disposed = true;
    for (const slot of this.slots) {
      slot.dispose();
    }
  }
}

module.exports = {
  PdfWorkerPool,
};
