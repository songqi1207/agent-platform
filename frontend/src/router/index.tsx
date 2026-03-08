import { createBrowserRouter } from "react-router-dom";

import { BasicLayout } from "../layout/BasicLayout";
import { AgentEditPage } from "../pages/AgentEdit";
import { AgentListPage } from "../pages/AgentList";
import { DashboardPage } from "../pages/Dashboard";
import { EvalPage } from "../pages/Eval";
import { KnowledgePage } from "../pages/Knowledge";
import { LogsPage } from "../pages/Logs";
import { PlaygroundPage } from "../pages/Playground";
import { ToolManagePage } from "../pages/ToolManage";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <BasicLayout />,
    children: [
      {
        index: true,
        element: <DashboardPage />,
      },
      {
        path: "/agents",
        element: <AgentListPage />,
      },
      {
        path: "/agents/new",
        element: <AgentEditPage />,
      },
      {
        path: "/agents/:id/edit",
        element: <AgentEditPage />,
      },
      {
        path: "/playground/:agentId",
        element: <PlaygroundPage />,
      },
      {
        path: "/tools",
        element: <ToolManagePage />,
      },
      {
        path: "/knowledge",
        element: <KnowledgePage />,
      },
      {
        path: "/eval",
        element: <EvalPage />,
      },
      {
        path: "/logs",
        element: <LogsPage />,
      },
    ],
  },
]);
