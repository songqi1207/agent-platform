import { ApiOutlined } from "@ant-design/icons";
import { Button, Empty, Input, Spin, Switch, message } from "antd";
import { useEffect, useMemo, useState } from "react";

import { listAgents } from "../api/agent";
import { listAgentTools, listTools, updateTool, type ToolItem } from "../api/tool";
import { useI18n } from "../i18n";

export function ToolManagePage() {
  const { t, locale } = useI18n();
  const [tools, setTools] = useState<ToolItem[]>([]);
  const [selected, setSelected] = useState<ToolItem | null>(null);
  const [usage, setUsage] = useState<Record<number, string[]>>({});
  const [loading, setLoading] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const [toolRows, agents] = await Promise.all([listTools(), listAgents()]);
      setTools(toolRows);

      const usagePairs = await Promise.all(
        toolRows.map(async (tool) => {
          const usedBy = await Promise.all(
            agents.map(async (agent) => {
              const bound = await listAgentTools(agent.id).catch(() => []);
              return bound.some((item) => item.id === tool.id) ? agent.name : null;
            })
          );
          return [tool.id, usedBy.filter(Boolean) as string[]] as const;
        })
      );

      setUsage(Object.fromEntries(usagePairs));
      setSelected((current) => current ?? toolRows[0] ?? null);
    } catch {
      message.error(t("common.loadFailed"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const filteredTools = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return tools;
    return tools.filter((tool) =>
      `${tool.name} ${tool.description} ${tool.tool_type}`.toLowerCase().includes(keyword)
    );
  }, [search, tools]);

  const schemaText = useMemo(() => JSON.stringify(selected?.schema_json ?? {}, null, 2), [selected]);

  const onToggleTool = async (tool: ToolItem, enabled: boolean) => {
    setTogglingId(tool.id);
    try {
      const updated = await updateTool(tool.id, { enabled });
      setTools((current) => current.map((item) => (item.id === tool.id ? updated : item)));
      setSelected((current) => (current?.id === tool.id ? updated : current));
      message.success(t("common.saveSuccess"));
    } catch {
      message.error(t("common.saveFailed"));
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="workspace-page">
      <div className="surface-panel workspace-toolbar">
        <div>
          <div className="wb-section-eyebrow">{t("layout.menu.tools")}</div>
          <h1 className="page-title">{t("tools.title")}</h1>
          <p className="page-desc">{t("tools.description")}</p>
        </div>
        <div className="workspace-toolbar-actions">
          <Input.Search
            allowClear
            className="tools-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("common.search")}
          />
          <Button onClick={() => void loadData()}>{t("common.refresh")}</Button>
        </div>
      </div>

      <div className="tools-workbench-grid">
        <section className="surface-panel panel-scroll tools-gallery-panel">
          <div className="panel-stack">
            <div className="panel-head">
              <div>
                <div className="wb-section-eyebrow">{t("layout.menu.tools")}</div>
                <h3 className="panel-title">{t("tools.title")}</h3>
                <p className="panel-desc">{filteredTools.length}</p>
              </div>
            </div>

            {loading ? (
              <div className="wb-empty-state">
                <Spin />
              </div>
            ) : filteredTools.length === 0 ? (
              <div className="wb-empty-state">
                <Empty description={t("tools.empty")} />
              </div>
            ) : (
              <div className="card-grid tools-gallery-grid">
                {filteredTools.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    className={`app-card text-left ${selected?.id === tool.id ? "tool-card-active" : ""}`}
                    onClick={() => setSelected(tool)}
                  >
                    <div className="mb-4 flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="rail-icon h-12 w-12 shrink-0">
                          <ApiOutlined />
                        </div>
                        <div>
                          <h3 className="m-0 text-lg font-semibold">{tool.name}</h3>
                          <p className="mt-1 text-sm text-[var(--text-muted)]">
                            {tool.description || t("common.noDescription")}
                          </p>
                        </div>
                      </div>
                      <span className={`pill ${tool.enabled ? "pill-sage" : "pill-purple"}`}>
                        {tool.enabled ? t("common.enabled") : t("common.disabled")}
                      </span>
                    </div>

                    <div className="meta-line mb-4">
                      <span className="pill pill-blue">{tool.tool_type}</span>
                      <span className="pill pill-coffee">Schema: {Object.keys(tool.schema_json ?? {}).length}</span>
                      <span className="pill pill-purple">{t("tools.usedBy")}: {usage[tool.id]?.length ?? 0}</span>
                    </div>

                    <div className="mb-4 flex items-center justify-between gap-3">
                      <span className="text-sm text-[var(--text-muted)]">{t("common.status")}</span>
                      <Switch
                        checked={tool.enabled}
                        loading={togglingId === tool.id}
                        onClick={(checked, event) => {
                          event.stopPropagation();
                          void onToggleTool(tool, checked);
                        }}
                      />
                    </div>

                    <p className="m-0 text-sm text-[var(--text-soft)]">
                      {t("common.updated")}: {new Date(tool.created_at).toLocaleString(locale)}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <aside className="surface-panel panel-scroll tools-inspector-panel">
          <div className="panel-stack">
            <div className="panel-head">
              <div>
                <div className="wb-section-eyebrow">{t("tools.detailTitle")}</div>
                <h3 className="panel-title">{selected?.name || t("tools.empty")}</h3>
                <p className="panel-desc">{selected?.description || t("common.noDescription")}</p>
              </div>
            </div>

            {selected ? (
              <>
                <div className="timeline-item">
                  <div className="flex items-center justify-between gap-3">
                    <div className="kv-block">
                      <span className="kv-label">{t("common.status")}</span>
                      <span className="kv-value">{selected.enabled ? t("common.enabled") : t("common.disabled")}</span>
                    </div>
                    <Switch
                      checked={selected.enabled}
                      loading={togglingId === selected.id}
                      onChange={(checked) => void onToggleTool(selected, checked)}
                    />
                  </div>
                </div>

                <div className="timeline-item">
                  <div className="kv-block">
                    <span className="kv-label">{t("tools.schema")}</span>
                  </div>
                  <pre className="run-result mt-3 overflow-auto">{schemaText}</pre>
                </div>

                <div className="timeline-item">
                  <div className="kv-block">
                    <span className="kv-label">{t("tools.usedBy")}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(usage[selected.id] ?? []).length ? (
                      usage[selected.id].map((name) => (
                        <span key={name} className="pill pill-blue">{name}</span>
                      ))
                    ) : (
                      <span className="pill pill-purple">0</span>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className="wb-empty-state">
                <Empty description={t("tools.empty")} />
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
