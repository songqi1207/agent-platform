import { Navigate, createBrowserRouter, useParams } from "react-router-dom";

import { BasicLayout } from "../layout/BasicLayout";
import { AgentWorkbenchPage } from "../pages/AgentWorkbench";
import { KnowledgePage } from "../pages/Knowledge";
import { ModelProviderPage } from "../pages/ModelProvider";
import { ObservabilityPage } from "../pages/Observability";
import { StudioPage } from "../pages/Studio";
import { ToolManagePage } from "../pages/ToolManage";
import { WorkflowPage } from "../pages/Workflow";

function LegacyAgentRedirect() {
  const { id } = useParams();
  return <Navigate to={id ? `/studio/agent/${id}` : "/studio"} replace />;
}

function LegacyPlaygroundRedirect() {
  const { agentId } = useParams();
  return <Navigate to={agentId ? `/studio/agent/${agentId}` : "/studio"} replace />;
}

function LegacyWorkflowRedirect() {
  const { id } = useParams();
  return <Navigate to={id ? `/studio/workflow/${id}` : "/workflow"} replace />;
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: <BasicLayout />,
    children: [
      {
        index: true,
        element: <Navigate to="/studio" replace />,
      },
      {
        path: "/studio",
        element: <StudioPage />,
      },
      {
        path: "/studio/agent/:id",
        element: <AgentWorkbenchPage />,
      },
      {
        path: "/studio/workflow/:id",
        element: <WorkflowPage />,
      },
      {
        path: "/knowledge",
        element: <KnowledgePage />,
      },
      {
        path: "/tools",
        element: <ToolManagePage />,
      },
      {
        path: "/workflow",
        element: <WorkflowPage />,
      },
      {
        path: "/workflow/:id",
        element: <LegacyWorkflowRedirect />,
      },
      {
        path: "/observability",
        element: <ObservabilityPage />,
      },
      {
        path: "/settings",
        element: <Navigate to="/settings/model-provider" replace />,
      },
      {
        path: "/settings/model-provider",
        element: <ModelProviderPage />,
      },
      {
        path: "/models",
        element: <Navigate to="/settings/model-provider" replace />,
      },
      {
        path: "/agents",
        element: <Navigate to="/studio" replace />,
      },
      {
        path: "/agents/new",
        element: <Navigate to="/studio" replace />,
      },
      {
        path: "/agents/:id/edit",
        element: <LegacyAgentRedirect />,
      },
      {
        path: "/playground/:agentId",
        element: <LegacyPlaygroundRedirect />,
      },
      {
        path: "/eval",
        element: <Navigate to="/observability" replace />,
      },
      {
        path: "/logs",
        element: <Navigate to="/observability" replace />,
      },
    ],
  },
]);
