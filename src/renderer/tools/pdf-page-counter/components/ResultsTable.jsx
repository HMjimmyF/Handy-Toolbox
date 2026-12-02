import { useEffect, useRef, useState } from 'react';
import { Table, Tag, Tooltip } from 'antd';
import { CopyIcon } from '../../../components/Icons';
import { formatBytes, getStatusLabel } from '../utils';

const STATUS_COLORS = {
  queued: 'default',
  processing: 'processing',
  success: 'success',
  failed: 'error',
  cancelled: 'default',
};

export function ResultsTable({ items, onCopyPath }) {
  const viewportRef = useRef(null);
  const [tableBodyHeight, setTableBodyHeight] = useState(180);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) {
      return undefined;
    }

    const updateTableHeight = () => {
      const availableHeight = Math.floor(viewport.getBoundingClientRect().height - 42);
      setTableBodyHeight(Math.max(120, availableHeight));
    };

    const resizeObserver = new ResizeObserver(updateTableHeight);
    resizeObserver.observe(viewport);
    updateTableHeight();
    return () => resizeObserver.disconnect();
  }, []);

  const columns = [
    {
      title: '文件',
      dataIndex: 'fileName',
      key: 'fileName',
      width: 320,
      sorter: (left, right) => left.fileName.localeCompare(right.fileName, 'zh-CN'),
      render: (_value, record) => (
        <div className="file-cell">
          <div className="file-name-row">
            <span className="file-name" title={record.fileName}>
              {record.fileName}
            </span>
            <Tooltip title="复制完整路径">
              <button
                className="copy-path-button"
                type="button"
                aria-label={`复制 ${record.fileName} 的完整路径`}
                onClick={() => onCopyPath(record.filePath)}
              >
                <CopyIcon />
              </button>
            </Tooltip>
          </div>
          <Tooltip title={record.filePath} mouseEnterDelay={0.45}>
            <span className="file-path">{record.filePath}</span>
          </Tooltip>
        </div>
      ),
    },
    {
      title: '页数',
      dataIndex: 'pageCount',
      key: 'pageCount',
      width: 82,
      align: 'right',
      sorter: (left, right) => (left.pageCount ?? -1) - (right.pageCount ?? -1),
      render: (pageCount) => (
        <span className={pageCount === null ? 'page-count-empty' : 'page-count'}>
          {pageCount ?? '—'}
        </span>
      ),
    },
    {
      title: '大小',
      dataIndex: 'size',
      key: 'size',
      width: 90,
      align: 'right',
      render: (size) => <span className="muted-cell">{formatBytes(size)}</span>,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 92,
      render: (status) => (
        <Tag className="status-tag" color={STATUS_COLORS[status]}>
          {getStatusLabel(status)}
        </Tag>
      ),
    },
    {
      title: '说明',
      dataIndex: 'error',
      key: 'error',
      width: 190,
      render: (error, record) => {
        const detail =
          error ??
          (record.status === 'processing'
            ? '正在读取页数'
            : record.status === 'queued'
              ? '等待处理'
              : record.status === 'cancelled'
                ? '未完成处理'
                : '读取正常');
        return (
          <Tooltip title={detail}>
            <span className={error ? 'error-cell' : 'muted-cell'}>{detail}</span>
          </Tooltip>
        );
      },
    },
  ];

  return (
    <div className="table-viewport" ref={viewportRef}>
      <Table
        className="results-table"
        columns={columns}
        dataSource={items}
        rowKey="id"
        pagination={false}
        size="middle"
        virtual={items.length > 100}
        scroll={{ x: 780, y: tableBodyHeight }}
        locale={{ emptyText: '暂无结果' }}
      />
    </div>
  );
}
