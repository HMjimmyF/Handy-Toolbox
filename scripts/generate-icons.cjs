const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { app, BrowserWindow } = require('electron');

const rootDirectory = path.resolve(__dirname, '..');
const iconDirectory = path.join(rootDirectory, 'assets', 'icons');
const svgPath = path.join(iconDirectory, 'icon.svg');
const pngPath = path.join(iconDirectory, 'icon.png');
const icoPath = path.join(iconDirectory, 'icon.ico');
const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];

function createIco(images) {
  const headerSize = 6;
  const directorySize = images.length * 16;
  let imageOffset = headerSize + directorySize;
  const header = Buffer.alloc(headerSize + directorySize);

  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);

  images.forEach(({ size, png }, index) => {
    const entryOffset = headerSize + index * 16;
    header.writeUInt8(size >= 256 ? 0 : size, entryOffset);
    header.writeUInt8(size >= 256 ? 0 : size, entryOffset + 1);
    header.writeUInt8(0, entryOffset + 2);
    header.writeUInt8(0, entryOffset + 3);
    header.writeUInt16LE(1, entryOffset + 4);
    header.writeUInt16LE(32, entryOffset + 6);
    header.writeUInt32LE(png.length, entryOffset + 8);
    header.writeUInt32LE(imageOffset, entryOffset + 12);
    imageOffset += png.length;
  });

  return Buffer.concat([header, ...images.map(({ png }) => png)]);
}

function hasVisiblePixels(image) {
  const bitmap = image.toBitmap();
  for (let index = 3; index < bitmap.length; index += 4) {
    if (bitmap[index] > 0) {
      return true;
    }
  }
  return false;
}

async function renderIcon(window, size) {
  const svgSource = await fs.readFile(svgPath, 'utf8');
  const inlineSvg = svgSource.replace(/^<\?xml[^>]*>\s*/i, '');
  const isSmall = size <= 32;
  const document = `
    <!doctype html>
    <html class="${isSmall ? 'small-icon' : ''}">
      <head>
        <meta charset="UTF-8" />
        <style>
          html, body {
            width: ${size}px;
            height: ${size}px;
            margin: 0;
            overflow: hidden;
            background: transparent;
          }
          svg {
            display: block;
            width: ${size}px;
            height: ${size}px;
          }
          .small-icon .document-sheet {
            stroke: #0750d6;
            stroke-width: 9px;
          }
          .small-icon .document-detail,
          .small-icon .micro-detail,
          .small-icon .spark {
            display: none;
          }
        </style>
      </head>
      <body>${inlineSvg}</body>
    </html>
  `;
  window.setContentSize(size, size);
  await window.loadURL(`data:text/html;charset=UTF-8,${encodeURIComponent(document)}`);
  window.showInactive();
  await new Promise((resolve) => setTimeout(resolve, 100));

  const capturedImage = await window.webContents.capturePage({
    x: 0,
    y: 0,
    width: size,
    height: size,
  });
  const capturedSize = capturedImage.getSize();
  if (capturedSize.width !== size || capturedSize.height !== size) {
    const resizedImage = capturedImage.resize({ width: size, height: size, quality: 'best' });
    if (!hasVisiblePixels(resizedImage)) {
      throw new Error(`The rendered ${size}px icon is empty`);
    }
    window.hide();
    return resizedImage;
  }
  if (!hasVisiblePixels(capturedImage)) {
    throw new Error(`The rendered ${size}px icon is empty`);
  }
  window.hide();
  return capturedImage;
}

app.disableHardwareAcceleration();
app.setPath('userData', path.join(os.tmpdir(), 'handy-toolbox-icon-generator'));

app
  .whenReady()
  .then(async () => {
    const window = new BrowserWindow({
      width: 256,
      height: 256,
      useContentSize: true,
      show: false,
      skipTaskbar: true,
      frame: false,
      transparent: true,
      hasShadow: false,
      webPreferences: {
        offscreen: true,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    try {
      const images = [];
      for (const size of ICO_SIZES) {
        const image = await renderIcon(window, size);
        images.push({
          size,
          png: image.toPNG(),
        });
      }

      await fs.writeFile(pngPath, images.find(({ size }) => size === 256).png);
      await fs.writeFile(icoPath, createIco(images));

      process.stdout.write(
        `Generated ${path.relative(rootDirectory, pngPath)} and ${path.relative(rootDirectory, icoPath)} with ICO sizes: ${ICO_SIZES.join(', ')}\n`,
      );
    } finally {
      window.destroy();
      app.quit();
    }
  })
  .catch((error) => {
    process.stderr.write(`${error.stack ?? error}\n`);
    app.exit(1);
  });
