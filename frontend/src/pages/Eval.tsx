import { Button, Card, Form, Grid, Input, Select, Space, Table, Typography, message } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useEffect, useState } from "react";

import { listAgents } from "../api/agent";
import { PageHeader } from "../components/PageHeader";
import { useI18n } from "../i18n";
import {
  createEvalDataset,
  getEvalResults,
  listEvalDatasets,
  runEval,
  type EvalDatasetItem,
  type EvalResultResponse,
} from "../api/eval";

interface DatasetFormValues {
  name: string;
  description: string;
  cases_json: string;
}

export function EvalPage() {
  const screens = Grid.useBreakpoint();
  const { t } = useI18n();
  const [datasetForm] = Form.useForm<DatasetFormValues>();
  const [datasets, setDatasets] = useState<EvalDatasetItem[]>([]);
  const [agents, setAgents] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedDataset, setSelectedDataset] = useState<string>();
  const [selectedAgent, setSelectedAgent] = useState<string>();
  const [result, setResult] = useState<EvalResultResponse | null>(null);
  const [running, setRunning] = useState(false);

  const loadData = async () => {
    const [ds, allAgents] = await Promise.all([listEvalDatasets(), listAgents()]);
    setDatasets(ds);
    setAgents(allAgents.map((a) => ({ id: a.id, name: a.name })));
  };

  useEffect(() => {
    loadData();
  }, []);

  const onCreateDataset = async () => {
    const values = await datasetForm.validateFields();
    let cases: Array<{ question: string; expected_answer: string; reference_keywords: string[] }> = [];
    try {
      const raw = values.cases_json?.trim();
      cases = raw ? JSON.parse(raw) : [];
    } catch {
      message.error(t("eval.invalidCases"));
      return;
    }
    await createEvalDataset({
      name: values.name,
      description: values.description,
      cases,
    });
    message.success(t("eval.datasetCreated"));
    datasetForm.resetFields();
    loadData();
  };

  const onRun = async () => {
    if (!selectedDataset || !selectedAgent) {
      message.error(t("eval.selectDatasetAndAgent"));
      return;
    }
    setRunning(true);
    try {
      const run = await runEval({
        dataset_id: selectedDataset,
        agent_id: selectedAgent,
      });
      const details = await getEvalResults(run.task_id);
      setResult(details);
      message.success(t("eval.runDone", { score: details.average_score }));
    } finally {
      setRunning(false);
    }
  };

  const columns: ColumnsType<EvalResultResponse["items"][number]> = [
    { title: t("eval.case"), dataIndex: "case_id", key: "case_id", width: 80 },
    { title: t("eval.question"), dataIndex: "question", key: "question", width: 260 },
    { title: t("eval.score"), dataIndex: "score", key: "score", width: 100 },
    { title: t("eval.reason"), dataIndex: "reason", key: "reason", width: 300 },
    { title: t("eval.answer"), dataIndex: "answer", key: "answer" },
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <PageHeader title={t("eval.title")} description={t("eval.description")} />

      <Card title={t("eval.createTitle")} className="rounded-2xl">
        <Form layout="vertical" form={datasetForm}>
          <Form.Item name="name" label={t("common.name")} rules={[{ required: true, message: t("agentEdit.nameRequired") }]}>
            <Input placeholder={t("eval.datasetNamePlaceholder")} />
          </Form.Item>
          <Form.Item name="description" label={t("common.description")}>
            <Input placeholder={t("eval.datasetDescriptionPlaceholder")} />
          </Form.Item>
          <Form.Item
            name="cases_json"
            label={t("eval.casesLabel")}
            tooltip={t("eval.casesTooltip")}
          >
            <Input.TextArea rows={6} />
          </Form.Item>
          <Button type="primary" onClick={onCreateDataset} block={!screens.md}>
            {t("eval.createDataset")}
          </Button>
        </Form>
      </Card>

      <Card title={t("eval.runTitle")} className="rounded-2xl">
        <Space direction={!screens.md ? "vertical" : "horizontal"} align={!screens.md ? "stretch" : "center"} wrap={screens.md}>
          <Select
            placeholder={t("eval.selectDataset")}
            style={{ width: screens.md ? 260 : "100%" }}
            value={selectedDataset}
            onChange={setSelectedDataset}
            options={datasets.map((d) => ({ label: d.name, value: d.id }))}
          />
          <Select
            placeholder={t("eval.selectAgent")}
            style={{ width: screens.md ? 260 : "100%" }}
            value={selectedAgent}
            onChange={setSelectedAgent}
            options={agents.map((a) => ({ label: a.name, value: a.id }))}
          />
          <Button type="primary" loading={running} onClick={onRun} block={!screens.md}>
            {t("common.run")}
          </Button>
        </Space>
        {result ? (
          <Typography.Paragraph style={{ marginTop: 12 }}>
            {t("eval.task")}: {result.task_id} | {t("common.status")}:{" "}
            {result.status === "success" ? t("common.success") : result.status} | {t("eval.average")}:{" "}
            {result.average_score}
          </Typography.Paragraph>
        ) : null}
      </Card>

      {screens.md ? (
        <Card title={t("eval.resultsTitle")} className="table-shell rounded-2xl">
          <Table rowKey="case_id" columns={columns} dataSource={result?.items || []} scroll={{ x: 920 }} />
        </Card>
      ) : (
        <Card title={t("eval.resultsTitle")} className="rounded-2xl">
          <div className="grid gap-4">
            {(result?.items || []).map((item) => (
              <Card key={item.case_id} size="small" className="rounded-2xl">
                <Space direction="vertical" size={8} style={{ width: "100%" }}>
                  <Typography.Text strong>
                    {t("eval.case")}: {item.case_id}
                  </Typography.Text>
                  <Typography.Paragraph style={{ marginBottom: 0 }}>
                    <strong>{t("eval.question")}:</strong> {item.question}
                  </Typography.Paragraph>
                  <Typography.Text>
                    <strong>{t("eval.score")}:</strong> {item.score}
                  </Typography.Text>
                  <Typography.Paragraph style={{ marginBottom: 0 }}>
                    <strong>{t("eval.reason")}:</strong> {item.reason}
                  </Typography.Paragraph>
                  <Typography.Paragraph style={{ marginBottom: 0 }}>
                    <strong>{t("eval.answer")}:</strong> {item.answer}
                  </Typography.Paragraph>
                </Space>
              </Card>
            ))}
          </div>
        </Card>
      )}
    </Space>
  );
}
