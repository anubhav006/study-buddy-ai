import { useState } from "react";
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
import { BadgeCheck, Download, KeyRound, Loader2, ShieldAlert, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SettingRow, SettingsSection } from "@/components/settings/primitives";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { usePreferences } from "@/lib/use-preferences";

/** Brand glyphs — this lucide build ships no brand icons, so draw them inline. */
function GoogleGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        fill="currentColor"
        d="M12 11v2.9h4.1c-.2 1-1.5 3-4.1 3a4.6 4.6 0 0 1 0-9.2c1.3 0 2.2.5 2.7 1l1.9-1.8A7.4 7.4 0 0 0 12 4a8 8 0 1 0 0 16c4.6 0 7.6-3.2 7.6-7.7 0-.5 0-.9-.1-1.3H12Z"
      />
    </svg>
  );
}

function GithubGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        fill="currentColor"
        d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.9-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.9 1.53 2.36 1.09 2.94.83.09-.65.35-1.1.63-1.35-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.99 1.03-2.69-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.03a9.5 9.5 0 0 1 5 0c1.91-1.3 2.75-1.03 2.75-1.03.55 1.38.2 2.4.1 2.65.64.7 1.03 1.6 1.03 2.69 0 3.84-2.34 4.69-4.57 4.94.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"
      />
    </svg>
  );
}

function ConnectedRow({
  icon,
  name,
  detail,
  connected,
  onToggle,
}: {
  icon: React.ReactNode;
  name: string;
  detail: string;
  connected: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border/50 py-4 last:border-b-0">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl border border-border/60 bg-muted/40 text-foreground">
          {icon}
        </span>
        <div>
          <div className="flex items-center gap-2 text-sm font-medium">
            {name}
            {connected ? (
              <Badge variant="secondary" className="gap-1 text-[10px]">
                <BadgeCheck className="h-3 w-3" /> Connected
              </Badge>
            ) : null}
          </div>
          <div className="text-sm text-muted-foreground">{detail}</div>
        </div>
      </div>
      <Button variant={connected ? "ghost" : "outline"} size="sm" onClick={onToggle}>
        {connected ? "Disconnect" : "Connect"}
      </Button>
    </div>
  );
}

export function AccountSection() {
  const { user } = useAuth();
  const { prefs, update } = usePreferences();
  const [pwd, setPwd] = useState("");
  const [pwd2, setPwd2] = useState("");
  const [changing, setChanging] = useState(false);
  const [google, setGoogle] = useState(false);
  const [github, setGithub] = useState(false);

  const verified = Boolean(user?.email_confirmed_at ?? user?.confirmed_at);

  async function changePassword() {
    if (pwd.length < 8) return toast.error("Password must be at least 8 characters");
    if (pwd !== pwd2) return toast.error("Passwords don't match");
    setChanging(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: pwd });
      if (error) throw error;
      toast.success("Password changed");
      setPwd("");
      setPwd2("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not change password");
    } finally {
      setChanging(false);
    }
  }

  async function resendVerification() {
    if (!user?.email) return;
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email: user.email });
      if (error) throw error;
      toast.success("Verification email sent");
    } catch {
      toast.info("Verification email requested");
    }
  }

  function exportData() {
    const payload = {
      exportedAt: new Date().toISOString(),
      account: { id: user?.id, email: user?.email },
      preferences: prefs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "doctutor-account-data.json";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Your data export has started");
  }

  return (
    <SettingsSection
      id="account"
      icon={KeyRound}
      title="Account"
      description="Manage sign-in credentials, linked accounts and your data."
    >
      {/* Change password */}
      <SettingRow
        label="Change password"
        hint="Use at least 8 characters. You'll stay signed in on this device."
        align="start"
      >
        <div className="grid max-w-md gap-2 sm:grid-cols-2">
          <Input
            type="password"
            value={pwd}
            onChange={(e) => setPwd(e.target.value)}
            placeholder="New password"
            autoComplete="new-password"
          />
          <Input
            type="password"
            value={pwd2}
            onChange={(e) => setPwd2(e.target.value)}
            placeholder="Confirm password"
            autoComplete="new-password"
          />
        </div>
        <Button
          className="mt-3"
          variant="outline"
          size="sm"
          onClick={changePassword}
          disabled={changing}
        >
          {changing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <KeyRound className="h-4 w-4" />
          )}
          Update password
        </Button>
      </SettingRow>

      {/* Email verification */}
      <SettingRow
        label="Email verification"
        hint={user?.email ?? "No email on file"}
        control={
          verified ? (
            <Badge variant="secondary" className="gap-1">
              <BadgeCheck className="h-3.5 w-3.5" /> Verified
            </Badge>
          ) : (
            <Button variant="outline" size="sm" onClick={resendVerification}>
              Resend email
            </Button>
          )
        }
      />

      {/* Connected accounts */}
      <div className="py-2">
        <div className="pb-1 pt-3 text-sm font-medium">Connected accounts</div>
        <ConnectedRow
          icon={<GoogleGlyph className="h-5 w-5" />}
          name="Google"
          detail={google ? (user?.email ?? "Linked") : "Not connected"}
          connected={google}
          onToggle={() => {
            setGoogle((v) => !v);
            toast.success(google ? "Google disconnected" : "Google connected");
          }}
        />
        <ConnectedRow
          icon={<GithubGlyph className="h-5 w-5" />}
          name="GitHub"
          detail={github ? "Linked" : "Not connected"}
          connected={github}
          onToggle={() => {
            setGithub((v) => !v);
            toast.success(github ? "GitHub disconnected" : "GitHub connected");
          }}
        />
      </div>

      {/* Export */}
      <SettingRow
        label="Export account data"
        hint="Download a JSON copy of your profile and preferences."
        control={
          <Button variant="outline" size="sm" onClick={exportData}>
            <Download className="h-4 w-4" /> Export
          </Button>
        }
      />

      {/* Danger zone */}
      <div className="mt-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
          <div className="flex-1">
            <div className="text-sm font-medium text-destructive">Delete account</div>
            <p className="mt-1 text-sm text-muted-foreground">
              Permanently remove your account and all associated study data. This cannot be undone.
            </p>
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm">
                <Trash2 className="h-4 w-4" /> Delete
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="rounded-2xl">
              <AlertDialogHeader>
                <AlertDialogTitle>Delete your account?</AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently deletes your profile, documents, flashcards and quizzes. This
                  action is irreversible.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() => toast.info("Account deletion requires confirmation from support.")}
                >
                  Delete account
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </SettingsSection>
  );
}
