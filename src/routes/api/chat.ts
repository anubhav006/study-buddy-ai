import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, streamText, type UIMessage } from "ai";
import { createAiProvider, DEFAULT_MODEL } from "@/lib/ai-gateway.server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Body = { messages?: UIMessage[]; documentId?: string };

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { messages, documentId } = (await request.json()) as Body;
        if (!Array.isArray(messages) || !documentId) {
          return new Response("Bad request", { status: 400 });
        }

        const auth = request.headers.get("authorization") ?? "";
        const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
        if (!token) return new Response("Unauthorized", { status: 401 });

        const supabase = createClient<Database>(
          process.env.SUPABASE_URL!,
          process.env.SUPABASE_PUBLISHABLE_KEY!,
          { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } },
        );

        const { data: doc, error } = await supabase
          .from("documents")
          .select("id, title, extracted_text, user_id")
          .eq("id", documentId)
          .maybeSingle();
        if (error || !doc) return new Response("Document not found", { status: 404 });

        const key = process.env.OPENROUTER_API_KEY?.trim();
        if (!key) {
          return new Response(
            "Missing OPENROUTER_API_KEY. Add an OpenRouter API key to your .env file.",
            { status: 500 },
          );
        }

        const excerpt = (doc.extracted_text ?? "").slice(0, 60_000);
        const system = `You are DocTutor, a focused study tutor. Answer the student's questions strictly using the document below titled "${doc.title}". Cite passages briefly when useful. If the document does not contain an answer, say so honestly.\n\n=== DOCUMENT START ===\n${excerpt}\n=== DOCUMENT END ===`;

        const provider = createAiProvider(key);
        const result = streamText({
          model: provider(process.env.OPENROUTER_MODEL?.trim() || DEFAULT_MODEL),
          system,
          messages: await convertToModelMessages(messages),
        });

        // Persist user's last message + completed assistant response.
        const lastUser = [...messages].reverse().find((m) => m.role === "user");
        return result.toUIMessageStreamResponse({
          originalMessages: messages,
          onFinish: async ({ messages: finished }) => {
            try {
              const lastAssistant = [...finished].reverse().find((m) => m.role === "assistant");
              const userText = lastUser?.parts.map((p) => (p.type === "text" ? p.text : "")).join("").trim();
              const asstText = lastAssistant?.parts.map((p) => (p.type === "text" ? p.text : "")).join("").trim();
              const rows = [] as { user_id: string; document_id: string; role: string; content: string }[];
              if (userText) rows.push({ user_id: doc.user_id, document_id: doc.id, role: "user", content: userText });
              if (asstText) rows.push({ user_id: doc.user_id, document_id: doc.id, role: "assistant", content: asstText });
              if (rows.length) await supabase.from("chat_messages").insert(rows);
            } catch (e) {
              console.error("chat persist failed", e);
            }
          },
        });
      },
    },
  },
});
