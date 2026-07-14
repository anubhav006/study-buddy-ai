import { Check, CreditCard, Sparkles, Zap } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MeterRow, SettingsSection } from "@/components/settings/primitives";

// Illustrative plan data. Wire these to a billing provider when available.
const AI_USED = 1_840;
const AI_QUOTA = 5_000;

const PLAN_FEATURES = [
  "Unlimited documents",
  "AI summaries & flashcards",
  "5,000 AI credits / month",
  "Spaced-repetition review",
];

export function SubscriptionSection() {
  const pct = Math.min(100, (AI_USED / AI_QUOTA) * 100);

  return (
    <SettingsSection
      id="subscription"
      icon={CreditCard}
      title="Subscription"
      description="Manage your plan and keep an eye on AI usage."
    >
      {/* Current plan card */}
      <div className="my-4 overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-accent/10 via-card to-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent/20 text-accent">
                <Sparkles className="h-5 w-5" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-lg">Pro</span>
                  <Badge variant="secondary" className="text-[10px]">
                    Current plan
                  </Badge>
                </div>
                <div className="text-xs text-muted-foreground">Renews on Aug 14, 2026</div>
              </div>
            </div>
            <ul className="mt-4 grid gap-1.5 sm:grid-cols-2">
              {PLAN_FEATURES.map((f) => (
                <li key={f} className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Check className="h-4 w-4 text-accent" /> {f}
                </li>
              ))}
            </ul>
          </div>
          <div className="text-right">
            <div className="font-display text-2xl leading-none">
              $9<span className="text-sm font-normal text-muted-foreground">/mo</span>
            </div>
            <Button
              className="mt-3"
              size="sm"
              onClick={() => toast.info("Upgrade flow — coming soon")}
            >
              <Zap className="h-4 w-4" /> Upgrade
            </Button>
          </div>
        </div>
      </div>

      {/* AI usage meter */}
      <MeterRow
        label="AI usage this month"
        caption={`${AI_USED.toLocaleString()} / ${AI_QUOTA.toLocaleString()} credits`}
        value={pct}
        tone={pct > 90 ? "destructive" : "primary"}
      />
    </SettingsSection>
  );
}
