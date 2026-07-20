import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AppSidebar } from "@/components/app-sidebar";
import { TopNav } from "@/components/top-nav";
import { usePreferences } from "@/lib/use-preferences";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw redirect({ to: "/auth" });
  },
  component: AppLayout,
});

function AppLayout() {
  const { prefs } = usePreferences();

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar />
      <div
        className={cn(
          "transition-[padding] duration-300 ease-in-out",
          prefs.sidebarCollapsed ? "md:pl-20" : "md:pl-[280px]",
        )}
      >
        <TopNav />
        <main className="w-full px-4 py-8 sm:px-6 xl:px-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
