const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const MAX_STORED_SELECTIONS = 20;

class PdfSelectionStore {
  constructor() {
    this.selections = new Map();
  }

  async addFiles(filePaths) {
    const files = [];

    for (const filePath of filePaths) {
      let size = null;
      try {
        const stats = await fs.stat(filePath);
        if (!stats.isFile()) {
          continue;
        }
        size = stats.size;
      } catch {
        // The task layer reports unreadable files with a user-facing error.
      }

      files.push({
        filePath,
        fileName: path.basename(filePath),
        size,
      });
    }

    return this.store({
      type: 'files',
      files,
      rootPath: null,
    });
  }

  addDirectory(directoryPath) {
    return this.store({
      type: 'directory',
      files: [],
      rootPath: directoryPath,
      directories: [directoryPath],
    });
  }

  async addDroppedPaths(droppedPaths) {
    const files = [];
    const directories = [];
    const seenPaths = new Set();

    for (const droppedPath of droppedPaths) {
      if (!path.isAbsolute(droppedPath)) {
        continue;
      }

      const normalizedPath = path.resolve(droppedPath);
      const pathKey = normalizedPath.toLowerCase();
      if (seenPaths.has(pathKey)) {
        continue;
      }

      let stats;
      try {
        stats = await fs.lstat(normalizedPath);
      } catch {
        continue;
      }

      if (stats.isSymbolicLink()) {
        continue;
      }

      if (stats.isDirectory()) {
        seenPaths.add(pathKey);
        directories.push(normalizedPath);
        continue;
      }

      if (!stats.isFile() || path.extname(normalizedPath).toLowerCase() !== '.pdf') {
        continue;
      }

      seenPaths.add(pathKey);
      files.push({
        filePath: normalizedPath,
        fileName: path.basename(normalizedPath),
        size: stats.size,
      });
    }

    if (files.length === 0 && directories.length === 0) {
      return null;
    }

    const type =
      files.length > 0 && directories.length > 0
        ? 'mixed'
        : directories.length > 0
          ? 'directory'
          : 'files';

    return this.store({
      type,
      files,
      directories,
      rootPath: directories.length === 1 ? directories[0] : null,
    });
  }

  get(selectionId) {
    return this.selections.get(selectionId) ?? null;
  }

  store(selection) {
    const id = randomUUID();
    const storedSelection = {
      id,
      ...selection,
      createdAt: Date.now(),
    };

    this.selections.set(id, storedSelection);
    this.prune();

    return {
      selectionId: id,
      type: storedSelection.type,
      rootPath: storedSelection.rootPath,
      rootPaths: storedSelection.rootPath
        ? [storedSelection.rootPath]
        : [...(storedSelection.directories ?? [])],
      files: storedSelection.files.map((file) => ({ ...file })),
    };
  }

  prune() {
    while (this.selections.size > MAX_STORED_SELECTIONS) {
      const oldestId = this.selections.keys().next().value;
      this.selections.delete(oldestId);
    }
  }
}

module.exports = {
  PdfSelectionStore,
};
