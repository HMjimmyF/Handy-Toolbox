const fs = require('node:fs');
const path = require('node:path');

const rootDirectory = path.resolve(__dirname, '..');
const iconDirectory = path.join(rootDirectory, 'assets', 'icons');
const expectedSizes = [16, 24, 32, 48, 64, 128, 256];
const requiredFiles = ['icon.svg', 'icon.png', 'icon.ico'];

for (const fileName of requiredFiles) {
  const filePath = path.join(iconDirectory, fileName);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing icon resource: ${path.relative(rootDirectory, filePath)}`);
  }
}

const png = fs.readFileSync(path.join(iconDirectory, 'icon.png'));
if (
  png.length < 24 ||
  png.toString('hex', 0, 8) !== '89504e470d0a1a0a' ||
  png.readUInt32BE(16) !== 256 ||
  png.readUInt32BE(20) !== 256
) {
  throw new Error('icon.png must be a valid 256x256 PNG');
}

const ico = fs.readFileSync(path.join(iconDirectory, 'icon.ico'));
if (ico.length < 6 || ico.readUInt16LE(0) !== 0 || ico.readUInt16LE(2) !== 1) {
  throw new Error('icon.ico does not have a valid ICO header');
}

const imageCount = ico.readUInt16LE(4);
if (imageCount !== expectedSizes.length) {
  throw new Error(`icon.ico contains ${imageCount} images; expected ${expectedSizes.length}`);
}

const foundSizes = [];
for (let index = 0; index < imageCount; index += 1) {
  const entryOffset = 6 + index * 16;
  const width = ico[entryOffset] || 256;
  const height = ico[entryOffset + 1] || 256;
  const bitDepth = ico.readUInt16LE(entryOffset + 6);
  const imageSize = ico.readUInt32LE(entryOffset + 8);
  const imageOffset = ico.readUInt32LE(entryOffset + 12);
  const image = ico.subarray(imageOffset, imageOffset + imageSize);

  if (width !== height || bitDepth !== 32) {
    throw new Error(`Invalid ICO entry: ${width}x${height}, ${bitDepth}-bit`);
  }
  if (
    image.length < 24 ||
    image.toString('hex', 0, 8) !== '89504e470d0a1a0a' ||
    image.readUInt32BE(16) !== width ||
    image.readUInt32BE(20) !== height
  ) {
    throw new Error(`ICO entry ${width}x${height} is not a matching PNG image`);
  }
  foundSizes.push(width);
}

if (foundSizes.join(',') !== expectedSizes.join(',')) {
  throw new Error(`Unexpected ICO sizes: ${foundSizes.join(', ')}`);
}

process.stdout.write(
  `Verified icon.svg, 256x256 icon.png, and icon.ico with 32-bit PNG images at ${foundSizes.join(', ')} px.\n`,
);
