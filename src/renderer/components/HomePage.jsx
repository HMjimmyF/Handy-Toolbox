import { Button } from 'antd';
import { PdfIcon } from './Icons';
import './home-page.css';

export function HomePage({ tools, onOpenTool }) {
  return (
    <div className="home-page">
      <section className="home-hero">
        <span className="home-eyebrow">PERSONAL WORKSPACE</span>
        <h1>让小事更顺手</h1>
        <p>常用工具集中在一个轻量、私密的桌面空间里。</p>
      </section>

      <section className="tool-section" aria-labelledby="tool-section-title">
        <div className="section-heading">
          <div>
            <h2 id="tool-section-title">工具箱</h2>
            <p>选择工具开始处理</p>
          </div>
          <span className="tool-count">{tools.length} 个工具</span>
        </div>

        <div className="tool-grid">
          {tools.map((tool) => (
            <article className="tool-card" key={tool.id}>
              <div className="tool-card-icon">
                <PdfIcon size={27} />
              </div>
              <div className="tool-card-body">
                <span className="tool-category">{tool.category}</span>
                <h3>{tool.name}</h3>
                <p>{tool.description}</p>
              </div>
              <Button type="primary" onClick={() => onOpenTool(tool.id)}>
                打开工具
              </Button>
            </article>
          ))}
        </div>
      </section>

      <aside className="home-note">
        <span className="home-note-dot" />
        所有工具均在本地运行，文件不会上传到网络
      </aside>
    </div>
  );
}
