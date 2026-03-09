import { Button, Empty, Input, Spin, message } from "antd";
import { useEffect, useMemo, useState } from "react";

import { listEvalDatasets, type EvalDatasetItem } from "../api/eval";
import { getRunLog, listRunLogs, type RunLogItem } from "../api/log";
import { useI18n } from "../i18n";

export function ObservabilityPage() {
  const { t, locale } = useI18n();
  const [runs, setRuns] = useState<RunLogItem[]>([]);
  const [datasets, setDatasets] = useState<EvalDatasetItem[]>([]);
  const [selectedRequestId, setSelectedRequestId] = useState<string>();
  const [selectedRun, setSelectedRun] = useState<RunLogItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [search, setSearch] = useState("");

  const filteredRuns = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return runs;
    return runs.filter((item) =>
      `${item.request_id} ${item.agent_id} ${item.input_text} ${item.output_text}`.toLowerCase().includes(keyword)
    );
  }, [runs, search]);

  const metrics = useMemo(() => {
    const base = filteredRuns.length ? filteredRuns : runs;
    if (!base.length) {
      return { successRate: 0, avgLatency: 0 };
    }

    const success = base.filter((item) => item.status === "success").length;
    const avgLatency = Math.round(base.reduce((sum, item) => sum + item.latency_ms, 0) / base.length);
    return {
      successRate: Math.round((success / base.length) * 100),
      avgLatency,
    };
  }, [filteredRuns, runs]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [runRows, datasetRows] = await Promise.all([listRunLogs(60), listEvalDatasets()]);
      setRuns(runRows);
      setDatasets(datasetRows);
      setSelectedRequestId((current) => current ?? runRows[0]?.request_id);
    } catch {
      message.error(t("common.loadFailed"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    if (!selectedRequestId) {
      setSelectedRun(null);
      return;
    }

    const fallback = runs.find((item) => item.request_id === selectedRequestId) ?? null;
    setSelectedRun(fallback);
    setDetailLoading(true);

    void getRunLog(selectedRequestId)
      .then((detail) => setSelectedRun(detail))
      .catch(() => {
        if (!fallback) {
          message.error(t("common.loadFailed"));
        }
      })
      .finally(() => setDetailLoading(false));
  }, [selectedRequestId, runs, t]);

  useEffect(() => {
    if (!filteredRuns.length) {
      setSelectedRequestId(undefined);
      setSelectedRun(null);
      return;
    }

    if (!selectedRequestId || !filteredRuns.some((item) => item.request_id === selectedRequestId)) {
      setSelectedRequestId(filteredRuns[0]?.request_id);
    }
  }, [filteredRuns, selectedRequestId]);

  return (
    <div className="workspace-page">
      <div className="surface-panel workspace-toolbar">
        <div>
          <div className="wb-section-eyebrow">{t("layout.menu.observability")}</div>
          <h1 className="page-title">{t("observability.title")}</h1>
          <p className="page-desc">{t("observability.description")}</p>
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

      <div className="observability-grid">
        <aside className="surface-panel panel-scroll observability-rail-panel">
          <div className="panel-stack">
            <div className="panel-head">
              <div>
                <div className="wb-section-eyebrow">{t("observability.runsTitle")}</div>
                <h3 className="panel-title">{t("observability.runsTitle")}</h3>
                <p className="panel-desc">{filteredRuns.length}</p>
              </div>
            </div>

            {loading ? (
              <div className="wb-empty-state">
                <Spin />
              </div>
            ) : filteredRuns.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("observability.emptyRuns")} />
            ) : (
              <div className="list-rail !p-0">
                {filteredRuns.map((item) => (
                  <button
                    key={item.request_id}
                    type="button"
                    className={`list-item text-left ${selectedRequestId === item.request_id ? "active" : ""}`}
                    onClick={() => setSelectedRequestId(item.request_id)}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <strong>{item.request_id.slice(0, 8)}</strong>
                      <span className={`pill ${item.status === "success" ? "pill-sage" : "pill-purple"}`}>
                        {item.status}
                      </span>
                    </div>
                    <div className="mt-2 text-sm text-[var(--text-muted)] break-all">{item.agent_id}</div>
                    <div className="mt-3 flex items-center justify-between gap-3 text-xs text-[var(--text-soft)]">
                      <span>{new Date(item.created_at).toLocaleString(locale)}</span>
                      <span>{item.latency_ms} ms</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>

        <section className="surface-panel panel-scroll observability-detail-panel">
          <div className="panel-stack">
            <div className="panel-head">
              <div>
                <div className="wb-section-eyebrow">{t("observability.detailTitle")}</div>
                <h3 className="panel-title">{selectedRun?.request_id || t("observability.emptyDetail")}</h3>
                <p className="panel-desc">{selectedRun?.agent_id || t("observability.emptyDetail")}</p>
              </div>
            </div>

            {detailLoading ? (
              <div className="wb-empty-state">
                <Spin />
              </div>
            ) : selectedRun ? (
              <div className="observability-detail-stack">
                <div className="metric-grid">
                  <div className="metric-card">
                    <p className="metric-label">{t("common.status")}</p>
                    <p className="metric-value">{selectedRun.status}</p>
                  </div>
                  <div className="metric-card">
                    <p className="metric-label">{t("observability.latency")}</p>
                    <p className="metric-value">{selectedRun.latency_ms} ms</p>
                  </div>
                </div>

                <div className="timeline-item">
                  <div className="kv-block">
                    <span className="kv-label">{t("observability.input")}</span>
                    <span className="kv-value wb-prewrap">{selectedRun.input_text}</span>
                  </div>
                </div>

                <div className="timeline-item">
                  <div className="kv-block">
                    <span className="kv-label">{t("observability.output")}</span>
                    <span className="kv-value wb-prewrap">{selectedRun.output_text}</span>
                  </div>
                </div>

                <div className="timeline-item">
                  <div className="kv-block">
                    <span className="kv-label">{t("observability.rag")}</span>
                  </div>
                  <pre className="run-result mt-3 overflow-auto">
                    {JSON.stringify(selectedRun.rag_context_json ?? [], null, 2)}
                  </pre>
                </div>

                <div className="timeline-item">
                  <div className="kv-block">
                    <span className="kv-label">{t("observability.toolTrace")}</span>
                  </div>
                  <pre className="run-result mt-3 overflow-auto">
                    {JSON.stringify(selectedRun.tool_trace_json ?? [], null, 2)}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="wb-empty-state">
                <Empty description={t("observability.emptyDetail")} />
              </div>
            )}
          </div>
        </section>

        <aside className="surface-panel panel-scroll observability-side-panel">
          <div className="panel-stack">
            <div className="timeline-item">
              <div className="wb-section-eyebrow">{t("observability.metricsTitle")}</div>
              <div className="metric-grid mt-4">
                <div className="metric-card">
                  <p className="metric-label">{t("observability.successRate")}</p>
                  <p className="metric-value">{metrics.successRate}%</p>
                </div>
                <div className="metric-card">
                  <p className="metric-label">{t("observability.avgLatency")}</p>
                  <p className="metric-value">{metrics.avgLatency} ms</p>
                </div>
              </div>
            </div>

            <div className="timeline-item">
              <div className="wb-section-eyebrow">{t("observability.evaluationTitle")}</div>
              <h3 className="panel-title !mt-2">{t("observability.evaluationTitle")}</h3>
              <div className="timeline-list mt-4">
                {datasets.length === 0 ? (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("observability.recentDatasets")} />
                ) : (
                  datasets.map((item) => (
                    <div key={item.id} className="rounded-2xl bg-[rgba(244,239,232,0.56)] p-4">
                      <div className="flex items-start justify-between gap-3">
                        <strong>{item.name}</strong>
                        <span className="pill pill-blue">Eval</span>
                      </div>
                      <div className="mt-3 text-sm text-[var(--text-muted)]">
                        {item.description || t("common.noDescription")}
                      </div>
                      <div className="mt-3 text-xs text-[var(--text-soft)]">
                        {new Date(item.created_at).toLocaleString(locale)}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
