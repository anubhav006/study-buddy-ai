import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { FileText, Flame, Layers, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_app/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — StudyAI" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { user } = useAuth();

  const docs = useQuery({
    queryKey: ["documents", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select("id, title, file_type, char_count, created_at")
        .order("created_at", { ascending: false })
        .limit(6);
      if (error) throw error;
      return data;
    },
  });

  const profile = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("display_name, study_streak").eq("id", user!.id).maybeSingle();
      return data;
    },
  });

  const greeting = profile.data?.display_name ?? user?.email?.split("@")[0] ?? "there";

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm text-muted-foreground">Welcome back,</p>
        <h1 className="font-display text-4xl">{greeting}.</h1>
        <p className="mt-2 text-muted-foreground">Pick up a document, or start something new.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat icon={FileText} label="Documents" value={docs.data?.length ?? 0} />
        <Stat icon={Layers} label="Flashcards" value={0} hint="Coming soon" />
        <Stat icon={Flame} label="Study streak" value={profile.data?.study_streak ?? 0} hint="days" />
      </div>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-2xl">Recent documents</h2>
          <Button asChild size="sm"><Link to="/documents"><Upload className="mr-2 h-4 w-4" /> Upload</Link></Button>
        </div>

        {docs.isLoading ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">Loading…</Card>
        ) : !docs.data?.length ? (
          <Card className="p-10 text-center">
            <FileText className="mx-auto h-10 w-10 text-muted-foreground" />
            <h3 className="mt-4 font-display text-xl">No documents yet</h3>
            <p className="mt-1 text-sm text-muted-foreground">Upload your first PDF, DOCX, or TXT to get started.</p>
            <Button asChild className="mt-6"><Link to="/documents">Upload a document</Link></Button>
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {docs.data.map((d) => (
              <Link key={d.id} to="/documents/$docId" params={{ docId: d.id }} className="group">
                <Card className="p-5 transition-colors group-hover:border-accent">
                  <div className="flex items-start gap-3">
                    <FileText className="mt-0.5 h-5 w-5 text-accent" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{d.title}</div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {d.file_type.toUpperCase()} · {(d.char_count ?? 0).toLocaleString()} chars
                      </div>
                    </div>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Stat({ icon: Icon, label, value, hint }: { icon: React.ComponentType<{ className?: string }>; label: string; value: number | string; hint?: string }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{label}</span>
        <Icon className="h-4 w-4 text-accent" />
      </div>
      <div className="mt-3 font-display text-4xl">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </Card>
  );
}
