import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useMemo, useState } from "react";
import { ArrowLeft, FileText, PanelLeft, PanelRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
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
import { ConversationPanel } from "@/components/chat/conversation-panel";
import { DocViewer, type ViewerDoc } from "@/components/chat/doc-viewer";

export const Route = createFileRoute("/_app/chat/$docId")({
  head: () => ({ meta: [{ title: "Chat - DocTutor" }] }),
  component: ChatPage,
});

function ChatPage() {
  const { docId } = Route.useParams();

  const doc = useQuery({
    queryKey: ["document", docId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select("id, title, file_type, file_path, extracted_text")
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
      (history.data ?? []).map((message) => ({
        id: message.id,
        role: message.role === "user" ? "user" : "assistant",
        parts: [{ type: "text", text: message.content }],
      })),
    [history.data],
  );

  if (history.isLoading || doc.isLoading)
    return <p className="text-sm text-muted-foreground">Loading...</p>;

  const viewerDoc: ViewerDoc = doc.data ?? {
    id: docId,
    title: "Document",
    file_type: "txt",
    file_path: "",
    extracted_text: null,
  };

  return <ChatWindow key={docId} docId={docId} doc={viewerDoc} initial={initialMessages} />;
}

function ChatWindow({
  docId,
  doc,
  initial,
}: {
  docId: string;
  doc: ViewerDoc;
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

  const { messages, sendMessage, setMessages, status, error } = useChat({
    id: docId,
    messages: initial,
    transport,
  });
  const [text, setText] = useState("");
  const [conversationsOpen, setConversationsOpen] = useState(false);
  const [documentOpen, setDocumentOpen] = useState(false);

  async function handleSubmit(message: PromptInputMessage) {
    const value = (message.text ?? text).trim();
    if (!value) return;
    setText("");
    await sendMessage({ text: value });
  }

  const conversationPanel = (
    <ConversationPanel
      activeDocId={docId}
      onSelect={() => setConversationsOpen(false)}
      onClearActive={() => setMessages([])}
    />
  );

  return (
    <div className="mx-auto flex h-[calc(100dvh-7rem)] min-h-[420px] w-full max-w-[1720px] min-w-0 flex-col gap-3 sm:h-[calc(100dvh-8.5rem)]">
      <div className="flex min-w-0 items-center gap-2">
        <Button asChild variant="ghost" size="icon" className="shrink-0">
          <Link to="/chat" aria-label="Back to chats">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs text-muted-foreground sm:text-sm">
            <FileText className="h-3.5 w-3.5" /> Chatting with
          </div>
          <h1 className="truncate font-display text-lg sm:text-2xl">{doc.title}</h1>
        </div>
        <Button
          variant="outline"
          size="icon"
          onClick={() => setConversationsOpen(true)}
          className="shrink-0 xl:hidden"
          aria-label="Open conversations"
        >
          <PanelLeft className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          onClick={() => setDocumentOpen(true)}
          className="shrink-0 2xl:hidden"
          aria-label="Open document"
        >
          <PanelRight className="h-4 w-4" />
        </Button>
      </div>

      <div className="grid min-h-0 min-w-0 flex-1 gap-3 xl:grid-cols-[260px_minmax(0,1fr)] 2xl:grid-cols-[260px_minmax(420px,1fr)_minmax(320px,420px)]">
        <aside className="hidden min-h-0 overflow-hidden rounded-xl border border-border bg-card xl:block">
          {conversationPanel}
        </aside>

        <section className="flex min-h-0 min-w-0 flex-col gap-3">
          <Conversation className="min-h-0 flex-1 rounded-xl border border-border bg-card">
            <ConversationContent className="px-3 py-4 sm:px-5">
              {messages.length === 0 && (
                <div className="py-12 text-center text-sm text-muted-foreground sm:py-16">
                  Ask anything about this document to get started.
                </div>
              )}
              {messages.map((message) => {
                const content = message.parts
                  .map((part) => (part.type === "text" ? part.text : ""))
                  .join("");
                return (
                  <Message
                    key={message.id}
                    from={message.role === "user" ? "user" : "assistant"}
                    className="max-w-[92%] sm:max-w-[85%]"
                  >
                    <MessageContent>
                      {message.role === "assistant" ? (
                        <MessageResponse>{content}</MessageResponse>
                      ) : (
                        content
                      )}
                    </MessageContent>
                  </Message>
                );
              })}
              {status === "submitted" && <Shimmer>Thinking...</Shimmer>}
              {error && <div className="text-sm text-destructive">Error: {error.message}</div>}
            </ConversationContent>
            <ConversationScrollButton />
          </Conversation>

          <PromptInput onSubmit={handleSubmit} className="mobile-safe-bottom shrink-0">
            <PromptInputTextarea
              autoFocus
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Ask about this document..."
            />
            <PromptInputFooter className="justify-end">
              <PromptInputSubmit status={status} disabled={!text.trim()} />
            </PromptInputFooter>
          </PromptInput>
        </section>

        <aside className="hidden min-h-0 overflow-hidden rounded-xl border border-border bg-card 2xl:block">
          <DocViewer doc={doc} page={1} />
        </aside>
      </div>

      <Sheet open={conversationsOpen} onOpenChange={setConversationsOpen}>
        <SheetContent side="left" className="w-[min(92vw,340px)] max-w-none p-0">
          <SheetTitle className="sr-only">Conversations</SheetTitle>
          {conversationPanel}
        </SheetContent>
      </Sheet>

      <Sheet open={documentOpen} onOpenChange={setDocumentOpen}>
        <SheetContent
          side="right"
          className="w-full max-w-none p-0 sm:w-[min(92vw,720px)] sm:max-w-none"
        >
          <SheetTitle className="sr-only">Document viewer</SheetTitle>
          <DocViewer doc={doc} page={1} onClose={() => setDocumentOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
