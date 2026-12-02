import { Button, Progress } from 'antd';
import { formatNumber } from '../formatters';

function getProgressDescription(task) {
  if (task.phase === 'scanning' && task.total === 0) {
    return '正在扫描目录，寻找 PDF 文件…';
  }
  if (task.phase === 'scanning') {
    return `正在扫描目录，同时处理 ${formatNumber(task.completed)} / ${formatNumber(task.total)}`;
  }
  if (task.phase === 'counting') {
    return `正在读取页数 ${formatNumber(task.completed)} / ${formatNumber(task.total)}`;
  }
  if (task.status === 'cancelled') {
    return `任务已取消，保留 ${formatNumber(task.completed)} 条已完成结果`;
  }
  return `处理完成，共 ${formatNumber(task.completed)} 个文件`;
}

export function ProgressPanel({ task, busyAction, onCancel }) {
  if (!task) {
    return null;
  }

  const isRunning = task.status === 'running';
  const percent =
    task.total > 0 ? Math.min(100, Math.round((task.completed / task.total) * 100)) : 0;
  const progressStatus =
    task.status === 'cancelled' ? 'exception' : task.failed > 0 ? 'normal' : 'success';

  return (
    <section className="progress-panel" aria-live="polite">
      <div className="progress-copy">
        <div>
          <strong>{getProgressDescription(task)}</strong>
          {isRunning && task.currentFileNames.length > 0 ? (
            <span className="current-files">当前：{task.currentFileNames.join('、')}</span>
          ) : null}
        </div>
        <div className="progress-actions">
          {isRunning ? (
            <Button danger type="text" loading={busyAction === 'cancel'} onClick={onCancel}>
              取消任务
            </Button>
          ) : null}
          <span className="progress-ratio">
            {formatNumber(task.completed)} / {formatNumber(task.total)}
          </span>
        </div>
      </div>
      <Progress
        percent={percent}
        status={isRunning ? 'active' : progressStatus}
        showInfo={false}
        strokeColor={task.status === 'cancelled' ? '#a5b1b6' : '#0b6cff'}
        trailColor="#e9eff0"
      />
    </section>
  );
}
