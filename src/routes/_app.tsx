import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { useState } from "react";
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
  const [navigationOpen, setNavigationOpen] = useState(false);

  return (
    <div className="min-h-screen min-w-0 overflow-x-clip bg-background">
      <AppSidebar mobileOpen={navigationOpen} onMobileOpenChange={setNavigationOpen} />
      <div
        className={cn(
          "min-w-0 transition-[padding] duration-300 ease-in-out",
          prefs.sidebarCollapsed ? "lg:pl-20" : "lg:pl-[280px]",
        )}
      >
        <TopNav onOpenNavigation={() => setNavigationOpen(true)} />
        <main className="w-full min-w-0 px-3 py-5 sm:px-5 sm:py-6 md:px-6 lg:px-8 xl:px-10 2xl:px-12">
          <div className="mx-auto w-full min-w-0 max-w-[1720px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
