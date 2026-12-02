const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const { PdfTaskManager } = require('../src/main/services/pdf-task-manager');

async function waitForFinishedTask(taskManager, taskId) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error('Task did not finish within the test timeout'));
    }, 3_000);

    taskManager.on('event', (event) => {
      if (event.type === 'task-finished' && event.taskId === taskId) {
        clearTimeout(timeout);
        resolve(taskManager.getSnapshot(taskId));
      }
    });
  });
}

test('counts a mixed drop while avoiding duplicate files', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'handy-toolbox-task-'));
  try {
    const nested = path.join(root, 'nested');
    const directPdf = path.join(root, 'direct.pdf');
    await fs.mkdir(nested);
    await fs.writeFile(directPdf, 'pdf-placeholder');
    await fs.writeFile(path.join(nested, 'inside.PDF'), 'pdf-placeholder');

    const workerPool = {
      run: async () => ({ pageCount: 4 }),
      cancel: () => {},
    };
    const taskManager = new PdfTaskManager(workerPool, null, { concurrency: 2 });
    const snapshot = taskManager.start({
      type: 'mixed',
      rootPath: root,
      rootPaths: [root],
      directories: [root],
      files: [
        {
          filePath: directPdf,
          fileName: 'direct.pdf',
          size: 15,
        },
      ],
    });

    const finishedTask = await waitForFinishedTask(taskManager, snapshot.id);

    assert.equal(finishedTask.status, 'completed');
    assert.equal(finishedTask.total, 2);
    assert.equal(finishedTask.successful, 2);
    assert.equal(finishedTask.totalPages, 8);
    assert.equal(finishedTask.items.filter((item) => item.filePath === directPdf).length, 1);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});
