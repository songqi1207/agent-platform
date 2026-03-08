import { Button, Card, Form, Input, Select, Space, Table, Typography, message } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useEffect, useState } from "react";

import { listAgents } from "../api/agent";
import { PageHeader } from "../components/PageHeader";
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
      message.error("cases_json must be a valid JSON array");
      return;
    }
    await createEvalDataset({
      name: values.name,
      description: values.description,
      cases,
    });
    message.success("Dataset created");
    datasetForm.resetFields();
    loadData();
  };

  const onRun = async () => {
    if (!selectedDataset || !selectedAgent) {
      message.error("Select dataset and agent");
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
      message.success(`Evaluation done. Avg score: ${details.average_score}`);
    } finally {
      setRunning(false);
    }
  };

  const columns: ColumnsType<EvalResultResponse["items"][number]> = [
    { title: "Case", dataIndex: "case_id", key: "case_id", width: 80 },
    { title: "Question", dataIndex: "question", key: "question", width: 260 },
    { title: "Score", dataIndex: "score", key: "score", width: 100 },
    { title: "Reason", dataIndex: "reason", key: "reason", width: 300 },
    { title: "Answer", dataIndex: "answer", key: "answer" },
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <PageHeader title="Evaluation" description="Create datasets and run batch quality checks for agents." />

      <Card title="Create Evaluation Dataset" className="rounded-2xl">
        <Form layout="vertical" form={datasetForm}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: "Name is required" }]}>
            <Input placeholder="support_eval_v1" />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input placeholder="basic qa quality test" />
          </Form.Item>
          <Form.Item
            name="cases_json"
            label="Cases (JSON array)"
            tooltip='Example: [{"question":"what time is it","expected_answer":"contains time","reference_keywords":["time","now"]}]'
          >
            <Input.TextArea rows={6} />
          </Form.Item>
          <Button type="primary" onClick={onCreateDataset}>
            Create Dataset
          </Button>
        </Form>
      </Card>

      <Card title="Run Evaluation" className="rounded-2xl">
        <Space wrap>
          <Select
            placeholder="Select dataset"
            style={{ width: 260 }}
            value={selectedDataset}
            onChange={setSelectedDataset}
            options={datasets.map((d) => ({ label: d.name, value: d.id }))}
          />
          <Select
            placeholder="Select agent"
            style={{ width: 260 }}
            value={selectedAgent}
            onChange={setSelectedAgent}
            options={agents.map((a) => ({ label: a.name, value: a.id }))}
          />
          <Button type="primary" loading={running} onClick={onRun}>
            Run
          </Button>
        </Space>
        {result ? (
          <Typography.Paragraph style={{ marginTop: 12 }}>
            Task: {result.task_id} | Status: {result.status} | Average: {result.average_score}
          </Typography.Paragraph>
        ) : null}
      </Card>

      <Card title="Evaluation Results" className="rounded-2xl">
        <Table rowKey="case_id" columns={columns} dataSource={result?.items || []} />
      </Card>
    </Space>
  );
}
