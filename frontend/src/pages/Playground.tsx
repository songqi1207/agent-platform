import { Badge, Button, Card, Collapse, Input, Space, Tag, Timeline, Typography } from "antd";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";

import { getAgent } from "../api/agent";
import { createChatCompletion, getConversation } from "../api/chat";
import { getRunLog, type RunLogItem } from "../api/log";
import { listAgentKnowledgeBases } from "../api/knowledge";
import { listAgentTools } from "../api/tool";
import { PageHeader } from "../components/PageHeader";
import type { AgentItem } from "../types/agent";
import type { ChatMessage } from "../types/chat";

function genSessionId() {
  return `s_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
}

export function PlaygroundPage() {
  const { agentId } = useParams();
  const [agent, setAgent] = useState<AgentItem | null>(null);
  const [sessionId, setSessionId] = useState(genSessionId());
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [boundToolCount, setBoundToolCount] = useState(0);
  const [boundKbCount, setBoundKbCount] = useState(0);
  const [lastRunLog, setLastRunLog] = useState<RunLogItem | null>(null);

  useEffect(() => {
    if (!agentId) return;
    (async () => {
      const [agentData, agentTools, agentKnowledge] = await Promise.all([
        getAgent(agentId),
        listAgentTools(agentId).catch(() => []),
        listAgentKnowledgeBases(agentId).catch(() => []),
      ]);
      setAgent(agentData);
      setBoundToolCount(agentTools.length);
      setBoundKbCount(agentKnowledge.length);
    })();
  }, [agentId]);

  const canSend = useMemo(() => !!agentId && input.trim().length > 0, [agentId, input]);

  const reloadConversation = async (nextSessionId: string) => {
    if (!agentId) return;
    const convo = await getConversation(nextSessionId, agentId);
    setMessages(convo.messages);
  };

  const onSend = async () => {
    if (!agentId || !canSend) return;
    setSending(true);
    try {
      const resp = await createChatCompletion({
        agent_id: agentId,
        session_id: sessionId,
        message: input,
      });
      setInput("");
      if (resp.session_id !== sessionId) {
        setSessionId(resp.session_id);
      }
      await reloadConversation(resp.session_id);
      const runLog = await getRunLog(resp.request_id).catch(() => null);
      setLastRunLog(runLog);
    } finally {
      setSending(false);
    }
  };

  const onNewSession = () => {
    setSessionId(genSessionId());
    setMessages([]);
    setLastRunLog(null);
  };

  return (
    <div>
      <PageHeader title="Playground" description="Debug chat, tools and RAG execution trace." />

      <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
        <Card className="rounded-3xl">
          {agent ? (
            <Space direction="vertical" size={10} style={{ width: "100%" }}>
              <Typography.Title level={5} style={{ margin: 0 }}>
                {agent.name}
              </Typography.Title>
              <Typography.Paragraph style={{ marginBottom: 0, color: "var(--text-muted)" }}>
                {agent.description || "No description"}
              </Typography.Paragraph>
              <Tag>Model: {agent.model_name}</Tag>
              <Tag>Temperature: {agent.temperature}</Tag>
              <Tag color={agent.use_rag ? "blue" : "default"}>RAG {agent.use_rag ? "ON" : "OFF"}</Tag>
              <Tag color={agent.allow_tools ? "cyan" : "default"}>
                Tools {agent.allow_tools ? "ON" : "OFF"}
              </Tag>
              <Tag>Bound Tools: {boundToolCount}</Tag>
              <Tag>Bound Knowledge: {boundKbCount}</Tag>
              <Typography.Text code>session_id: {sessionId}</Typography.Text>
              <Button onClick={onNewSession}>New Session</Button>
            </Space>
          ) : (
            "Loading..."
          )}
        </Card>

        <Card className="rounded-3xl">
          <div className="chat-scroll mb-3 space-y-3">
            {messages.map((item) => {
              const isUser = item.role === "user";
              const bubbleClass = isUser
                ? "chat-bubble chat-bubble-user ml-auto"
                : item.role === "tool"
                  ? "chat-bubble chat-bubble-tool"
                  : "chat-bubble chat-bubble-assistant";

              return (
                <div key={item.id} className={isUser ? "text-right" : "text-left"}>
                  <div className="mb-1 text-xs text-slate-500">{item.role}</div>
                  <div className={bubbleClass}>{item.content}</div>
                </div>
              );
            })}
          </div>

          <Space.Compact style={{ width: "100%" }}>
            <Input
              size="large"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Try: what time is it / search AI Agent / answer with knowledge base"
              className="!rounded-l-full"
              onPressEnter={onSend}
            />
            <Button
              type="primary"
              size="large"
              loading={sending}
              disabled={!canSend}
              onClick={onSend}
              className="!rounded-r-full !px-6"
            >
              Send
            </Button>
          </Space.Compact>

          <Collapse
            className="mt-4 rounded-2xl"
            items={[
              {
                key: "trace",
                label: "Execution Trace",
                children: (
                  <Timeline
                    items={[
                      {
                        color: "blue",
                        children: `session=${sessionId}`,
                      },
                      {
                        color: agent?.use_rag ? "blue" : "gray",
                        children: `RAG chunks: ${lastRunLog?.rag_context_json?.length ?? 0}`,
                      },
                      {
                        color: agent?.allow_tools ? "cyan" : "gray",
                        children: `Tool calls: ${lastRunLog?.tool_trace_json?.length ?? 0}`,
                      },
                      {
                        color: lastRunLog?.status === "success" ? "green" : "red",
                        children: (
                          <span>
                            status=
                            <Badge
                              status={lastRunLog?.status === "success" ? "success" : "error"}
                              text={lastRunLog?.status || "unknown"}
                            />
                            , latency={lastRunLog?.latency_ms ?? 0}ms
                          </span>
                        ),
                      },
                    ]}
                  />
                ),
              },
              {
                key: "details",
                label: "Tool and Retrieval Details",
                children: (
                  <div className="space-y-3">
                    <div>
                      <Typography.Text strong>Tool Trace</Typography.Text>
                      <pre className="mt-2 overflow-auto rounded-xl bg-slate-900 p-3 text-xs text-slate-100">
                        {JSON.stringify(lastRunLog?.tool_trace_json ?? [], null, 2)}
                      </pre>
                    </div>
                    <div>
                      <Typography.Text strong>RAG Context</Typography.Text>
                      <pre className="mt-2 overflow-auto rounded-xl bg-slate-900 p-3 text-xs text-slate-100">
                        {JSON.stringify(lastRunLog?.rag_context_json ?? [], null, 2)}
                      </pre>
                    </div>
                  </div>
                ),
              },
            ]}
          />
        </Card>
      </div>
    </div>
  );
}

