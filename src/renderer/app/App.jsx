import { useEffect, useState } from 'react';
import { App as AntApp, ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { AppShell } from '../layouts/AppShell';
import { HomePage } from '../components/HomePage';
import { TOOL_REGISTRY } from '../registry';
import './app.css';

export function App() {
  const [activeToolId, setActiveToolId] = useState(null);
  const activeTool = TOOL_REGISTRY.find((tool) => tool.id === activeToolId) ?? null;
  const ToolComponent = activeTool?.component;

  useEffect(() => {
    const preventFileNavigation = (event) => {
      event.preventDefault();
    };

    window.addEventListener('dragover', preventFileNavigation);
    window.addEventListener('drop', preventFileNavigation);
    return () => {
      window.removeEventListener('dragover', preventFileNavigation);
      window.removeEventListener('drop', preventFileNavigation);
    };
  }, []);

  return (
    <ConfigProvider
      locale={zhCN}
      theme={{
        token: {
          colorPrimary: '#0b6cff',
          colorInfo: '#0b6cff',
          colorLink: '#0b6cff',
          colorText: '#1c2a33',
          colorTextSecondary: '#65737e',
          borderRadius: 8,
          fontFamily: '"Microsoft YaHei UI", "Microsoft YaHei", "Segoe UI", system-ui, sans-serif',
          controlHeight: 38,
        },
        components: {
          Button: {
            fontWeight: 600,
            primaryShadow: 'none',
            defaultShadow: 'none',
          },
          Table: {
            headerBg: '#f6f9ff',
            headerColor: '#5b6d86',
            rowHoverBg: '#f5f9ff',
          },
        },
      }}
    >
      <AntApp>
        <AppShell activeToolId={activeToolId} onNavigate={setActiveToolId}>
          {activeTool ? (
            <ToolComponent tool={activeTool} />
          ) : (
            <HomePage tools={TOOL_REGISTRY} onOpenTool={setActiveToolId} />
          )}
        </AppShell>
      </AntApp>
    </ConfigProvider>
  );
}
