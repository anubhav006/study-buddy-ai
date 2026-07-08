import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { GraduationCap } from "lucide-react";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";

export const Route = createFileRoute("/_app/quizzes/")({
  head: () => ({ meta: [{ title: "Quizzes — StudyAI" }] }),
  component: QuizzesIndex,
});

function QuizzesIndex() {
  const quizzes = useQuery({
    queryKey: ["quizzes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quizzes")
        .select("id, title, created_at, questions")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl">Quizzes</h1>
        <p className="mt-2 text-muted-foreground">Test what you've learned.</p>
      </div>

      {quizzes.isLoading ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">Loading…</Card>
      ) : !quizzes.data?.length ? (
        <Card className="p-10 text-center">
          <GraduationCap className="mx-auto h-10 w-10 text-muted-foreground" />
          <h3 className="mt-4 font-display text-xl">No quizzes yet</h3>
          <p className="mt-1 text-sm text-muted-foreground">Open a document and tap Quiz to generate one.</p>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {quizzes.data.map((q) => {
            const count = Array.isArray(q.questions) ? q.questions.length : 0;
            return (
              <Link key={q.id} to="/quizzes/$quizId" params={{ quizId: q.id }} className="group">
                <Card className="p-5 transition-colors group-hover:border-accent">
                  <div className="font-medium">{q.title}</div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {count} questions · {formatDistanceToNow(new Date(q.created_at), { addSuffix: true })}
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
