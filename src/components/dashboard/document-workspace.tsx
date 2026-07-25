import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { formatDistanceToNow } from "date-fns";
import {
  BookOpen,
  Download,
  FileText,
  FolderInput,
  Grid2x2,
  Layers,
  List,
  Loader2,
  MessagesSquare,
  MoreVertical,
  NotebookPen,
  Pencil,
  Search,
  Share2,
  Sparkles,
  Star,
  Target,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { generateSummary, generateFlashcards, generateQuiz } from "@/lib/ai.functions";
import { cn } from "@/lib/utils";

const FAV_KEY = "doctutor-fav-docs";

type Doc = {
  id: string;
  title: string;
  file_name: string;
  file_path: string;
  file_type: string;
  file_size: number;
  char_count: number | null;
  created_at: string;
  updated_at: string;
  flashcards: number;
  quizQuestions: number;
  aiNotes: number;
};

type SortKey = "recent" | "opened" | "alpha" | "progress";

function formatSize(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function readingMinutes(chars: number) {
  return Math.max(1, Math.ceil(chars / 5 / 200)); // ~5 chars/word, 200 wpm
}

function estPages(chars: number) {
  return Math.max(1, Math.round(chars / 1800));
}

// Study progress = share of AI study activities completed for a document.
function studyProgress(d: Doc) {
  const done = (d.aiNotes > 0 ? 1 : 0) + (d.flashcards > 0 ? 1 : 0) + (d.quizQuestions > 0 ? 1 : 0);
  return Math.round((done / 3) * 100);
}

export function DocumentWorkspace() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("recent");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [favs, setFavs] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null); // `${id}:${action}`
  const [pendingDelete, setPendingDelete] = useState<{ ids: string[]; paths: string[] } | null>(
    null,
  );

  const sumFn = useServerFn(generateSummary);
  const fcFn = useServerFn(generateFlashcards);
  const qzFn = useServerFn(generateQuiz);

  useEffect(() => {
    try {
      const arr = JSON.parse(window.localStorage.getItem(FAV_KEY) ?? "[]");
      if (Array.isArray(arr)) setFavs(new Set(arr));
    } catch {
      // ignore malformed storage
    }
  }, []);

  const docs = useQuery({
    queryKey: ["doc-workspace", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<Doc[]> => {
      const [docsRes, decksRes, quizzesRes, summariesRes] = await Promise.all([
        supabase
          .from("documents")
          .select(
            "id, title, file_name, file_path, file_type, file_size, char_count, created_at, updated_at",
          )
          .order("created_at", { ascending: false }),
        supabase.from("flashcard_decks").select("document_id, flashcards(count)"),
        supabase.from("quizzes").select("document_id, questions"),
        supabase.from("summaries").select("document_id"),
      ]);
      if (docsRes.error) throw docsRes.error;

      const fcByDoc: Record<string, number> = {};
      for (const deck of decksRes.data ?? []) {
        if (!deck.document_id) continue;
        const count =
          Array.isArray(deck.flashcards) && deck.flashcards[0]?.count
            ? deck.flashcards[0].count
            : 0;
        fcByDoc[deck.document_id] = (fcByDoc[deck.document_id] ?? 0) + count;
      }
      const qzByDoc: Record<string, number> = {};
      for (const quiz of quizzesRes.data ?? []) {
        if (!quiz.document_id) continue;
        const n = Array.isArray(quiz.questions) ? quiz.questions.length : 0;
        qzByDoc[quiz.document_id] = (qzByDoc[quiz.document_id] ?? 0) + n;
      }
      const smByDoc: Record<string, number> = {};
      for (const s of summariesRes.data ?? []) {
        if (!s.document_id) continue;
        smByDoc[s.document_id] = (smByDoc[s.document_id] ?? 0) + 1;
      }

      return (docsRes.data ?? []).map((d) => ({
        ...d,
        file_size: d.file_size ?? 0,
        flashcards: fcByDoc[d.id] ?? 0,
        quizQuestions: qzByDoc[d.id] ?? 0,
        aiNotes: smByDoc[d.id] ?? 0,
      }));
    },
  });

  const list = useMemo(() => docs.data ?? [], [docs.data]);

  const visible = useMemo(() => {
    let out = list;
    if (typeFilter !== "all") out = out.filter((d) => d.file_type === typeFilter);
    const q = search.trim().toLowerCase();
    if (q) out = out.filter((d) => d.title.toLowerCase().includes(q));
    const sorted = [...out];
    sorted.sort((a, b) => {
      switch (sort) {
        case "alpha":
          return a.title.localeCompare(b.title);
        case "opened":
          return b.updated_at.localeCompare(a.updated_at);
        case "progress":
          return studyProgress(b) - studyProgress(a);
        default:
          return b.created_at.localeCompare(a.created_at);
      }
    });
    return sorted;
  }, [list, search, sort, typeFilter]);

  const types = useMemo(() => Array.from(new Set(list.map((d) => d.file_type))), [list]);

  function toggleFav(id: string) {
    setFavs((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      window.localStorage.setItem(FAV_KEY, JSON.stringify([...next]));
      return next;
    });
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function runDelete() {
    if (!pendingDelete) return;
    const { ids, paths } = pendingDelete;
    setPendingDelete(null);
    await supabase.storage.from("documents").remove(paths);
    await supabase.from("documents").delete().in("id", ids);
    setSelected(new Set());
    await qc.invalidateQueries({ queryKey: ["doc-workspace"] });
    toast.success(ids.length > 1 ? `Deleted ${ids.length} documents` : "Document deleted");
  }

  async function rename(doc: Doc) {
    const title = window.prompt("Rename document", doc.title)?.trim();
    if (!title || title === doc.title) return;
    await supabase.from("documents").update({ title }).eq("id", doc.id);
    await qc.invalidateQueries({ queryKey: ["doc-workspace"] });
    toast.success("Renamed");
  }

  async function download(doc: Doc) {
    const { data, error } = await supabase.storage
      .from("documents")
      .createSignedUrl(doc.file_path, 60);
    if (error || !data) return toast.error("Could not create download link");
    window.open(data.signedUrl, "_blank");
  }

  async function runAi(doc: Doc, action: "summary" | "flashcards" | "quiz") {
    try {
      setBusy(`${doc.id}:${action}`);
      if (action === "summary") {
        await sumFn({ data: { documentId: doc.id, style: "concise" } });
        toast.success("Summary ready");
        navigate({ to: "/documents/$docId", params: { docId: doc.id } });
      } else if (action === "flashcards") {
        const res = await fcFn({ data: { documentId: doc.id, count: 12 } });
        toast.success(`Created ${res.count} flashcards`);
        navigate({ to: "/flashcards", search: { deck: res.deckId } });
      } else {
        const res = await qzFn({ data: { documentId: doc.id, count: 8 } });
        toast.success("Quiz ready");
        navigate({ to: "/quizzes/$quizId", params: { quizId: res.quizId } });
      }
      qc.invalidateQueries({ queryKey: ["doc-workspace"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(null);
    }
  }

  const allSelected = visible.length > 0 && visible.every((d) => selected.has(d.id));

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl">Recent Documents</h2>
        <Button asChild size="sm">
          <a href="/documents">
            <Upload className="mr-2 h-4 w-4" /> Upload
          </a>
        </Button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1 basis-full sm:basis-auto">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search documents..."
            aria-label="Search documents"
            className="h-11 w-full rounded-full border border-input bg-card pl-9 pr-3 text-base shadow-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring sm:h-9 sm:text-sm"
          />
        </div>

        {types.length > 1 && (
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="h-11 min-w-[120px] flex-1 sm:h-9 sm:flex-none" aria-label="Filter by type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              {types.map((t) => (
                <SelectItem key={t} value={t}>
                  {t.toUpperCase()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
          <SelectTrigger className="h-11 min-w-[150px] flex-1 sm:h-9 sm:flex-none" aria-label="Sort documents">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="recent">Recently Added</SelectItem>
            <SelectItem value="opened">Last Opened</SelectItem>
            <SelectItem value="alpha">Alphabetical</SelectItem>
            <SelectItem value="progress">Progress</SelectItem>
          </SelectContent>
        </Select>

        <div className="flex h-11 items-center rounded-md border border-input p-0.5 sm:h-9">
          <button
            onClick={() => setView("grid")}
            aria-label="Grid view"
            className={cn(
              "grid h-10 w-10 place-items-center rounded transition-colors sm:h-8 sm:w-8",
              view === "grid" ? "bg-secondary text-foreground" : "text-muted-foreground",
            )}
          >
            <Grid2x2 className="h-4 w-4" />
          </button>
          <button
            onClick={() => setView("list")}
            aria-label="List view"
            className={cn(
              "grid h-10 w-10 place-items-center rounded transition-colors sm:h-8 sm:w-8",
              view === "list" ? "bg-secondary text-foreground" : "text-muted-foreground",
            )}
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-secondary/50 px-4 py-2.5 text-sm animate-in fade-in slide-in-from-top-1">
          <Checkbox
            checked={allSelected}
            onCheckedChange={() =>
              setSelected(allSelected ? new Set() : new Set(visible.map((d) => d.id)))
            }
            aria-label="Select all"
          />
          <span className="font-medium">{selected.size} selected</span>
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            <Button variant="ghost" size="sm" onClick={() => toast.info("Export — coming soon")}>
              <Download className="mr-1.5 h-4 w-4" /> Export
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => toast.info("Move to folder — coming soon")}
            >
              <FolderInput className="mr-1.5 h-4 w-4" /> Move
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={() => {
                const chosen = list.filter((d) => selected.has(d.id));
                setPendingDelete({
                  ids: chosen.map((d) => d.id),
                  paths: chosen.map((d) => d.file_path),
                });
              }}
            >
              <Trash2 className="mr-1.5 h-4 w-4" /> Delete
            </Button>
          </div>
        </div>
      )}

      {/* Content */}
      {docs.isLoading ? (
        <div
          className={cn(
            "grid gap-4",
            view === "grid" ? "md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" : "grid-cols-1",
          )}
        >
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : !list.length ? (
        <EmptyState />
      ) : !visible.length ? (
        <div className="rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
          No documents match your search.
        </div>
      ) : (
        <div
          className={cn(
            "grid gap-4",
            view === "grid" ? "md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" : "grid-cols-1",
          )}
        >
          {visible.map((doc, i) => (
            <DocumentCard
              key={doc.id}
              doc={doc}
              view={view}
              index={i}
              selected={selected.has(doc.id)}
              favorite={favs.has(doc.id)}
              busy={busy}
              onToggleSelect={() => toggleSelect(doc.id)}
              onToggleFav={() => toggleFav(doc.id)}
              onRename={() => rename(doc)}
              onDownload={() => download(doc)}
              onDelete={() => setPendingDelete({ ids: [doc.id], paths: [doc.file_path] })}
              onOpen={() => navigate({ to: "/documents/$docId", params: { docId: doc.id } })}
              onAsk={() => navigate({ to: "/chat/$docId", params: { docId: doc.id } })}
              onAi={(action) => runAi(doc, action)}
            />
          ))}
        </div>
      )}

      <AlertDialog open={!!pendingDelete} onOpenChange={(o) => !o && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete{" "}
              {pendingDelete && pendingDelete.ids.length > 1
                ? `${pendingDelete.ids.length} documents`
                : "this document"}
              ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the file and its generated summaries, flashcards, and
              quizzes. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={runDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

type CardProps = {
  doc: Doc;
  view: "grid" | "list";
  index: number;
  selected: boolean;
  favorite: boolean;
  busy: string | null;
  onToggleSelect: () => void;
  onToggleFav: () => void;
  onRename: () => void;
  onDownload: () => void;
  onDelete: () => void;
  onOpen: () => void;
  onAsk: () => void;
  onAi: (action: "summary" | "flashcards" | "quiz") => void;
};

function DocumentCard({
  doc,
  view,
  index,
  selected,
  favorite,
  busy,
  onToggleSelect,
  onToggleFav,
  onRename,
  onDownload,
  onDelete,
  onOpen,
  onAsk,
  onAi,
}: CardProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const chars = doc.char_count ?? 0;
  const progress = studyProgress(doc);
  const isNew = Date.now() - new Date(doc.created_at).getTime() < 3 * 86_400_000;
  const busyFor = (a: string) => busy === `${doc.id}:${a}`;
  const anyBusy = !!busy && busy.startsWith(`${doc.id}:`);

  return (
    <div
      className={cn(
        "group relative flex min-w-0 flex-col rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5 xl:p-6",
        "transition-all duration-300 hover:-translate-y-1 hover:shadow-lg animate-in fade-in-50",
        selected && "ring-2 ring-accent",
      )}
      style={{ animationDelay: `${index * 45}ms` }}
    >
      {/* Top */}
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "absolute left-2.5 top-2.5 z-10 grid place-items-center rounded-md bg-card/90 p-0.5 shadow-sm transition-opacity",
            selected ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-within:opacity-100",
          )}
        >
          <Checkbox
            checked={selected}
            onCheckedChange={onToggleSelect}
            aria-label="Select document"
          />
        </span>
        <button
          onClick={onOpen}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent transition-transform duration-300 group-hover:scale-110"
          aria-label={`Open ${doc.title}`}
        >
          <FileText className="h-5 w-5" />
        </button>

        <div className="min-w-0 flex-1">
          <button onClick={onOpen} className="block w-full text-left">
            <h3 className="truncate font-medium leading-tight hover:text-accent">{doc.title}</h3>
          </button>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary" className="font-normal">
              {doc.file_type.toUpperCase()}
            </Badge>
            {isNew && (
              <Badge className="border-transparent bg-emerald-500/15 text-emerald-600">New</Badge>
            )}
            {progress === 100 && (
              <Badge className="border-transparent bg-blue-500/15 text-blue-600">Completed</Badge>
            )}
            {favorite && (
              <Badge className="border-transparent bg-amber-500/15 text-amber-600">Favorite</Badge>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center">
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11 text-muted-foreground hover:text-amber-500 sm:h-8 sm:w-8"
            onClick={onToggleFav}
            aria-label={favorite ? "Remove favorite" : "Add favorite"}
          >
            <Star className={cn("h-4 w-4", favorite && "fill-amber-400 text-amber-400")} />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-11 w-11 sm:h-8 sm:w-8"
                aria-label="More actions"
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem onSelect={onRename}>
                <Pencil className="mr-2 h-4 w-4" /> Rename
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => toast.info("Move to folder — coming soon")}>
                <FolderInput className="mr-2 h-4 w-4" /> Move to Folder
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onDownload}>
                <Download className="mr-2 h-4 w-4" /> Download
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => toast.info("Duplicate — coming soon")}>
                <Layers className="mr-2 h-4 w-4" /> Duplicate
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => toast.info("Share — coming soon")}>
                <Share2 className="mr-2 h-4 w-4" /> Share
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={onDelete}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Metadata */}
      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground sm:grid-cols-3">
        <span>{formatSize(doc.file_size)}</span>
        <span>~{estPages(chars)} pages</span>
        <span>~{readingMinutes(chars)} min read</span>
        <span className="col-span-2 sm:col-span-3">
          Uploaded {formatDistanceToNow(new Date(doc.created_at), { addSuffix: true })}
        </span>
      </div>

      {/* Study progress */}
      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-medium text-muted-foreground">Study Progress</span>
          <span className="font-semibold">{progress}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-700 ease-out"
            style={{ width: `${mounted ? progress : 0}%` }}
          />
        </div>
      </div>

      {/* Statistics */}
      <div className="mt-4 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
        <MiniStat icon={Layers} label="Cards" value={doc.flashcards} />
        <MiniStat icon={Target} label="Quiz Qs" value={doc.quizQuestions} />
        <MiniStat icon={NotebookPen} label="Notes" value={doc.aiNotes} />
        <MiniStat icon={Star} label="Saved" value={favorite ? 1 : 0} />
      </div>

      {/* Quick actions — fade in on hover (always visible on touch) */}
      <div className="mt-5 flex flex-wrap gap-1.5 opacity-100 transition-opacity duration-300 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100">
        <Button size="sm" variant="secondary" onClick={onOpen} disabled={anyBusy}>
          <BookOpen className="mr-1.5 h-3.5 w-3.5" /> Open
        </Button>
        <QuickAction
          icon={Sparkles}
          label="Summary"
          busy={busyFor("summary")}
          disabled={anyBusy}
          onClick={() => onAi("summary")}
        />
        <QuickAction
          icon={Layers}
          label="Flashcards"
          busy={busyFor("flashcards")}
          disabled={anyBusy}
          onClick={() => onAi("flashcards")}
        />
        <QuickAction
          icon={Target}
          label="Quiz"
          busy={busyFor("quiz")}
          disabled={anyBusy}
          onClick={() => onAi("quiz")}
        />
        <QuickAction icon={MessagesSquare} label="Ask AI" disabled={anyBusy} onClick={onAsk} />
      </div>
    </div>
  );
}

function MiniStat({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-lg bg-muted/50 py-2">
      <Icon className="mx-auto h-3.5 w-3.5 text-muted-foreground" />
      <div className="mt-1 text-sm font-semibold leading-none">{value}</div>
      <div className="mt-0.5 text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}

function QuickAction({
  icon: Icon,
  label,
  busy,
  disabled,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  busy?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Button size="sm" variant="ghost" onClick={onClick} disabled={disabled}>
      {busy ? (
        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
      ) : (
        <Icon className="mr-1.5 h-3.5 w-3.5" />
      )}
      {label}
    </Button>
  );
}

function SkeletonCard() {
  return (
    <div className="rounded-2xl border border-border bg-card p-6">
      <div className="flex items-center gap-3">
        <Skeleton className="h-11 w-11 rounded-xl" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      </div>
      <Skeleton className="mt-4 h-3 w-full" />
      <Skeleton className="mt-4 h-2 w-full rounded-full" />
      <div className="mt-4 grid grid-cols-4 gap-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-12 rounded-lg" />
        ))}
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
      <div className="relative grid h-20 w-20 place-items-center rounded-2xl bg-accent/10">
        <FileText className="h-10 w-10 text-accent" />
        <span className="absolute -right-1 -top-1 grid h-7 w-7 place-items-center rounded-full bg-accent text-accent-foreground shadow">
          <Sparkles className="h-4 w-4" />
        </span>
      </div>
      <h3 className="mt-6 font-display text-2xl">No documents yet</h3>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        Upload your first PDF and let AI generate summaries, quizzes, flashcards, and notes.
      </p>
      <Button asChild className="mt-6">
        <a href="/documents">
          <Upload className="mr-2 h-4 w-4" /> Upload First Document
        </a>
      </Button>
    </div>
  );
}
