const { EventEmitter } = require('node:events');
const { randomUUID } = require('node:crypto');
const { scanPdfDirectory } = require('./file-scanner');
const { mapPdfErrorCode } = require('../utils/errors');

const ACTIVE_STATUSES = new Set(['queued', 'processing']);

function createFileItem(file) {
  return {
    id: randomUUID(),
    fileName: file.fileName,
    filePath: file.filePath,
    size: file.size ?? null,
    pageCount: null,
    status: 'queued',
    error: null,
  };
}

function cloneItem(item) {
  return { ...item };
}

class PdfTaskManager extends EventEmitter {
  constructor(workerPool, logger, options = {}) {
    super();
    this.workerPool = workerPool;
    this.logger = logger;
    this.concurrency = options.concurrency ?? 2;
    this.tasks = new Map();
  }

  start(selection) {
    if (!selection) {
      throw new Error('PDF selection was not found');
    }

    const task = {
      id: randomUUID(),
      sourceType: selection.type,
      rootPath: selection.rootPath,
      rootPaths: selection.rootPaths ?? (selection.rootPath ? [selection.rootPath] : []),
      directories: selection.directories ?? (selection.rootPath ? [selection.rootPath] : []),
      status: 'running',
      phase: selection.type === 'directory' || selection.type === 'mixed' ? 'scanning' : 'counting',
      items: [],
      queue: [],
      activeItems: new Map(),
      scanWarnings: [],
      scanFinished: selection.type !== 'directory' && selection.type !== 'mixed',
      cancelRequested: false,
      seenFilePaths: new Set(),
      createdAt: Date.now(),
    };

    if (selection.type === 'files') {
      for (const file of selection.files) {
        const item = createFileItem(file);
        task.items.push(item);
        task.queue.push(item);
        task.seenFilePaths.add(file.filePath.toLowerCase());
      }
    }

    if (selection.type === 'mixed') {
      for (const file of selection.files) {
        const item = createFileItem(file);
        task.items.push(item);
        task.queue.push(item);
        task.seenFilePaths.add(file.filePath.toLowerCase());
      }
    }

    this.tasks.set(task.id, task);
    setTimeout(() => {
      void this.run(task);
    }, 30);

    return this.toSnapshot(task);
  }

  startRetry(sourceTaskId) {
    const sourceTask = this.tasks.get(sourceTaskId);
    if (!sourceTask) {
      throw new Error('The task to retry was not found');
    }

    const failedFiles = sourceTask.items
      .filter((item) => item.status === 'failed')
      .map((item) => ({
        fileName: item.fileName,
        filePath: item.filePath,
        size: item.size,
      }));

    if (failedFiles.length === 0) {
      throw new Error('There are no failed PDF files to retry');
    }

    return this.start({
      type: 'files',
      rootPath: sourceTask.rootPath,
      files: failedFiles,
    });
  }

  cancel(taskId) {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new Error('PDF task was not found');
    }

    if (task.status !== 'running' || task.cancelRequested) {
      return this.toSnapshot(task);
    }

    task.cancelRequested = true;

    for (const item of task.items) {
      if (item.status === 'queued') {
        item.status = 'cancelled';
        item.error = null;
        this.emitItemUpdate(task, item);
      }
    }

    task.queue = [];

    for (const itemId of task.activeItems.keys()) {
      this.workerPool.cancel(itemId);
    }

