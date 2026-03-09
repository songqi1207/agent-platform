import {
  AppstoreOutlined,
  DatabaseOutlined,
  EyeOutlined,
  MenuOutlined,
  MoonOutlined,
  SettingOutlined,
  SunOutlined,
  ToolOutlined,
} from "@ant-design/icons";
import { Button, Drawer, Grid, Layout, Segmented, Tooltip, Typography } from "antd";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";

import { useI18n, type AppLanguage } from "../i18n";
import { useThemeMode } from "../theme";

const { Header, Content } = Layout;

interface NavItem {
  key: string;
  label: string;
  icon: ReactNode;
}

export function BasicLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const screens = Grid.useBreakpoint();
  const { lang, setLang, t } = useI18n();
  const { themeMode, toggleThemeMode } = useThemeMode();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const isDesktop = !!screens.lg;

  const selectedKey = useMemo(() => {
    if (location.pathname.startsWith("/workflow") || location.pathname.startsWith("/studio/workflow") || location.pathname.startsWith("/studio/agent")) {
      return "/studio";
    }
    if (location.pathname.startsWith("/knowledge")) return "/knowledge";
    if (location.pathname.startsWith("/tools")) return "/tools";
    if (location.pathname.startsWith("/observability") || location.pathname.startsWith("/logs") || location.pathname.startsWith("/eval")) {
      return "/observability";
    }
    return "/studio";
  }, [location.pathname]);

  const isSettingsRoute = location.pathname.startsWith("/settings") || location.pathname.startsWith("/models");
  const isEditorRoute = location.pathname.startsWith("/studio/agent") || location.pathname.startsWith("/studio/workflow") || location.pathname.startsWith("/workflow");

  const navItems: NavItem[] = [
    { key: "/studio", label: t("layout.menu.studio"), icon: <AppstoreOutlined /> },
    { key: "/knowledge", label: t("layout.menu.knowledge"), icon: <DatabaseOutlined /> },
    { key: "/tools", label: t("layout.menu.tools"), icon: <ToolOutlined /> },
    { key: "/observability", label: t("layout.menu.observability"), icon: <EyeOutlined /> },
  ];

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  const languageOptions = [
    { label: "ZH", value: "zh" },
    { label: "EN", value: "en" },
  ];

  const mobileNav = (
    <div className="mobile-nav-sheet">
      <div className="rail-brand">
        <div className="rail-mark">M</div>
        <div className="text-center">
          <Typography.Text strong>{t("layout.brand")}</Typography.Text>
        </div>
      </div>

      <div className="mobile-nav-links">
        {navItems.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`mobile-nav-link ${selectedKey === item.key ? "active" : ""}`}
            onClick={() => navigate(item.key)}
          >
            <span className="mobile-nav-link-icon">{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <Layout className="app-frame app-frame-dify bg-transparent">
      <Header className="top-shell top-shell-dify h-auto bg-transparent">
        <div className="top-shell-brand">
          {!isDesktop ? (
            <Button type="text" icon={<MenuOutlined />} onClick={() => setMobileNavOpen(true)} />
          ) : null}

          <button type="button" className="brand-lockup" onClick={() => navigate("/studio")}>
            <span className="brand-wordmark">Mini Agent</span>
            <span className="brand-divider">/</span>
            <span className="brand-workspace">{t("layout.workspace")}</span>
          </button>
        </div>

        {isDesktop ? (
          <nav className="top-shell-nav">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`top-shell-nav-item ${selectedKey === item.key && !isSettingsRoute ? "active" : ""}`}
                onClick={() => navigate(item.key)}
              >
                <span className="top-shell-nav-icon">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        ) : null}

        <div className="top-shell-actions top-shell-actions-dify">
          <Button
            icon={<SettingOutlined />}
            type={isSettingsRoute ? "primary" : "default"}
            onClick={() => navigate("/settings/model-provider")}
          >
            {t("layout.actions.settings")}
          </Button>
          <Segmented<AppLanguage>
            options={languageOptions}
            value={lang}
            onChange={(value) => setLang(value as AppLanguage)}
          />
          <Tooltip title={themeMode === "dark" ? t("layout.actions.lightMode") : t("layout.actions.darkMode")}>
            <Button
              className="theme-toggle-button"
              icon={themeMode === "dark" ? <SunOutlined /> : <MoonOutlined />}
              onClick={() => toggleThemeMode()}
            />
          </Tooltip>
        </div>
      </Header>

      <Content className={`content-shell bg-transparent ${isEditorRoute ? "content-shell-editor" : ""}`}>
        <div className={`content-shell-inner ${isSettingsRoute ? "content-shell-settings" : ""}`}>
          <Outlet />
        </div>
      </Content>

      <Drawer
        placement="left"
        open={!isDesktop && mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        closable={false}
        width={240}
        styles={{
          body: { padding: 12, background: "transparent" },
          content: { background: "transparent", boxShadow: "none" },
        }}
      >
        <div className="app-rail h-full bg-transparent p-2">{mobileNav}</div>
      </Drawer>
    </Layout>
  );
}

