import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, MoreVertical, Pin, PinOff, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

const PIN_KEY = "doctutor-pinned-chats";

type ConvDoc = { id: string; title: string; file_type: string; created_at: string };

export function ConversationPanel({
  activeDocId,
  onSelect,
  onClearActive,
}: {
  activeDocId: string;
  onSelect?: () => void;
  onClearActive: (id: string) => void;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [pins, setPins] = useState<Set<string>>(new Set());

  useEffect(() => {
    try {
      const arr = JSON.parse(window.localStorage.getItem(PIN_KEY) ?? "[]");
      if (Array.isArray(arr)) setPins(new Set(arr));
    } catch {
      // ignore
    }
  }, []);

  const docs = useQuery({
    queryKey: ["conversations", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<ConvDoc[]> => {
      const { data, error } = await supabase
        .from("documents")
        .select("id, title, file_type, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  function togglePin(id: string) {
    setPins((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      window.localStorage.setItem(PIN_KEY, JSON.stringify([...next]));
      return next;
    });
  }

  async function clearChat(id: string) {
    await supabase.from("chat_messages").delete().eq("document_id", id);
    await qc.invalidateQueries({ queryKey: ["chat-messages", id] });
    if (id === activeDocId) onClearActive(id);
    toast.success("Conversation cleared");
  }

  const list = useMemo(() => {
    const all = docs.data ?? [];
    const q = search.trim().toLowerCase();
    return q ? all.filter((d) => d.title.toLowerCase().includes(q)) : all;
  }, [docs.data, search]);

  const pinned = list.filter((d) => pins.has(d.id));
  const recent = list.filter((d) => !pins.has(d.id));

  return (
    <div className="flex h-full flex-col">
      <div className="p-3">
        <Button
          className="w-full justify-start"
          onClick={() => navigate({ to: "/documents" })}
        >
          <Plus className="mr-2 h-4 w-4" /> New Chat
        </Button>
      </div>

      <div className="px-3 pb-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search conversations..."
            aria-label="Search conversations"
            className="h-11 w-full rounded-lg border border-input bg-card pl-8 pr-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-9 sm:text-sm"
          />
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-3 pb-3">
        {docs.isLoading ? (
          <p className="px-1 py-4 text-xs text-muted-foreground">Loading…</p>
        ) : !list.length ? (
          <p className="px-1 py-4 text-xs text-muted-foreground">No conversations found.</p>
        ) : (
          <>
            {pinned.length > 0 && (
              <Group label="Favorites">
                {pinned.map((d) => (
                  <ConvItem
                    key={d.id}
                    doc={d}
                    active={d.id === activeDocId}
                    pinned
                    onOpen={() => {
                      navigate({ to: "/chat/$docId", params: { docId: d.id } });
                      onSelect?.();
                    }}
                    onTogglePin={() => togglePin(d.id)}
                    onClear={() => clearChat(d.id)}
                  />
                ))}
              </Group>
            )}
            <Group label="Recently Opened">
              {recent.map((d) => (
                <ConvItem
                  key={d.id}
                  doc={d}
                  active={d.id === activeDocId}
                  pinned={false}
                  onOpen={() => {
                    navigate({ to: "/chat/$docId", params: { docId: d.id } });
                    onSelect?.();
                  }}
                  onTogglePin={() => togglePin(d.id)}
                  onClear={() => clearChat(d.id)}
                />
              ))}
            </Group>
          </>
        )}
      </div>
    </div>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 px-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

function ConvItem({
  doc,
  active,
  pinned,
  onOpen,
  onTogglePin,
  onClear,
}: {
  doc: ConvDoc;
  active: boolean;
  pinned: boolean;
  onOpen: () => void;
  onTogglePin: () => void;
  onClear: () => void;
}) {
  return (
    <div
      className={cn(
        "group flex min-h-11 items-center gap-2 rounded-lg px-2 py-2 text-sm transition-colors",
        active ? "bg-secondary text-foreground" : "hover:bg-secondary/60",
      )}
    >
      <button
        onClick={onOpen}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left"
      >
        <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="truncate">{doc.title}</span>
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11 shrink-0 opacity-100 transition-opacity sm:h-8 sm:w-8 sm:opacity-0 sm:group-hover:opacity-100 sm:data-[state=open]:opacity-100"
            aria-label="Conversation actions"
          >
            <MoreVertical className="h-3.5 w-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuItem onSelect={onTogglePin}>
            {pinned ? (
              <>
                <PinOff className="mr-2 h-4 w-4" /> Unpin
              </>
            ) : (
              <>
                <Pin className="mr-2 h-4 w-4" /> Pin
              </>
            )}
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={onClear}
            className="text-destructive focus:text-destructive"
          >
            <Trash2 className="mr-2 h-4 w-4" /> Clear Chat
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
