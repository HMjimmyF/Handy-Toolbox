import { useEffect, useState } from 'react';
import { Button, Tooltip } from 'antd';
import appIcon from '../../../assets/icons/icon.svg';
import { GridIcon, PdfIcon, ShieldIcon } from '../components/Icons';
import { TOOL_REGISTRY } from '../registry';
import './app-shell.css';

export function AppShell({ activeToolId, onNavigate, children }) {
  const [version, setVersion] = useState('');

  useEffect(() => {
    let active = true;
    window.toolbox.app
      .getVersion()
      .then((nextVersion) => {
        if (active) {
          setVersion(nextVersion);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" type="button" onClick={() => onNavigate(null)}>
          <span className="brand-mark">
            <img src={appIcon} alt="" aria-hidden="true" />
          </span>
          <span>
            <strong>Handy-Toolbox</strong>
            <small>轻量桌面工具箱</small>
          </span>
        </button>

        <nav className="navigation" aria-label="主导航">
          <button
            className={`nav-item ${activeToolId === null ? 'is-active' : ''}`}
            type="button"
            onClick={() => onNavigate(null)}
          >
            <GridIcon />
            <span>工具箱</span>
          </button>

          <span className="nav-label">文件工具</span>

          {TOOL_REGISTRY.map((tool) => (
            <button
              className={`nav-item ${activeToolId === tool.id ? 'is-active' : ''}`}
              type="button"
              key={tool.id}
              onClick={() => onNavigate(tool.id)}
            >
              <PdfIcon size={18} />
              <span>{tool.name}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <Tooltip title="所有文件只在本机读取">
            <span className="privacy-label">
              <ShieldIcon />
              本地处理
            </span>
          </Tooltip>
          <span>{version ? `v${version}` : ''}</span>
        </div>
      </aside>

      <main className="main-content">
        <div className="window-topline">
          {activeToolId ? (
            <Button type="text" size="small" onClick={() => onNavigate(null)}>
              ← 返回工具箱
            </Button>
          ) : (
            <span className="window-location">工具箱 / 首页</span>
          )}
          <span className="window-status">
            <i />
            应用就绪
          </span>
        </div>
        <div className="content-scroll">{children}</div>
      </main>
    </div>
  );
}
