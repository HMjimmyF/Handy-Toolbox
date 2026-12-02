const STATUS_LABELS = Object.freeze({
  queued: '等待中',
  processing: '处理中',
  success: '成功',
  failed: '失败',
  cancelled: '已取消',
});

export function getStatusLabel(status) {
  return STATUS_LABELS[status] ?? status;
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return '—';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  const units = ['KB', 'MB', 'GB', 'TB'];
  let size = bytes / 1024;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }

  return `${size >= 10 ? size.toFixed(0) : size.toFixed(1)} ${units[unitIndex]}`;
}

export function buildResultTsv(items) {
  const header = ['文件名', '页数', '文件大小（字节）', '状态', '文件路径', '错误信息'];
  const rows = items.map((item) => [
    item.fileName,
    item.pageCount ?? '',
    item.size ?? '',
    getStatusLabel(item.status),
    item.filePath,
    item.error ?? '',
  ]);

  return [header, ...rows]
    .map((row) => row.map((value) => String(value).replaceAll('\t', ' ')).join('\t'))
    .join('\r\n');
}
