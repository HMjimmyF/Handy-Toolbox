import { formatNumber } from '../formatters';

export function SummaryCards({ task }) {
  const summaryItems = [
    { label: 'PDF 总数', value: task?.total ?? 0, tone: 'neutral' },
    { label: '成功', value: task?.successful ?? 0, tone: 'success' },
    { label: '失败', value: task?.failed ?? 0, tone: 'danger' },
    { label: '总页数', value: task?.totalPages ?? 0, tone: 'accent' },
  ];

  return (
    <section className="summary-grid" aria-label="统计汇总">
      {summaryItems.map((item) => (
        <article className={`summary-card tone-${item.tone}`} key={item.label}>
          <span>{item.label}</span>
          <strong>{formatNumber(item.value)}</strong>
        </article>
      ))}
    </section>
  );
}
