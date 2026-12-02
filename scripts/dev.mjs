import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const yarnCommand = process.platform === 'win32' ? 'yarn.cmd' : 'yarn';
const electronCommand = path.join(
  rootDirectory,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'electron.cmd' : 'electron',
);

process.env.NODE_ENV = 'development';

const buildProcess = spawn(yarnCommand, ['build'], {
  cwd: rootDirectory,
  env: process.env,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

buildProcess.on('exit', (code) => {
  if (code !== 0) {
    process.exit(code ?? 1);
    return;
  }

  const electronProcess = spawn(electronCommand, ['.'], {
    cwd: rootDirectory,
    env: process.env,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  electronProcess.on('exit', (electronCode) => {
    process.exit(electronCode ?? 0);
  });
});
