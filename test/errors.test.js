const test = require('node:test');
const assert = require('node:assert/strict');
const { classifyPdfError, mapPdfErrorCode } = require('../src/main/utils/errors');

test('classifies common PDF errors into user-safe codes', () => {
  assert.equal(classifyPdfError({ name: 'PasswordException' }), 'PASSWORD_PROTECTED');
  assert.equal(classifyPdfError({ name: 'InvalidPDFException' }), 'INVALID_PDF');
  assert.equal(classifyPdfError({ code: 'ENOENT' }), 'FILE_MISSING');
  assert.equal(classifyPdfError({ code: 'EACCES' }), 'ACCESS_DENIED');
  assert.equal(classifyPdfError({ code: 'CANCELLED' }), 'CANCELLED');
  assert.equal(classifyPdfError(new Error('unknown')), 'PARSE_ERROR');
});

test('maps internal error codes to concise Chinese messages', () => {
  assert.equal(mapPdfErrorCode('PASSWORD_PROTECTED'), '文件受密码保护，无法读取');
  assert.equal(mapPdfErrorCode('INVALID_PDF'), '文件内容不是有效的 PDF');
  assert.equal(mapPdfErrorCode('WORKER_ERROR'), 'PDF 处理进程异常，请重试');
});
