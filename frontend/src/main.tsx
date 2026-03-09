import React from "react";
import ReactDOM from "react-dom/client";
import { ConfigProvider, theme as antdTheme } from "antd";
import enUS from "antd/locale/en_US";
import zhCN from "antd/locale/zh_CN";
import { RouterProvider } from "react-router-dom";

import { I18nProvider, useI18n } from "./i18n";
import { router } from "./router";
import { ThemeProvider, useThemeMode } from "./theme";
import "antd/dist/reset.css";
import "./styles.css";

function AppRoot() {
  const { lang } = useI18n();
  const { themeMode } = useThemeMode();
  const isDark = themeMode === "dark";

  return (
    <ConfigProvider
      locale={lang === "zh" ? zhCN : enUS}
      theme={{
        algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
        token: {
          colorPrimary: isDark ? "#9CAF8B" : "#7C8C7A",
          colorInfo: isDark ? "#9CAF8B" : "#7C8C7A",
          colorBgBase: isDark ? "#161917" : "#FBF9F6",
          colorTextBase: isDark ? "#ECE5DB" : "#2F2A26",
          colorBorder: isDark ? "#333932" : "#E6DFD7",
          borderRadius: 18,
          borderRadiusLG: 24,
          fontFamily: "'Avenir Next', 'PingFang SC', 'Microsoft YaHei', 'Segoe UI', sans-serif",
          boxShadowSecondary: isDark ? "0 18px 40px rgba(0, 0, 0, 0.28)" : "0 18px 40px rgba(94, 85, 77, 0.07)",
        },
        components: {
          Button: {
            controlHeight: 42,
            primaryShadow: "none",
          },
          Card: {
            boxShadowTertiary: isDark ? "0 18px 40px rgba(0, 0, 0, 0.28)" : "0 18px 40px rgba(94, 85, 77, 0.07)",
          },
          Segmented: {
            itemSelectedBg: isDark ? "#2A302A" : "#ECE6DE",
          },
        },
      }}
    >
      <RouterProvider router={router} />
    </ConfigProvider>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ThemeProvider>
      <I18nProvider>
        <AppRoot />
      </I18nProvider>
    </ThemeProvider>
  </React.StrictMode>
);

