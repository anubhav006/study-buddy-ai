import { Laptop, LogOut, MapPin, ShieldCheck, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SettingRow, SettingsSection, ToggleRow } from "@/components/settings/primitives";
import { usePreferences } from "@/lib/use-preferences";

// Representative session/history data — a real deployment would source these
// from the auth provider's session list. Kept static so the UI is complete.
const DEVICES = [
  {
    id: "this",
    icon: Laptop,
    name: "Chrome · macOS",
    location: "This device — Bengaluru, IN",
    current: true,
  },
  {
    id: "phone",
    icon: Smartphone,
    name: "DocTutor · iPhone",
    location: "Mumbai, IN · 2 hours ago",
    current: false,
  },
] as const;

const LOGINS = [
  { when: "Today, 09:12", where: "Bengaluru, IN", method: "Password", ok: true },
  { when: "Yesterday, 21:40", where: "Bengaluru, IN", method: "Google", ok: true },
  { when: "Jul 10, 08:05", where: "Mumbai, IN", method: "Password", ok: true },
] as const;

export function SecuritySection() {
  const { prefs, update } = usePreferences();

  return (
    <SettingsSection
      id="security"
      icon={ShieldCheck}
      title="Privacy & Security"
      description="Protect your account and control how your activity is used."
    >
      {/* 2FA */}
      <ToggleRow
        label="Two-factor authentication"
        hint="Require a one-time code at sign-in for extra protection."
        checked={prefs.twoFactor}
        onCheckedChange={(v) => {
          update({ twoFactor: v });
          toast[v ? "success" : "info"](v ? "2FA enabled" : "2FA disabled");
        }}
      />

      {/* Privacy controls */}
      <ToggleRow
        label="Public profile"
        hint="Allow others to view your profile and shared decks."
        checked={prefs.profilePublic}
        onCheckedChange={(v) => update({ profilePublic: v })}
      />
      <ToggleRow
        label="Share anonymous usage data"
        hint="Help improve DocTutor with anonymised analytics."
        checked={prefs.shareUsageData}
        onCheckedChange={(v) => update({ shareUsageData: v })}
      />

      {/* Active devices */}
      <div className="py-2">
        <div className="pb-1 pt-3 text-sm font-medium">Active devices</div>
        {DEVICES.map((d) => {
          const Icon = d.icon;
          return (
            <div
              key={d.id}
              className="flex items-center justify-between gap-4 border-b border-border/50 py-3 last:border-b-0"
            >
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl border border-border/60 bg-muted/40">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium">
                    {d.name}
                    {d.current ? (
                      <Badge variant="secondary" className="text-[10px]">
                        Current
                      </Badge>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="h-3 w-3" /> {d.location}
                  </div>
                </div>
              </div>
              {!d.current ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => toast.success(`Signed out ${d.name}`)}
                >
                  <LogOut className="h-4 w-4" /> Revoke
                </Button>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Login history */}
      <div className="py-2">
        <div className="pb-1 pt-3 text-sm font-medium">Recent login history</div>
        <div className="overflow-hidden rounded-2xl border border-border/60">
          {LOGINS.map((l, i) => (
            <div
              key={i}
              className="flex items-center justify-between gap-4 px-4 py-3 text-sm odd:bg-muted/20"
            >
              <span className="font-medium">{l.when}</span>
              <span className="hidden text-muted-foreground sm:inline">{l.where}</span>
              <Badge variant="outline" className="font-normal">
                {l.method}
              </Badge>
            </div>
          ))}
        </div>
      </div>

      {/* Session management */}
      <SettingRow
        label="Session management"
        hint="Sign out everywhere except this device."
        control={
          <Button
            variant="outline"
            size="sm"
            onClick={() => toast.success("Signed out of all other sessions")}
          >
            <LogOut className="h-4 w-4" /> Sign out others
          </Button>
        }
      />
    </SettingsSection>
  );
}
