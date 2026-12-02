import { Empty } from 'antd';
import { PdfIcon } from '../../../components/Icons';

export function EmptyResults({ task }) {
  if (task?.status === 'running' && task.phase === 'scanning') {
    return (
      <div className="empty-results scanning-empty">
        <span className="scanning-pulse" />
        <strong>正在扫描目录</strong>
        <p>递归查找所选目录及子目录中的 PDF 文件</p>
      </div>
    );
  }

  if (task?.phase === 'finished' && task.total === 0) {
    return (
      <div className="empty-results">
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            task.sourceType === 'directory' || task.sourceType === 'mixed'
              ? '这个目录及其子目录中没有找到 PDF 文件'
              : '没有可统计的 PDF 文件'
          }
        />
      </div>
    );
  }

  return (
    <div className="empty-results">
      <div className="empty-icon">
        <PdfIcon size={30} />
      </div>
      <strong>选择 PDF 文件或目录开始统计</strong>
      <p>页数会在本机逐项读取，目录默认包含全部子文件夹</p>
    </div>
  );
}
