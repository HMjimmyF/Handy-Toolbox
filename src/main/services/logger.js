const fs = require('node:fs/promises');
const path = require('node:path');

class Logger {
  constructor(logDirectory) {
    this.logDirectory = logDirectory;
    this.logFile = path.join(logDirectory, 'handy-toolbox.log');
    this.writeQueue = Promise.resolve();
  }

  info(message) {
    return this.write('INFO', message);
  }

  error(message, error) {
    const detail = error instanceof Error ? error.message : error;
    return this.write('ERROR', detail ? `${message}: ${detail}` : message);
  }

  write(level, message) {
    const line = `${new Date().toISOString()} [${level}] ${message}\n`;
    this.writeQueue = this.writeQueue
      .then(async () => {
        await fs.mkdir(this.logDirectory, { recursive: true });
        await fs.appendFile(this.logFile, line, 'utf8');
      })
      .catch(() => {});
    return this.writeQueue;
  }
}

module.exports = {
  Logger,
};
