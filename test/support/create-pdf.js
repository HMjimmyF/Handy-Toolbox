function createTestPdf(pageCount) {
  if (!Number.isInteger(pageCount) || pageCount < 1) {
    throw new Error('pageCount must be a positive integer');
  }

  const pageObjectIds = Array.from({ length: pageCount }, (_, index) => 3 + index * 2);
  const kidsReference = pageObjectIds.map((objectId) => `${objectId} 0 R`).join(' ');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${kidsReference}] /Count ${pageCount} >>`,
  ];

  for (let index = 0; index < pageCount; index += 1) {
    const pageObjectId = pageObjectIds[index];
    const contentObjectId = pageObjectId + 1;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << >> /Contents ${contentObjectId} 0 R >>`,
    );
    objects.push('<< /Length 0 >>\nstream\n\nendstream');
  }

  let fileBody = '%PDF-1.4\n';
  const offsets = [0];

  for (let index = 0; index < objects.length; index += 1) {
    offsets.push(Buffer.byteLength(fileBody, 'ascii'));
    fileBody += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }

  const xrefOffset = Buffer.byteLength(fileBody, 'ascii');
  fileBody += `xref\n0 ${objects.length + 1}\n`;
  fileBody += '0000000000 65535 f \n';
  for (const offset of offsets.slice(1)) {
    fileBody += `${String(offset).padStart(10, '0')} 00000 n \n`;
  }
  fileBody += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n`;
  fileBody += `startxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(fileBody, 'ascii');
}

module.exports = {
  createTestPdf,
};
