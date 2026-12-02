const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const { countPdfPages } = require('../src/main/services/pdf-parser-worker');
const { createTestPdf } = require('./support/create-pdf');

async function withPdfFile(buffer, callback) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'handy-toolbox-pdf-'));
  const filePath = path.join(directory, 'sample.pdf');
  try {
    await fs.writeFile(filePath, buffer);
    await callback(filePath);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
}

test('reads the page count from a single-page PDF', async () => {
  await withPdfFile(createTestPdf(1), async (filePath) => {
    assert.equal(await countPdfPages(filePath), 1);
  });
});

test('reads the page count from a multi-page PDF', async () => {
  await withPdfFile(createTestPdf(12), async (filePath) => {
    assert.equal(await countPdfPages(filePath), 12);
  });
});

test('rejects an empty PDF file with a specific error code', async () => {
  await withPdfFile(Buffer.alloc(0), async (filePath) => {
    await assert.rejects(() => countPdfPages(filePath), { code: 'EMPTY_FILE' });
  });
});

test('rejects a file whose content is not a valid PDF', async () => {
  await withPdfFile(Buffer.from('This is not a PDF file.'), async (filePath) => {
    await assert.rejects(() => countPdfPages(filePath));
  });
});
