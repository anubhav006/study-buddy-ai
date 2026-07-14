import { createFileRoute, redirect } from "@tanstack/react-router";

// The deck review now lives in the unified workspace at /flashcards?deck=<id>.
// This route is kept so existing links (e.g. from Quick Actions) still resolve.
export const Route = createFileRoute("/_app/flashcards/$deckId")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/flashcards", search: { deck: params.deckId } });
  },
});
