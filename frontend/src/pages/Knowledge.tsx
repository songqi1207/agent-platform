import { LinkOutlined, PlusOutlined, UploadOutlined } from "@ant-design/icons";
import {
  Button,
  Empty,
  Form,
  Input,
  Modal,
  Select,
  Tabs,
  Typography,
  Upload,
  message,
} from "antd";
import type { RcFile } from "antd/es/upload/interface";
import { useEffect, useMemo, useState } from "react";

import { listAgents } from "../api/agent";
import {
  bindKnowledgeBase,
  createKnowledgeBase,
  indexKnowledgeDocument,
  listKnowledgeBases,
  listKnowledgeDocuments,
  retrieveKnowledge,
  uploadKnowledgeDocument,
  type KnowledgeBaseItem,
  type KnowledgeDocumentItem,
  type RetrievalItem,
} from "../api/knowledge";
import { useI18n } from "../i18n";

interface CreateKnowledgeValues {
  name: string;
  description: string;
}

interface BindValues {
  agentId: string;
}

export function KnowledgePage() {
  const { t, locale } = useI18n();
  const [bases, setBases] = useState<KnowledgeBaseItem[]>([]);
  const [documents, setDocuments] = useState<KnowledgeDocumentItem[]>([]);
  const [agents, setAgents] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedBaseId, setSelectedBaseId] = useState<string>();
  const [selectedDocId, setSelectedDocId] = useState<string>();
  const [retrievalQuery, setRetrievalQuery] = useState("");
  const [retrievalItems, setRetrievalItems] = useState<RetrievalItem[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [bindOpen, setBindOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [binding, setBinding] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [retrieving, setRetrieving] = useState(false);
  const [createForm] = Form.useForm<CreateKnowledgeValues>();
  const [bindForm] = Form.useForm<BindValues>();

  const selectedBase = useMemo(
    () => bases.find((item) => item.id === selectedBaseId) ?? null,
    [bases, selectedBaseId]
  );
  const selectedDoc = useMemo(
    () => documents.find((item) => item.id === selectedDocId) ?? null,
    [documents, selectedDocId]
  );

  const loadBases = async () => {
    try {
      const [knowledgeBases, agentRows] = await Promise.all([listKnowledgeBases(), listAgents()]);
      setBases(knowledgeBases);
      setAgents(agentRows.map((item) => ({ id: item.id, name: item.name })));
      setSelectedBaseId((current) => current ?? knowledgeBases[0]?.id);
    } catch {
      message.error(t("common.loadFailed"));
    }
  };

  const loadDocuments = async (knowledgeBaseId: string) => {
    setLoadingDocs(true);
    try {
      const rows = await listKnowledgeDocuments(knowledgeBaseId);
      setDocuments(rows);
      setSelectedDocId(rows[0]?.id);
    } catch {
      message.error(t("common.loadFailed"));
    } finally {
      setLoadingDocs(false);
    }
  };

  useEffect(() => {
    void loadBases();
  }, []);

  useEffect(() => {
    if (!selectedBaseId) {
      setDocuments([]);
      setSelectedDocId(undefined);
      return;
    }
    void loadDocuments(selectedBaseId);
  }, [selectedBaseId]);

  const onCreateBase = async () => {
    const values = await createForm.validateFields();
    setCreating(true);
    try {
      const created = await createKnowledgeBase({
        name: values.name.trim(),
        description: values.description?.trim() ?? "",
      });
      message.success(t("common.createSuccess"));
      setCreateOpen(false);
      createForm.resetFields();
      await loadBases();
      setSelectedBaseId(created.id);
    } catch {
      message.error(t("common.saveFailed"));
    } finally {
      setCreating(false);
    }
  };

  const onBind = async () => {
    if (!selectedBaseId) {
      message.error(t("knowledge.selectBase"));
      return;
    }
    const values = await bindForm.validateFields();
    setBinding(true);
    try {
      await bindKnowledgeBase(values.agentId, selectedBaseId);
      message.success(t("knowledge.boundSuccess"));
      setBindOpen(false);
      bindForm.resetFields();
    } catch {
      message.error(t("common.saveFailed"));
    } finally {
      setBinding(false);
    }
  };

  const onUpload = async (file: RcFile) => {
    if (!selectedBaseId) {
      message.error(t("knowledge.selectBase"));
      return false;
    }
    setUploading(true);
    try {
      await uploadKnowledgeDocument({ knowledge_base_id: selectedBaseId, file });
      message.success(t("knowledge.uploaded"));
      await loadDocuments(selectedBaseId);
    } catch {
      message.error(t("common.saveFailed"));
    } finally {
      setUploading(false);
    }
    return false;
  };

  const onIndexDocument = async (docId: string) => {
    try {
      await indexKnowledgeDocument(docId);
      message.success(t("knowledge.indexedSuccess"));
      if (selectedBaseId) {
        await loadDocuments(selectedBaseId);
      }
    } catch {
      message.error(t("common.saveFailed"));
    }
  };

  const onRetrieve = async () => {
    if (!selectedBaseId) {
      message.error(t("knowledge.selectBase"));
      return;
    }
    const query = retrievalQuery.trim();
    if (!query) return;
    setRetrieving(true);
    try {
      const result = await retrieveKnowledge({
        query,
        knowledge_base_ids: [selectedBaseId],
        top_k: 5,
      });
      setRetrievalItems(result.items);
    } catch {
      message.error(t("common.loadFailed"));
    } finally {
      setRetrieving(false);
    }
  };

  return (
    <div className="workspace-page">
      <div className="surface-panel workspace-toolbar">
        <div>
          <div className="wb-section-eyebrow">{t("layout.menu.knowledge")}</div>
          <h1 className="page-title">{t("knowledge.title")}</h1>
          <p className="page-desc">{t("knowledge.description")}</p>
        </div>
        <div className="workspace-toolbar-actions">
          <Button icon={<LinkOutlined />} onClick={() => setBindOpen(true)} disabled={!selectedBaseId}>
            {t("knowledge.bindApp")}
          </Button>
          <Button icon={<PlusOutlined />} type="primary" onClick={() => setCreateOpen(true)}>
            {t("knowledge.newBase")}
          </Button>
        </div>
      </div>

      <div className="knowledge-grid">
        <aside className="surface-panel panel-scroll knowledge-rail-panel">
          <div className="panel-stack">
            <div className="panel-head">
              <div>
                <h3 className="panel-title">{t("knowledge.title")}</h3>
                <p className="panel-desc">{bases.length}</p>
              </div>
            </div>

            {bases.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("knowledge.noBase")} />
            ) : (
              <div className="list-rail !p-0">
                {bases.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`list-item text-left ${selectedBaseId === item.id ? "active" : ""}`}
                    onClick={() => setSelectedBaseId(item.id)}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <Typography.Text strong>{item.name}</Typography.Text>
                      <span className="pill pill-blue">KB</span>
                    </div>
                    <div className="mt-2 text-sm text-[var(--text-muted)]">{item.description || t("common.noDescription")}</div>
                    <div className="mt-3 text-xs text-[var(--text-soft)]">
                      {new Date(item.created_at).toLocaleDateString(locale)}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>

        <section className="surface-panel panel-scroll knowledge-main-panel">
          {!selectedBase ? (
            <div className="wb-empty-state">
              <Empty description={t("knowledge.noBase")} />
            </div>
          ) : (
            <div className="panel-stack">
              <div className="panel-head knowledge-inner-toolbar">
                <div>
                  <div className="wb-section-eyebrow">Knowledge Base</div>
                  <h3 className="panel-title">{selectedBase.name}</h3>
                  <p className="panel-desc">{selectedBase.description || t("common.noDescription")}</p>
                </div>
                <Upload beforeUpload={onUpload} showUploadList={false} maxCount={1}>
                  <Button type="primary" icon={<UploadOutlined />} loading={uploading}>
                    {t("knowledge.upload")}
                  </Button>
                </Upload>
              </div>

              <Tabs
                items={[
                  {
                    key: "documents",
                    label: t("knowledge.docsTab"),
                    children: documents.length === 0 ? (
                      <div className="space-y-4">
                        <div className="wb-empty-state !min-h-[160px]">
                          <div className="text-center text-sm text-[var(--text-muted)]">{t("knowledge.uploadHint")}</div>
                        </div>
                        <Empty description={loadingDocs ? t("common.loading") : t("knowledge.noDocs")} />
                      </div>
                    ) : (
                      <div className="timeline-list">
                        {documents.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            className={`list-item text-left ${selectedDocId === item.id ? "active" : ""}`}
                            onClick={() => setSelectedDocId(item.id)}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <Typography.Text strong>{item.name}</Typography.Text>
                              <span className={`pill ${item.status === "indexed" ? "pill-sage" : "pill-purple"}`}>
                                {item.status === "indexed" ? t("knowledge.indexed") : item.status}
                              </span>
                            </div>
                            <div className="mt-2 text-sm text-[var(--text-muted)]">{item.source_type}</div>
                            <div className="mt-4 flex items-center justify-between gap-3">
                              <span className="text-xs text-[var(--text-soft)]">
                                {new Date(item.updated_at).toLocaleString(locale)}
                              </span>
                              <Button
                                size="small"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  void onIndexDocument(item.id);
                                }}
                              >
                                {t("knowledge.index")}
                              </Button>
                            </div>
                          </button>
                        ))}
                      </div>
                    ),
                  },
                  {
                    key: "retrieval",
                    label: t("knowledge.retrievalTab"),
                    children: (
                      <div className="space-y-4">
                        <div className="chat-input-row !mt-0">
                          <Input.TextArea
                            autoSize={{ minRows: 2, maxRows: 4 }}
                            value={retrievalQuery}
                            onChange={(event) => setRetrievalQuery(event.target.value)}
                            placeholder={t("knowledge.retrievalPlaceholder")}
                          />
                          <Button type="primary" loading={retrieving} onClick={onRetrieve}>
                            {t("knowledge.runRetrieval")}
                          </Button>
                        </div>
                        {retrievalItems.length === 0 ? (
                          <Empty description={t("knowledge.retrievalEmpty")} />
                        ) : (
                          <div className="timeline-list">
                            {retrievalItems.map((item) => (
                              <div key={`${item.document_id}-${item.chunk_id}`} className="timeline-item">
                                <div className="flex items-center justify-between gap-3">
                                  <Typography.Text strong>{item.document_id}</Typography.Text>
                                  <span className="pill pill-blue">{item.score.toFixed(3)}</span>
                                </div>
                                <div className="mt-3 text-sm leading-6 text-[var(--text-muted)]">{item.text}</div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ),
                  },
                ]}
              />
            </div>
          )}
        </section>

        <aside className="surface-panel panel-scroll knowledge-inspector-panel">
          <div className="panel-stack">
            <div className="panel-head">
              <div>
                <div className="wb-section-eyebrow">{t("knowledge.detailsTitle")}</div>
                <h3 className="panel-title">{selectedBase?.name || t("knowledge.noBase")}</h3>
                <p className="panel-desc">{selectedDoc?.name || t("knowledge.detailEmpty")}</p>
              </div>
            </div>

            {selectedBase ? (
              <div className="timeline-item">
                <div className="kv-block">
                  <span className="kv-label">{t("common.name")}</span>
                  <span className="kv-value">{selectedBase.name}</span>
                </div>
                <div className="kv-block mt-4">
                  <span className="kv-label">{t("common.description")}</span>
                  <span className="kv-value">{selectedBase.description || t("common.noDescription")}</span>
                </div>
              </div>
            ) : null}

            {selectedDoc ? (
              <div className="timeline-item">
                <div className="kv-block">
                  <span className="kv-label">{t("common.name")}</span>
                  <span className="kv-value">{selectedDoc.name}</span>
                </div>
                <div className="kv-block mt-4">
                  <span className="kv-label">{t("knowledge.docStatus")}</span>
                  <span className="kv-value">{selectedDoc.status}</span>
                </div>
                <div className="kv-block mt-4">
                  <span className="kv-label">Path</span>
                  <span className="kv-value break-all">{selectedDoc.source_path}</span>
                </div>
              </div>
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("knowledge.detailEmpty")} />
            )}

            {retrievalItems.length ? (
              <div className="timeline-item">
                <Typography.Text strong>{t("knowledge.retrievalTab")}</Typography.Text>
                <div className="mt-3 space-y-3">
                  {retrievalItems.slice(0, 3).map((item) => (
                    <div
                      key={`detail-${item.document_id}-${item.chunk_id}`}
                      className="rounded-2xl bg-[rgba(244,239,232,0.56)] p-3 text-sm text-[var(--text-muted)]"
                    >
                      {item.text}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </aside>
      </div>

      <Modal
        open={createOpen}
        title={t("knowledge.createTitle")}
        onCancel={() => setCreateOpen(false)}
        onOk={onCreateBase}
        okText={t("common.create")}
        cancelText={t("common.cancel")}
        confirmLoading={creating}
      >
        <Form form={createForm} layout="vertical">
          <Form.Item name="name" label={t("common.name")} rules={[{ required: true }]}>
            <Input placeholder={t("knowledge.namePlaceholder")} />
          </Form.Item>
          <Form.Item name="description" label={t("common.description")}>
            <Input.TextArea rows={3} placeholder={t("knowledge.descriptionPlaceholder")} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={bindOpen}
        title={t("knowledge.bindTitle")}
        onCancel={() => setBindOpen(false)}
        onOk={onBind}
        okText={t("knowledge.bindApp")}
        cancelText={t("common.cancel")}
        confirmLoading={binding}
      >
        <Form form={bindForm} layout="vertical">
          <Form.Item name="agentId" label="Agent" rules={[{ required: true }]}>
            <Select options={agents.map((item) => ({ label: item.name, value: item.id }))} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
