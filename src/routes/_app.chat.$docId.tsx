import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useMemo, useState } from "react";
import { ArrowLeft, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
  type PromptInputMessage,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";

export const Route = createFileRoute("/_app/chat/$docId")({
  head: () => ({ meta: [{ title: "Chat — StudyAI" }] }),
  component: ChatPage,
});

function ChatPage() {
  const { docId } = Route.useParams();

  const doc = useQuery({
    queryKey: ["document", docId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select("id, title, file_type")
        .eq("id", docId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const history = useQuery({
    queryKey: ["chat-messages", docId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("chat_messages")
        .select("id, role, content, created_at")
        .eq("document_id", docId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  const initialMessages = useMemo<UIMessage[]>(
    () =>
      (history.data ?? []).map((m) => ({
        id: m.id,
        role: m.role === "user" ? "user" : "assistant",
        parts: [{ type: "text", text: m.content }],
      })),
    [history.data],
  );

  if (history.isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;

  return (
    <ChatWindow
      key={docId}
      docId={docId}
      title={doc.data?.title ?? "Document"}
      initial={initialMessages}
    />
  );
}

function ChatWindow({
  docId,
  title,
  initial,
}: {
  docId: string;
  title: string;
  initial: UIMessage[];
}) {
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        prepareSendMessagesRequest: async ({ messages }) => {
          const { data } = await supabase.auth.getSession();
          const headers: Record<string, string> = {};
          if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
          return { body: { messages, documentId: docId }, headers };
        },
      }),
    [docId],
  );

  const { messages, sendMessage, status, error } = useChat({
    id: docId,
    messages: initial,
    transport,
  });
  const [text, setText] = useState("");

  async function handleSubmit(message: PromptInputMessage) {
    const value = (message.text ?? text).trim();
    if (!value) return;
    setText("");
    await sendMessage({ text: value });
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-8rem)] w-full max-w-5xl flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link to="/documents" className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <FileText className="h-3.5 w-3.5" /> Chatting with
            </div>
            <h1 className="font-display text-2xl">{title}</h1>
          </div>
        </div>
      </div>

      <Conversation className="flex-1 rounded-xl border border-border bg-card">
        <ConversationContent>
          {messages.length === 0 && (
            <div className="py-16 text-center text-sm text-muted-foreground">
              Ask anything about this document to get started.
            </div>
          )}
          {messages.map((m) => {
            const content = m.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
            return (
              <Message key={m.id} from={m.role === "user" ? "user" : "assistant"}>
                <MessageContent>
                  {m.role === "assistant" ? <MessageResponse>{content}</MessageResponse> : content}
                </MessageContent>
              </Message>
            );
          })}
          {status === "submitted" && <Shimmer>Thinking…</Shimmer>}
          {error && <div className="text-sm text-destructive">Error: {error.message}</div>}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <PromptInput onSubmit={handleSubmit}>
        <PromptInputTextarea
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ask about this document…"
        />
        <PromptInputFooter className="justify-end">
          <PromptInputSubmit status={status} disabled={!text.trim()} />
        </PromptInputFooter>
      </PromptInput>
    </div>
  );
}
