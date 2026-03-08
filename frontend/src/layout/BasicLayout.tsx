import {
  DashboardOutlined,
  DatabaseOutlined,
  DotChartOutlined,
  FileSearchOutlined,
  RobotOutlined,
  ToolOutlined,
} from "@ant-design/icons";
import { Layout, Menu, Typography } from "antd";
import { Outlet, useLocation, useNavigate } from "react-router-dom";

const { Header, Content, Sider } = Layout;

const menuItems = [
  { key: "/", label: "Dashboard", icon: <DashboardOutlined /> },
  { key: "/agents", label: "Agents", icon: <RobotOutlined /> },
  { key: "/tools", label: "Tools", icon: <ToolOutlined /> },
  { key: "/knowledge", label: "Knowledge", icon: <DatabaseOutlined /> },
  { key: "/eval", label: "Evaluation", icon: <DotChartOutlined /> },
  { key: "/logs", label: "Logs", icon: <FileSearchOutlined /> },
];

export function BasicLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const selectedKey = (() => {
    if (location.pathname.startsWith("/agents")) return "/agents";
    if (location.pathname.startsWith("/playground")) return "/agents";
    if (location.pathname.startsWith("/tools")) return "/tools";
    if (location.pathname.startsWith("/knowledge")) return "/knowledge";
    if (location.pathname.startsWith("/eval")) return "/eval";
    if (location.pathname.startsWith("/logs")) return "/logs";
    return "/";
  })();

  return (
    <Layout className="min-h-screen bg-transparent p-3 md:p-4">
      <Sider
        theme="light"
        width={236}
        className="brand-shell rounded-3xl !bg-white/80 p-3 shadow-soft backdrop-blur"
        breakpoint="lg"
        collapsedWidth={0}
      >
        <div className="mb-2 flex h-16 items-center rounded-2xl bg-white px-4">
          <div className="mr-3 h-9 w-9 rounded-xl bg-[var(--accent-soft)] text-center text-lg leading-9 text-[var(--accent)]">
            A
          </div>
          <Typography.Title level={5} style={{ margin: 0 }}>
            Agent Studio
          </Typography.Title>
        </div>
        <Menu
          mode="inline"
          selectedKeys={[selectedKey]}
          items={menuItems}
          style={{ borderInlineEnd: "none", background: "transparent" }}
          onClick={(e) => navigate(e.key)}
        />
      </Sider>

      <Layout className="ml-0 bg-transparent lg:ml-4">
        <Header className="page-shell mb-4 flex h-16 items-center justify-between rounded-2xl px-5 shadow-soft">
          <div>
            <Typography.Text strong>Mini Agent Platform</Typography.Text>
            <Typography.Paragraph style={{ margin: 0, color: "var(--text-muted)" }}>
              Build, publish and observe AI apps.
            </Typography.Paragraph>
          </div>
        </Header>
        <Content className="page-shell rounded-3xl p-5 shadow-soft md:p-7">
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}

