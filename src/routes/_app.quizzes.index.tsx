import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BarChart3, History as HistoryIcon, LayoutDashboard, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { QuizDashboard } from "@/components/quiz/quiz-dashboard";
import { QuizAnalytics } from "@/components/quiz/quiz-analytics";
import { QuizRecommendations } from "@/components/quiz/quiz-recommendations";
import { QuizHistory } from "@/components/quiz/quiz-history";
import { QuizAchievements } from "@/components/quiz/quiz-achievements";
import { QuizGenerator } from "@/components/quiz/quiz-generator";

type Tab = "dashboard" | "analytics" | "history" | "achievements";

type QuizzesSearch = { tab?: Tab; new?: boolean };

const TABS: { id: Tab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "history", label: "History", icon: HistoryIcon },
  { id: "achievements", label: "Achievements", icon: Trophy },
];

export const Route = createFileRoute("/_app/quizzes/")({
  head: () => ({ meta: [{ title: "Quizzes — DocTutor" }] }),
  validateSearch: (search: Record<string, unknown>): QuizzesSearch => ({
    tab: (["dashboard", "analytics", "history", "achievements"] as const).includes(
      search.tab as Tab,
    )
      ? (search.tab as Tab)
      : undefined,
    new: search.new === true || search.new === "true" ? true : undefined,
  }),
  component: QuizWorkspace,
});

function QuizWorkspace() {
  const { tab, new: openNew } = Route.useSearch();
  const navigate = useNavigate();
  const [genOpen, setGenOpen] = useState(false);
  const active: Tab = tab ?? "dashboard";

  // Deep link from the top-nav "+ Create → Generate Quiz".
  useEffect(() => {
    if (openNew) {
      setGenOpen(true);
      navigate({ to: "/quizzes", search: tab ? { tab } : {}, replace: true });
    }
  }, [openNew, tab, navigate]);

  const setTab = (t: Tab) =>
    navigate({ to: "/quizzes", search: t === "dashboard" ? {} : { tab: t } });

  const openQuiz = (quizId: string) => navigate({ to: "/quizzes/$quizId", params: { quizId } });

  return (
    <div className="space-y-6">
      {/* Tab bar */}
      <div className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-card p-1">
        {TABS.map((t) => {
          const Icon = t.icon;
          const on = active === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                on
                  ? "bg-accent text-accent-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {active === "dashboard" && (
        <div className="space-y-6">
          <QuizDashboard onGenerate={() => setGenOpen(true)} />
          <QuizRecommendations onGenerate={() => setGenOpen(true)} />
        </div>
      )}
      {active === "analytics" && <QuizAnalytics />}
      {active === "history" && <QuizHistory onGenerate={() => setGenOpen(true)} />}
      {active === "achievements" && <QuizAchievements />}

      <QuizGenerator open={genOpen} onOpenChange={setGenOpen} onGenerated={openQuiz} />
    </div>
  );
}
