const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const { scanPdfDirectory, isPdfFile } = require('../src/main/services/file-scanner');

async function withTemporaryDirectory(callback) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'handy-toolbox-test-'));
  try {
    await callback(directory);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
}

test('identifies PDF extensions without case sensitivity', () => {
  assert.equal(isPdfFile('report.pdf'), true);
  assert.equal(isPdfFile('REPORT.PDF'), true);
  assert.equal(isPdfFile('manual.Pdf'), true);
  assert.equal(isPdfFile('notes.txt'), false);
  assert.equal(isPdfFile('pdf'), false);
});

test('recursively finds only PDFs and ignores other files', async () => {
  await withTemporaryDirectory(async (root) => {
    const nested = path.join(root, 'nested', 'deeper');
    await fs.mkdir(nested, { recursive: true });
    await fs.writeFile(path.join(root, 'first.pdf'), 'test');
    await fs.writeFile(path.join(root, 'ignore.txt'), 'test');
    await fs.writeFile(path.join(nested, 'SECOND.PDF'), 'test');
    await fs.writeFile(path.join(nested, 'third.Pdf'), 'test');

    const found = [];
    const result = await scanPdfDirectory(root, {
      onFile: async (file) => {
        found.push(file.fileName);
      },
    });

    assert.equal(result.cancelled, false);
    assert.equal(result.foundFiles, 3);
    assert.deepEqual(found.sort(), ['SECOND.PDF', 'first.pdf', 'third.Pdf']);
  });
});

test('returns an empty result for an empty directory', async () => {
  await withTemporaryDirectory(async (root) => {
    const found = [];
    const result = await scanPdfDirectory(root, {
      onFile: (file) => {
        found.push(file);
      },
    });

    assert.equal(result.cancelled, false);
    assert.equal(result.foundFiles, 0);
    assert.deepEqual(found, []);
  });
});

test('stops dispatching files after cancellation', async () => {
  await withTemporaryDirectory(async (root) => {
    await fs.writeFile(path.join(root, 'one.pdf'), 'test');
    await fs.writeFile(path.join(root, 'two.pdf'), 'test');
    let cancelled = false;

    const result = await scanPdfDirectory(root, {
      shouldCancel: () => cancelled,
      onFile: () => {
        cancelled = true;
      },
    });

    assert.equal(result.cancelled, true);
    assert.equal(result.foundFiles, 1);
  });
});
