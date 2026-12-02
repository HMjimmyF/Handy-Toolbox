const USER_ERROR_MESSAGES = Object.freeze({
  CANCELLED: '任务已取消',
  EMPTY_FILE: '文件为空，无法读取页数',
  FILE_MISSING: '文件不存在或已被移动',
  ACCESS_DENIED: '没有权限读取该文件',
  PASSWORD_PROTECTED: '文件受密码保护，无法读取',
  INVALID_PDF: '文件内容不是有效的 PDF',
  PARSE_ERROR: 'PDF 解析失败，文件可能已损坏',
  WORKER_ERROR: 'PDF 处理进程异常，请重试',
  READ_ERROR: '无法读取文件',
});

function mapPdfErrorCode(code) {
  return USER_ERROR_MESSAGES[code] ?? USER_ERROR_MESSAGES.PARSE_ERROR;
}

function classifyPdfError(error) {
  const name = error?.name ?? '';
  const code = error?.code ?? '';

  if (code === 'CANCELLED' || name === 'AbortException') {
    return 'CANCELLED';
  }
  if (code === 'ENOENT') {
    return 'FILE_MISSING';
  }
  if (code === 'EACCES' || code === 'EPERM') {
    return 'ACCESS_DENIED';
  }
  if (name === 'PasswordException') {
    return 'PASSWORD_PROTECTED';
  }
  if (name === 'InvalidPDFException') {
    return 'INVALID_PDF';
  }
  return 'PARSE_ERROR';
}

module.exports = {
  USER_ERROR_MESSAGES,
  classifyPdfError,
  mapPdfErrorCode,
};