    this.emitProgress(task);
    this.maybeFinish(task);
    return this.toSnapshot(task);
  }

  async run(task) {
    try {
      if (task.sourceType === 'directory' || task.sourceType === 'mixed') {
        await this.scanDirectory(task);
      }

      task.scanFinished = true;
      if (!task.cancelRequested) {
        task.phase = 'counting';
      }
      this.emitProgress(task);
      this.dispatchQueuedItems(task);
      this.maybeFinish(task);
    } catch (error) {
      await this.logger?.error(`任务 ${task.id} 执行失败`, error);
      task.cancelRequested = true;
      task.scanFinished = true;
      task.queue = [];
      for (const item of task.items) {
        if (item.status === 'queued') {
          item.status = 'cancelled';
          item.error = null;
          this.emitItemUpdate(task, item);
        }
      }
      this.emitProgress(task);
      this.maybeFinish(task);
    }
  }

  async scanDirectory(task) {
    for (const directoryPath of task.directories) {
      if (task.cancelRequested) {
        break;
      }

      await scanPdfDirectory(directoryPath, {
        shouldCancel: () => task.cancelRequested,
        onWarning: (warning) => {
          if (task.cancelRequested) {
            return;
          }
          task.scanWarnings.push(warning);
          this.emit('event', {
            type: 'scan-warning',
            taskId: task.id,
            warning,
          });
          this.emitProgress(task);
        },
        onFile: async (file) => {
          if (task.cancelRequested) {
            return;
          }

          const pathKey = file.filePath.toLowerCase();
          if (task.seenFilePaths.has(pathKey)) {
            return;
          }
          task.seenFilePaths.add(pathKey);

          const item = createFileItem(file);
          task.items.push(item);
          this.emit('event', {
            type: 'item-added',
            taskId: task.id,
            item: cloneItem(item),
          });
          this.emitProgress(task);
          task.queue.push(item);
          this.dispatchQueuedItems(task);
        },
      });
    }
  }

  dispatchQueuedItems(task) {
    if (task.cancelRequested) {
      return;
    }

    while (task.activeItems.size < this.concurrency && task.queue.length > 0) {
      const item = task.queue.shift();
      if (item.status !== 'queued') {
        continue;
      }

      item.status = 'processing';
      task.activeItems.set(item.id, item);
      this.emitItemUpdate(task, item);
      this.emitProgress(task);

      void this.countItem(task, item);
    }
  }

  async countItem(task, item) {
    try {
      const result = await this.workerPool.run(item.filePath, item.id);
      if (task.cancelRequested && !this.isTaskInstanceActive(task)) {
        return;
      }

      item.status = 'success';
      item.pageCount = result.pageCount;
      item.error = null;
    } catch (error) {
      const code = error?.code ?? 'PARSE_ERROR';

      if (code === 'CANCELLED') {
        item.status = 'cancelled';
        item.error = null;
      } else if (code === 'WORKER_BUSY') {
        item.status = 'queued';
        item.error = null;
        task.queue.push(item);
      } else {
        item.status = 'failed';
        item.pageCount = null;
        item.error = mapPdfErrorCode(code);
        if (code === 'WORKER_ERROR' || code === 'PARSE_ERROR') {
          await this.logger?.error(`PDF 解析失败：${item.filePath}`, error);
        }
      }
    } finally {
      task.activeItems.delete(item.id);
      this.emitItemUpdate(task, item);
      this.dispatchQueuedItems(task);
      this.emitProgress(task);
      this.maybeFinish(task);
    }
  }

  maybeFinish(task) {
    if (
      task.scanFinished &&
      task.queue.length === 0 &&
      task.activeItems.size === 0 &&
      task.status === 'running'
    ) {
      task.status = task.cancelRequested ? 'cancelled' : 'completed';
      task.phase = 'finished';
      this.emitProgress(task);
      this.emit('event', {
        type: 'task-finished',
        taskId: task.id,
        status: task.status,
      });
    }
  }

  isTaskInstanceActive(task) {
    return this.tasks.get(task.id) === task && task.status === 'running';
  }

  emitItemUpdate(task, item) {
    this.emit('event', {
      type: 'item-updated',
      taskId: task.id,
      item: cloneItem(item),
    });
  }

  emitProgress(task) {
    const snapshot = this.toSnapshot(task);
    this.emit('event', {
      type: 'task-progress',
      taskId: task.id,
      progress: {
        status: snapshot.status,
        phase: snapshot.phase,
        total: snapshot.total,
        completed: snapshot.completed,
        successful: snapshot.successful,
        failed: snapshot.failed,
        cancelled: snapshot.cancelled,
        totalPages: snapshot.totalPages,
        currentFileNames: snapshot.currentFileNames,
        scanWarnings: snapshot.scanWarnings,
        cancelRequested: task.cancelRequested,
      },
    });
  }

  toSnapshot(task) {
    const items = task.items.map(cloneItem);
    const successfulItems = items.filter((item) => item.status === 'success');
    const failedItems = items.filter((item) => item.status === 'failed');
    const cancelledItems = items.filter((item) => item.status === 'cancelled');
    const completedItems = items.filter((item) => !ACTIVE_STATUSES.has(item.status));

    return {
      id: task.id,
      sourceType: task.sourceType,
      rootPath: task.rootPath,
      rootPaths: [...task.rootPaths],
      status: task.status,
      phase: task.phase,
      total: items.length,
      completed: completedItems.length,
      successful: successfulItems.length,
      failed: failedItems.length,
      cancelled: cancelledItems.length,
      totalPages: successfulItems.reduce((sum, item) => sum + (item.pageCount ?? 0), 0),
      currentFileNames: Array.from(task.activeItems.values(), (item) => item.fileName),
      scanWarnings: [...task.scanWarnings],
      cancelRequested: task.cancelRequested,
      items,
    };
  }

  getSnapshot(taskId) {
    const task = this.tasks.get(taskId);
    return task ? this.toSnapshot(task) : null;
  }

  dispose() {
    for (const task of this.tasks.values()) {
      task.cancelRequested = true;
    }
    this.tasks.clear();
  }
}

module.exports = {
  PdfTaskManager,
  createFileItem,
};
