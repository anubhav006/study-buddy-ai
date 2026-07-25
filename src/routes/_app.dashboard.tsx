import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { KpiCards } from "@/components/dashboard/kpi-cards";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { DocumentWorkspace } from "@/components/dashboard/document-workspace";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_app/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — DocTutor" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { user } = useAuth();

  const profile = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", user!.id)
        .maybeSingle();
      return data;
    },
  });

  const greeting = profile.data?.display_name ?? user?.email?.split("@")[0] ?? "there";

  return (
    <div className="min-w-0 space-y-6 sm:space-y-8">
      <div>
        <h1 className="page-title break-words font-display">Welcome back, {greeting}</h1>
        <p className="page-copy mt-2 text-muted-foreground">
          Continue learning where you left off.
        </p>
      </div>

      <KpiCards />

      <QuickActions />

      <DocumentWorkspace />
    </div>
  );
}
