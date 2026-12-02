const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const { PdfSelectionStore } = require('../src/main/services/pdf-selection-store');

async function withTemporaryDirectory(callback) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'handy-toolbox-drop-'));
  try {
    await callback(directory);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
}

test('registers dragged PDF files and preserves file metadata', async () => {
  await withTemporaryDirectory(async (root) => {
    const pdfPath = path.join(root, 'dragged.PDF');
    const textPath = path.join(root, 'ignored.txt');
    await fs.writeFile(pdfPath, 'pdf-placeholder');
    await fs.writeFile(textPath, 'text');

    const store = new PdfSelectionStore();
    const selection = await store.addDroppedPaths([pdfPath, textPath]);

    assert.equal(selection.type, 'files');
    assert.equal(selection.files.length, 1);
    assert.equal(selection.files[0].fileName, 'dragged.PDF');
    assert.equal(selection.files[0].size, 15);
    assert.deepEqual(selection.rootPaths, []);
  });
});

test('registers a dragged folder for recursive scanning', async () => {
  await withTemporaryDirectory(async (root) => {
    const nested = path.join(root, 'nested');
    await fs.mkdir(nested);
    await fs.writeFile(path.join(nested, 'inside.pdf'), 'pdf-placeholder');

    const store = new PdfSelectionStore();
    const selection = await store.addDroppedPaths([root]);
    const storedSelection = store.get(selection.selectionId);

    assert.equal(selection.type, 'directory');
    assert.equal(selection.files.length, 0);
    assert.deepEqual(selection.rootPaths, [root]);
    assert.deepEqual(storedSelection.directories, [root]);
  });
});

test('supports a mixed drop containing PDFs and folders', async () => {
  await withTemporaryDirectory(async (root) => {
    const folder = path.join(root, 'folder');
    const directPdf = path.join(root, 'direct.pdf');
    await fs.mkdir(folder);
    await fs.writeFile(directPdf, 'pdf-placeholder');

    const store = new PdfSelectionStore();
    const selection = await store.addDroppedPaths([directPdf, folder]);

    assert.equal(selection.type, 'mixed');
    assert.equal(selection.files.length, 1);
    assert.deepEqual(selection.rootPaths, [folder]);
  });
});

test('returns null when a drop contains no supported entries', async () => {
  await withTemporaryDirectory(async (root) => {
    const textPath = path.join(root, 'notes.txt');
    await fs.writeFile(textPath, 'text');

    const store = new PdfSelectionStore();
    assert.equal(await store.addDroppedPaths([textPath]), null);
  });
});
