import { useRef, useState } from 'react';
import { Alert, App as AntApp, Button } from 'antd';
import { FolderIcon, PdfIcon, ShieldIcon } from '../../components/Icons';
import { usePdfCounter } from './hooks/use-pdf-counter';
import { EmptyResults } from './components/EmptyResults';
import { ProgressPanel } from './components/ProgressPanel';
import { ResultsTable } from './components/ResultsTable';
import { SummaryCards } from './components/SummaryCards';
import { buildResultTsv } from './utils';
import './pdf-page-counter.css';

function getCompletionMessage(task) {
  if (!task || task.status === 'running' || task.total === 0) {
    return null;
  }
  if (task.status === 'cancelled') {
    return {
      type: 'warning',
      message: '任务已取消',
      description: '已完成的结果已保留，未处理文件不会继续统计。',
    };
  }
  if (task.failed === task.total) {
    return {
      type: 'error',
      message: '未能读取所选 PDF',
      description: '请查看每条失败原因，修复文件或权限后重试。',
    };
  }
  if (task.failed > 0) {
    return {
      type: 'warning',
      message: `有 ${task.failed} 个文件未能读取`,
      description: '成功文件的结果已保留，你可以只重试失败项。',
    };
  }
  return null;
}

export function PdfPageCounter() {
  const { message, modal } = AntApp.useApp();
  const {
    task,
    busyAction,
    actionError,
    setActionError,
    selectFiles,
    selectDirectory,
    selectDroppedFiles,
    cancelTask,
    retryFailed,
    clearResults,
  } = usePdfCounter();
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const dragDepth = useRef(0);

  const isRunning = task?.status === 'running';
  const hasResults = Boolean(task?.items.length);
  const completionMessage = getCompletionMessage(task);

  async function runAction(action, fallbackMessage) {
    try {
      await action();
    } catch (error) {
      setActionError(error?.message || fallbackMessage);
    }
  }

  async function copyText(text, successMessage) {
    try {
      await window.toolbox.clipboard.writeText(text);
      void message.success(successMessage);
    } catch {
      void message.error('复制失败，请稍后重试');
    }
  }

  function confirmClear() {
    if (!task) {
      return;
    }

    modal.confirm({
      title: '清空统计结果？',
      content: '当前结果会从界面移除，已经读取的文件不会被改动。',
      okText: '清空',
      cancelText: '保留结果',
      okButtonProps: { danger: true },
      onOk: clearResults,
    });
  }

  function dragContainsFiles(event) {
    return Array.from(event.dataTransfer?.types ?? []).includes('Files');
  }

  function handleDragEnter(event) {
    if (!dragContainsFiles(event) || isRunning) {
      return;
    }
    event.preventDefault();
    dragDepth.current += 1;
    setIsDraggingFiles(true);
  }

  function handleDragOver(event) {
    if (!dragContainsFiles(event) || isRunning) {
      return;
    }
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  }

  function handleDragLeave(event) {
    if (!isDraggingFiles) {
      return;
    }
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) {
      setIsDraggingFiles(false);
    }
  }

  async function handleDrop(event) {
    event.preventDefault();
    event.stopPropagation();
    dragDepth.current = 0;
    setIsDraggingFiles(false);

    if (isRunning) {
      return;
    }

    const files = Array.from(event.dataTransfer?.files ?? []);
    if (files.length === 0) {
      setActionError('没有检测到可读取的文件或文件夹');
      return;
    }

    try {
      const selection = await selectDroppedFiles(files);
      if (!selection) {
        setActionError('未找到可统计的 PDF 文件或文件夹');
      }
    } catch (error) {
      setActionError(error?.message || '无法读取拖入的文件');
    }
  }

  return (
    <div
      className={`pdf-tool-page ${isDraggingFiles ? 'is-drag-target' : ''}`}
      aria-label="PDF 页数统计工具"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <header className="tool-page-header">
        <div className="tool-title-group">
          <span className="tool-title-icon">
            <PdfIcon size={25} />
          </span>
          <div>
            <span className="page-eyebrow">文件工具</span>
            <h1>PDF 页数统计</h1>
            <p>快速统计单个文件、多个文件或整个目录中的 PDF 页数。</p>
          </div>
        </div>
        <span className="local-badge">
          <ShieldIcon />
          仅本地处理
        </span>
      </header>

      <section className="action-bar" aria-label="选择或拖入 PDF">
        <div className="action-copy">
          <strong>添加待统计文件</strong>
          <span>拖拽 PDF 文件或文件夹到这里，或使用右侧按钮选择</span>
        </div>
        <div className="action-buttons">
          <Button
            type="primary"
            icon={<PdfIcon size={16} />}
            disabled={isRunning}
            loading={busyAction === 'files'}
            onClick={() => runAction(selectFiles, '无法打开文件选择窗口')}
          >
            选择 PDF 文件
          </Button>
          <Button
            icon={<FolderIcon />}
            disabled={isRunning}
            loading={busyAction === 'directory'}
            onClick={() => runAction(selectDirectory, '无法打开目录选择窗口')}
          >
            选择目录
          </Button>
        </div>
      </section>

      {isDraggingFiles && !isRunning ? (
        <div className="drop-overlay">
          <span className="drop-overlay-icon">
            <PdfIcon size={28} />
          </span>
          <strong>松开鼠标开始统计</strong>
          <span className="drop-overlay-copy">支持多个 PDF 文件和文件夹，拖到工具任意位置即可</span>
        </div>
      ) : null}

      {actionError ? (
        <Alert
          className="page-alert"
          type="error"
          showIcon
          closable
          message={actionError}
          onClose={() => setActionError(null)}
        />
      ) : null}

      {task?.scanWarnings.length > 0 ? (
        <Alert
          className="page-alert"
          type="warning"
          showIcon
          message={`有 ${task.scanWarnings.length} 处内容无法访问`}
          description={task.scanWarnings.slice(0, 3).map((warning) => (
            <div key={warning}>{warning}</div>
          ))}
        />
      ) : null}

      {completionMessage ? (
        <Alert
          className="page-alert"
          type={completionMessage.type}
          showIcon
          message={completionMessage.message}
          description={completionMessage.description}
        />
      ) : null}

      <SummaryCards task={task} />

      <ProgressPanel
        task={task}
        busyAction={busyAction}
        onCancel={() => runAction(cancelTask, '无法取消当前任务')}
      />

      <section className="results-section" aria-label="统计结果">
        <div className="results-heading">
          <div>
            <h2>统计结果</h2>
            {(task?.sourceType === 'directory' || task?.sourceType === 'mixed') &&
            task.rootPaths?.length > 0 ? (
              <p
                className="source-path"
                title={task.rootPaths.length === 1 ? task.rootPaths[0] : task.rootPaths.join('\n')}
              >
                扫描范围：
                {task.rootPaths.length === 1
                  ? task.rootPaths[0]
                  : `${task.rootPaths.length} 个目录`}
              </p>
            ) : null}
            {task?.sourceType === 'files' && task.rootPath ? (
              <p className="source-path">正在重试上一批失败项</p>
            ) : null}
          </div>
          <div className="result-actions">
            {task?.failed > 0 && !isRunning ? (
              <Button
                loading={busyAction === 'retry'}
                onClick={() => runAction(retryFailed, '无法重试失败项')}
              >
                重试失败项
              </Button>
            ) : null}
            <Button
              disabled={!hasResults}
              onClick={() =>
                copyText(buildResultTsv(task.items), '全部结果已复制，可直接粘贴到 Excel')
              }
            >
              复制全部
            </Button>
            <Button danger type="text" disabled={!task || isRunning} onClick={confirmClear}>
              清空
            </Button>
          </div>
        </div>

        {hasResults ? (
          <ResultsTable
            items={task.items}
            onCopyPath={(filePath) => copyText(filePath, '文件路径已复制')}
          />
        ) : (
          <EmptyResults task={task} />
        )}
      </section>
    </div>
  );
}
