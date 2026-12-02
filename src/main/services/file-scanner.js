const fs = require('node:fs/promises');
const path = require('node:path');

const PDF_EXTENSION = '.pdf';

function isPdfFile(filePath) {
  return path.extname(filePath).toLowerCase() === PDF_EXTENSION;
}

function createScanWarning(kind, targetPath, error) {
  const labels = {
    directory: '无法访问目录',
    file: '无法读取文件信息',
  };
  const reason = error?.code === 'EACCES' || error?.code === 'EPERM' ? '没有权限' : '访问失败';
  return `${labels[kind] ?? '访问失败'}：${targetPath}（${reason}）`;
}

async function scanPdfDirectory(rootDirectory, options = {}) {
  const onFile = options.onFile ?? (() => {});
  const onWarning = options.onWarning ?? (() => {});
  const shouldCancel = options.shouldCancel ?? (() => false);
  const pendingDirectories = [rootDirectory];
  let foundFiles = 0;

  while (pendingDirectories.length > 0) {
    if (shouldCancel()) {
      return { cancelled: true, foundFiles };
    }

    const currentDirectory = pendingDirectories.pop();
    let directoryHandle;

    try {
      directoryHandle = await fs.opendir(currentDirectory);
    } catch (error) {
      onWarning(createScanWarning('directory', currentDirectory, error));
      continue;
    }

    try {
      for await (const entry of directoryHandle) {
        if (shouldCancel()) {
          return { cancelled: true, foundFiles };
        }

        if (entry.isSymbolicLink()) {
          continue;
        }

        const entryPath = path.join(currentDirectory, entry.name);

        if (entry.isDirectory()) {
          pendingDirectories.push(entryPath);
          continue;
        }

        if (!entry.isFile() || !isPdfFile(entry.name)) {
          continue;
        }

        let size = null;
        try {
          const stats = await fs.stat(entryPath);
          size = stats.size;
        } catch (error) {
          onWarning(createScanWarning('file', entryPath, error));
        }

        foundFiles += 1;
        await onFile({
          filePath: entryPath,
          fileName: entry.name,
          size,
        });
      }
    } catch (error) {
      onWarning(createScanWarning('directory', currentDirectory, error));
    }
  }

  return { cancelled: false, foundFiles };
}

module.exports = {
  createScanWarning,
  isPdfFile,
  scanPdfDirectory,
};
