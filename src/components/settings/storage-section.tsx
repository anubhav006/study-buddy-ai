import { useQueryClient } from "@tanstack/react-query";
import { useQuery } from "@tanstack/react-query";
import { Database, FileText, HardDrive, Layers, StickyNote, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { MeterRow, SettingRow, SettingsSection, StatTile } from "@/components/settings/primitives";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

const STORAGE_QUOTA_BYTES = 1_073_741_824; // 1 GB plan allowance

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 MB";
  const mb = bytes / 1_048_576;
  if (mb < 1) return `${(bytes / 1024).toFixed(0)} KB`;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function StorageSection() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const stats = useQuery({
    queryKey: ["settings-storage", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const [docs, decks, cards] = await Promise.all([
        supabase.from("documents").select("file_size"),
        supabase.from("flashcard_decks").select("id", { count: "exact", head: true }),
        supabase.from("flashcards").select("id", { count: "exact", head: true }),
      ]);
      const bytes = (docs.data ?? []).reduce((sum, d) => sum + (d.file_size ?? 0), 0);
      return {
        bytes,
        documents: docs.data?.length ?? 0,
        decks: decks.count ?? 0,
        flashcards: cards.count ?? 0,
      };
    },
  });

  const bytes = stats.data?.bytes ?? 0;
  const pct = Math.min(100, (bytes / STORAGE_QUOTA_BYTES) * 100);

  function clearCache() {
    try {
      // Clear cached query data and non-preference caches; keep auth + prefs.
      qc.clear();
      Object.keys(localStorage)
        .filter((k) => k.startsWith("doctutor-cache"))
        .forEach((k) => localStorage.removeItem(k));
      toast.success("Cache cleared");
    } catch {
      toast.error("Could not clear cache");
    }
  }

  return (
    <SettingsSection
      id="storage"
      icon={Database}
      title="Storage & Documents"
      description="See how much space your study library uses and manage local data."
    >
      {/* Usage meter */}
      <MeterRow
        label="Storage usage"
        caption={`${formatBytes(bytes)} of ${formatBytes(STORAGE_QUOTA_BYTES)}`}
        value={pct}
        tone={pct > 90 ? "destructive" : "accent"}
      />

      {/* Stat grid */}
      <div className="grid grid-cols-2 gap-3 py-4 lg:grid-cols-4">
        <StatTile
          icon={FileText}
          label="Documents"
          value={String(stats.data?.documents ?? "—")}
          sub="Uploaded"
        />
        <StatTile
          icon={StickyNote}
          label="Notes"
          value={String(stats.data?.decks ?? "—")}
          sub="Created"
        />
        <StatTile
          icon={Layers}
          label="Flashcards"
          value={String(stats.data?.flashcards ?? "—")}
          sub="Generated"
        />
        <StatTile
          icon={HardDrive}
          label="Used"
          value={formatBytes(bytes)}
          sub={`${pct.toFixed(0)}% of quota`}
        />
      </div>

      {/* Clear cache */}
      <SettingRow
        label="Clear cache"
        hint="Free up space by clearing locally cached data. Your content is kept."
        control={
          <Button variant="outline" size="sm" onClick={clearCache}>
            <Trash2 className="h-4 w-4" /> Clear cache
          </Button>
        }
      />

      {/* Delete all data */}
      <div className="mt-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-destructive">Delete all data</div>
            <p className="mt-1 text-sm text-muted-foreground">
              Remove every document, note, deck and quiz from your library. Your account stays
              active.
            </p>
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm">
                <Trash2 className="h-4 w-4" /> Delete all
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="rounded-2xl">
              <AlertDialogHeader>
                <AlertDialogTitle>Delete all study data?</AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently removes all your documents, notes, flashcards and quizzes. This
                  cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() => toast.info("Bulk deletion requires confirmation from support.")}
                >
                  Delete everything
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </SettingsSection>
  );
}
