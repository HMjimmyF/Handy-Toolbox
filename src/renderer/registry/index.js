import { PdfPageCounter } from '../tools/pdf-page-counter';

export const TOOL_REGISTRY = Object.freeze([
  {
    id: 'pdf-page-counter',
    name: 'PDF 页数统计',
    description: '统计单个、多个 PDF 文件或指定目录下所有 PDF 的页数。',
    icon: 'file-pdf',
    category: '文件工具',
    order: 10,
    component: PdfPageCounter,
  },
]);
