import { createFileRoute, Link, useNavigate, redirect } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  Layers,
  ListChecks,
  MessagesSquare,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BrandMark, BrandWordmark } from "@/components/brand";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/auth")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: [
      { title: "Sign in — DocTutor" },
      { name: "description", content: "Sign in to DocTutor to upload notes and study with AI." },
    ],
  }),
  component: AuthPage,
});

const REMEMBER_KEY = "doctutor:remembered-email";
const EMAIL_RE = /^\S+@\S+\.\S+$/;

const FEATURES = [
  { icon: MessagesSquare, label: "AI Document Chat" },
  { icon: Sparkles, label: "Instant Summaries" },
  { icon: Layers, label: "Smart Flashcards" },
  { icon: ListChecks, label: "AI Quiz Generator" },
];

const STRENGTH = [
  { label: "Too weak", bar: "bg-destructive", text: "text-destructive" },
  { label: "Weak", bar: "bg-destructive", text: "text-destructive" },
  { label: "Fair", bar: "bg-gold", text: "text-gold" },
  { label: "Good", bar: "bg-gold", text: "text-gold" },
  { label: "Strong", bar: "bg-emerald-500", text: "text-emerald-600 dark:text-emerald-400" },
];

function strengthOf(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return s;
}

type Busy = null | "signin" | "signup" | "google" | "github" | "forgot";

function AuthPage() {
  const navigate = useNavigate();

  const [view, setView] = useState<"auth" | "forgot">("auth");
  const [tab, setTab] = useState("signin");
  const [busy, setBusy] = useState<Busy>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [email, setEmail] = useState(() =>
    typeof window === "undefined" ? "" : (localStorage.getItem(REMEMBER_KEY) ?? ""),
  );
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [confirm, setConfirm] = useState("");
  const [remember, setRemember] = useState(() =>
    typeof window === "undefined" ? false : !!localStorage.getItem(REMEMBER_KEY),
  );
  const [terms, setTerms] = useState(false);

  const strength = useMemo(() => strengthOf(password), [password]);

  function clearError(key: string) {
    setErrors((prev) => {
      if (!(key in prev)) return prev;
      const { [key]: _, ...rest } = prev;
      return rest;
    });
  }

  function switchTab(next: string) {
    setTab(next);
    setErrors({});
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!EMAIL_RE.test(email)) errs.email = "Enter a valid email address.";
    if (!password) errs.password = "Password is required.";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy("signin");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(null);
    if (error) return toast.error(error.message);
    if (remember) localStorage.setItem(REMEMBER_KEY, email);
    else localStorage.removeItem(REMEMBER_KEY);
    toast.success("Welcome back!");
    navigate({ to: "/dashboard" });
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = "Please enter your full name.";
    if (!EMAIL_RE.test(email)) errs.email = "Enter a valid email address.";
    if (password.length < 8) errs.password = "Password must be at least 8 characters.";
    if (confirm !== password) errs.confirm = "Passwords don't match.";
    if (!terms) errs.terms = "Please accept the terms to continue.";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy("signup");
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { full_name: name.trim() },
      },
    });
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success("Account created! Welcome to DocTutor.");
    navigate({ to: "/dashboard" });
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    if (!EMAIL_RE.test(email)) {
      setErrors({ email: "Enter a valid email address." });
      return;
    }
    setErrors({});
    setBusy("forgot");
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + "/reset-password",
    });
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success("Check your inbox for a password reset link.");
    setView("auth");
  }

  async function handleOAuth(provider: "google" | "github") {
    setBusy(provider);
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: window.location.origin + "/dashboard" },
    });
    if (error) {
      setBusy(null);
      const label = provider === "google" ? "Google" : "GitHub";
      // Supabase returns "Unsupported provider: provider is not enabled" until
      // the provider is configured in the dashboard (Authentication → Providers).
      if (/not enabled/i.test(error.message)) {
        toast.error(`${label} sign-in isn't set up yet`, {
          description: `Enable the ${label} provider in the Supabase dashboard to use this.`,
        });
      } else if (/invalid authentication credentials|oauth 2 access token|invalid.*credentials/i.test(error.message)) {
        toast.error(`${label} sign-in credentials are invalid`, {
          description:
            "Check the Google OAuth Client ID/Secret in Supabase and verify the redirect URI matches the Google Cloud OAuth client.",
        });
      } else {
        toast.error(error.message || `${label} sign-in failed`);
      }
    }
  }

  return (
    <div className="grid min-h-screen md:grid-cols-[45fr_55fr] lg:grid-cols-[2fr_3fr]">
      <HeroPanel />

      <div className="relative flex items-center justify-center overflow-hidden bg-gradient-to-b from-background to-secondary/50 px-4 py-10 sm:px-6">
        <div
          aria-hidden
          className="glow-gold pointer-events-none absolute -top-32 -right-20 h-96 w-96 rounded-full"
        />
        <div
          aria-hidden
          className="glow-ink pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full"
        />

        <div className="relative w-full max-w-[450px]">
          <Link
            to="/"
            className="group/brand mb-8 flex items-center justify-center gap-2 md:hidden"
          >
            <BrandMark size="md" />
            <BrandWordmark className="text-2xl" />
          </Link>

          <div className="glass rounded-[20px] p-6 shadow-2xl shadow-ink/10 sm:p-8">
            {view === "forgot" ? (
              <div
                key="forgot"
                className="animate-in fade-in slide-in-from-bottom-2 space-y-5 duration-300"
              >
                <button
                  type="button"
                  onClick={() => {
                    setView("auth");
                    setErrors({});
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <ArrowLeft className="h-4 w-4" /> Back to sign in
                </button>
                <div>
                  <h1 className="font-display text-3xl">Reset password</h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Enter your email and we'll send you a link to reset your password.
                  </p>
                </div>
                <form className="space-y-4" onSubmit={handleForgot} noValidate>
                  <FloatingField
                    id="forgot-email"
                    label="Email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(v) => {
                      setEmail(v);
                      clearError("email");
                    }}
                    error={errors.email}
                  />
                  <SubmitButton busy={busy === "forgot"} busyLabel="Sending link...">
                    Send Reset Link
                  </SubmitButton>
                </form>
              </div>
            ) : (
              <Tabs value={tab} onValueChange={switchTab}>
                <TabsList className="grid h-11 w-full grid-cols-2 rounded-xl p-1">
                  <TabsTrigger value="signin" className="rounded-lg">
                    Sign In
                  </TabsTrigger>
                  <TabsTrigger value="signup" className="rounded-lg">
                    Create Account
                  </TabsTrigger>
                </TabsList>

                <TabsContent
                  value="signin"
                  className="animate-in fade-in slide-in-from-bottom-2 mt-6 space-y-5 duration-300"
                >
                  <div>
                    <h1 className="font-display text-3xl">Welcome back</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Pick up where you left off.
                    </p>
                  </div>

                  <SocialButtons busy={busy} onOAuth={handleOAuth} />
                  <Divider />

                  <form className="space-y-4" onSubmit={handleSignIn} noValidate>
                    <FloatingField
                      id="signin-email"
                      label="Email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(v) => {
                        setEmail(v);
                        clearError("email");
                      }}
                      error={errors.email}
                    />
                    <PasswordField
                      id="signin-password"
                      label="Password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(v) => {
                        setPassword(v);
                        clearError("password");
                      }}
                      error={errors.password}
                    />
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="remember"
                        className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground"
                      >
                        <Checkbox
                          id="remember"
                          checked={remember}
                          onCheckedChange={(v) => setRemember(v === true)}
                        />
                        Remember me
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setView("forgot");
                          setErrors({});
                        }}
                        className="rounded-md text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <SubmitButton busy={busy === "signin"} busyLabel="Signing in...">
                      Sign In
                    </SubmitButton>
                  </form>

                  <p className="text-center text-sm text-muted-foreground">
                    Don't have an account?{" "}
                    <button
                      type="button"
                      onClick={() => switchTab("signup")}
                      className="rounded-md font-medium text-foreground underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      Create one
                    </button>
                  </p>
                </TabsContent>

                <TabsContent
                  value="signup"
                  className="animate-in fade-in slide-in-from-bottom-2 mt-6 space-y-5 duration-300"
                >
                  <div>
                    <h1 className="font-display text-3xl">Start studying</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Free. No credit card required.
                    </p>
                  </div>

                  <SocialButtons busy={busy} onOAuth={handleOAuth} />
                  <Divider />

                  <form className="space-y-4" onSubmit={handleSignUp} noValidate>
                    <FloatingField
                      id="signup-name"
                      label="Full Name"
                      autoComplete="name"
                      value={name}
                      onChange={(v) => {
                        setName(v);
                        clearError("name");
                      }}
                      error={errors.name}
                    />
                    <FloatingField
                      id="signup-email"
                      label="Email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(v) => {
                        setEmail(v);
                        clearError("email");
                      }}
                      error={errors.email}
                    />
                    <div className="space-y-2">
                      <PasswordField
                        id="signup-password"
                        label="Password"
                        autoComplete="new-password"
                        value={password}
                        onChange={(v) => {
                          setPassword(v);
                          clearError("password");
                        }}
                        error={errors.password}
                      />
                      {password.length > 0 && (
                        <div
                          aria-live="polite"
                          className="animate-in fade-in space-y-1.5 px-1 duration-200"
                        >
                          <div className="flex gap-1.5">
                            {[0, 1, 2, 3].map((i) => (
                              <div
                                key={i}
                                className={cn(
                                  "h-1 flex-1 rounded-full transition-colors duration-300",
                                  i < strength ? STRENGTH[strength].bar : "bg-muted",
                                )}
                              />
                            ))}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Password strength:{" "}
                            <span className={cn("font-medium", STRENGTH[strength].text)}>
                              {STRENGTH[strength].label}
                            </span>
                          </p>
                        </div>
                      )}
                    </div>
                    <PasswordField
                      id="signup-confirm"
                      label="Confirm Password"
                      autoComplete="new-password"
                      value={confirm}
                      onChange={(v) => {
                        setConfirm(v);
                        clearError("confirm");
                      }}
                      error={errors.confirm}
                    />
                    <div className="space-y-1">
                      <label
                        htmlFor="terms"
                        className="flex cursor-pointer items-start gap-2 text-sm text-muted-foreground"
                      >
                        <Checkbox
                          id="terms"
                          checked={terms}
                          onCheckedChange={(v) => {
                            setTerms(v === true);
                            clearError("terms");
                          }}
                          aria-invalid={!!errors.terms}
                          className="mt-0.5"
                        />
                        <span>
                          I agree to the{" "}
                          <span className="font-medium text-foreground underline underline-offset-4">
                            Terms of Service
                          </span>{" "}
                          and{" "}
                          <span className="font-medium text-foreground underline underline-offset-4">
                            Privacy Policy
                          </span>
                        </span>
                      </label>
                      {errors.terms && (
                        <p className="animate-in fade-in slide-in-from-top-1 px-1 text-xs text-destructive duration-200">
                          {errors.terms}
                        </p>
                      )}
                    </div>
                    <SubmitButton busy={busy === "signup"} busyLabel="Creating account...">
                      Create Account
                    </SubmitButton>
                  </form>

                  <p className="text-center text-sm text-muted-foreground">
                    Already have an account?{" "}
                    <button
                      type="button"
                      onClick={() => switchTab("signin")}
                      className="rounded-md font-medium text-foreground underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      Sign in
                    </button>
                  </p>
                </TabsContent>
              </Tabs>
            )}
          </div>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            Free forever plan · No credit card required
          </p>
        </div>
      </div>
    </div>
  );
}

/* ── Left hero panel ─────────────────────────────────────────────────── */

function HeroPanel() {
  return (
    <div className="paper-grain relative hidden flex-col justify-between overflow-hidden bg-ink p-8 text-parchment md:flex lg:p-12">
      <div
        aria-hidden
        className="animate-aurora pointer-events-none absolute -top-32 -left-32 h-[28rem] w-[28rem] rounded-full bg-gold/15 blur-3xl"
      />
      <div
        aria-hidden
        className="animate-aurora pointer-events-none absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-[oklch(0.32_0.06_252)]/60 blur-3xl [animation-delay:-9s]"
      />

      <Link
        to="/"
        className="relative flex w-fit items-center gap-2 rounded-md focus-visible:ring-2 focus-visible:ring-gold focus-visible:outline-none"
      >
        <span className="grid h-9 w-9 place-items-center rounded-md bg-accent text-accent-foreground shadow-lg shadow-gold/20">
          <GraduationCap className="h-5 w-5" />
        </span>
        <BrandWordmark tone="inverse" className="text-2xl" />
      </Link>

      <div className="relative my-8 space-y-10">
        <HeroIllustration />

        <div>
          <h2 className="font-display bg-gradient-to-r from-parchment via-parchment to-gold bg-clip-text text-4xl leading-tight text-transparent lg:text-[2.6rem]">
            Study Smarter with AI.
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-parchment/70 lg:text-base">
            Upload your study materials and instantly generate summaries, quizzes, flashcards,
            notes, and mind maps.
          </p>
        </div>

        <ul className="grid gap-3.5 lg:grid-cols-2">
          {FEATURES.map(({ icon: Icon, label }) => (
            <li key={label} className="group flex items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-parchment/10 bg-parchment/5 text-gold transition-all duration-300 group-hover:scale-105 group-hover:border-gold/30 group-hover:bg-gold/10">
                <Icon className="h-4.5 w-4.5" />
              </span>
              <span className="text-sm font-medium text-parchment/90">{label}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="relative text-xs text-parchment/50">© 2026 DocTutor</div>
    </div>
  );
}

function HeroIllustration() {
  return (
    <div aria-hidden className="relative mx-auto max-w-sm">
      <div className="rounded-2xl border border-parchment/10 bg-parchment/5 p-4 shadow-2xl shadow-black/20 backdrop-blur-md">
        <div className="flex items-center gap-2.5 border-b border-parchment/10 pb-3">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-gold/15 text-gold">
            <FileText className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-medium text-parchment/90">Biology_Chapter_4.pdf</p>
            <p className="text-[10px] text-parchment/50">24 pages · uploaded just now</p>
          </div>
        </div>
        <div className="mt-3 space-y-2.5">
          <div className="ml-auto w-fit max-w-[80%] rounded-xl rounded-br-sm bg-gold/20 px-3 py-1.5 text-xs text-parchment/90">
            Summarize photosynthesis for me
          </div>
          <div className="w-fit max-w-[85%] rounded-xl rounded-bl-sm bg-parchment/10 p-3">
            <div className="mb-2 flex items-center gap-1.5 text-[10px] font-medium text-gold">
              <Sparkles className="h-3 w-3" /> DocTutor
            </div>
            <div className="space-y-1.5">
              <div className="skeleton-shimmer h-1.5 w-40 rounded-full" />
              <div className="skeleton-shimmer h-1.5 w-32 rounded-full" />
              <div className="skeleton-shimmer h-1.5 w-36 rounded-full" />
            </div>
          </div>
        </div>
      </div>

      <div className="animate-float absolute -top-5 -right-4 flex items-center gap-2 rounded-xl border border-parchment/10 bg-ink/80 px-3 py-2 shadow-xl shadow-black/30 backdrop-blur-md">
        <Layers className="h-3.5 w-3.5 text-gold" />
        <span className="text-[11px] font-medium text-parchment/90">12 flashcards ready</span>
      </div>
      <div className="animate-float-delayed absolute -bottom-5 -left-3 flex items-center gap-2 rounded-xl border border-parchment/10 bg-ink/80 px-3 py-2 shadow-xl shadow-black/30 backdrop-blur-md">
        <ListChecks className="h-3.5 w-3.5 text-gold" />
        <span className="text-[11px] font-medium text-parchment/90">Quiz score · 92%</span>
      </div>
    </div>
  );
}

/* ── Form building blocks ────────────────────────────────────────────── */

function FloatingField({
  id,
  label,
  type = "text",
  value,
  onChange,
  error,
  autoComplete,
  trailing,
}: {
  id: string;
  label: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  autoComplete?: string;
  trailing?: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <div className="relative">
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder=" "
          autoComplete={autoComplete}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(
            "peer h-13 w-full rounded-xl border border-input bg-background/60 px-4 pt-4 pb-1 text-sm shadow-sm transition-all duration-200 outline-none",
            "focus:border-ring focus:bg-background focus:ring-2 focus:ring-ring/25",
            error && "border-destructive focus:border-destructive focus:ring-destructive/20",
            trailing && "pr-12",
          )}
        />
        <label
          htmlFor={id}
          className={cn(
            "pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-sm text-muted-foreground transition-all duration-200",
            "peer-focus:top-3.5 peer-focus:text-[11px] peer-focus:font-medium peer-focus:text-foreground",
            "peer-[:not(:placeholder-shown)]:top-3.5 peer-[:not(:placeholder-shown)]:text-[11px] peer-[:not(:placeholder-shown)]:font-medium",
          )}
        >
          {label}
        </label>
        {trailing}
      </div>
      {error && (
        <p
          id={`${id}-error`}
          className="animate-in fade-in slide-in-from-top-1 px-1 text-xs text-destructive duration-200"
        >
          {error}
        </p>
      )}
    </div>
  );
}

function PasswordField(props: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  autoComplete?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <FloatingField
      {...props}
      type={show ? "text" : "password"}
      trailing={
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? "Hide password" : "Show password"}
          className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      }
    />
  );
}

function SubmitButton({
  busy,
  busyLabel,
  children,
}: {
  busy: boolean;
  busyLabel: string;
  children: React.ReactNode;
}) {
  return (
    <Button
      type="submit"
      disabled={busy}
      className="h-11 w-full rounded-xl text-sm font-medium shadow-md transition-all duration-200 hover:shadow-lg active:scale-[0.98]"
    >
      {busy ? (
        <>
          <Spinner /> {busyLabel}
        </>
      ) : (
        children
      )}
    </Button>
  );
}

function SocialButtons({
  busy,
  onOAuth,
}: {
  busy: Busy;
  onOAuth: (p: "google" | "github") => void;
}) {
  return (
    <div className="grid gap-2.5">
      <Button
        type="button"
        variant="outline"
        onClick={() => onOAuth("google")}
        disabled={busy !== null}
        className="h-11 w-full rounded-xl transition-all duration-200 hover:bg-secondary/60 active:scale-[0.98]"
      >
        {busy === "google" ? <Spinner /> : <GoogleIcon />}
        Continue with Google
      </Button>
      <Button
        type="button"
        variant="outline"
        onClick={() => onOAuth("github")}
        disabled={busy !== null}
        className="h-11 w-full rounded-xl transition-all duration-200 hover:bg-secondary/60 active:scale-[0.98]"
      >
        {busy === "github" ? <Spinner /> : <GitHubIcon />}
        Continue with GitHub
      </Button>
    </div>
  );
}

function Divider() {
  return (
    <div className="relative">
      <div className="absolute inset-0 flex items-center">
        <span className="w-full border-t border-border" />
      </div>
      <div className="relative flex justify-center text-xs tracking-wider uppercase">
        <span className="bg-transparent px-2 text-muted-foreground backdrop-blur-sm">or</span>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A11 11 0 0 0 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52Z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55v-1.94c-3.2.7-3.87-1.54-3.87-1.54-.52-1.33-1.28-1.68-1.28-1.68-1.04-.72.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.75 2.69 1.25 3.34.95.1-.74.4-1.25.72-1.53-2.55-.29-5.23-1.28-5.23-5.68 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.16 1.18a11 11 0 0 1 5.76 0c2.19-1.49 3.15-1.18 3.15-1.18.63 1.59.24 2.76.12 3.05.74.8 1.18 1.83 1.18 3.09 0 4.42-2.69 5.39-5.25 5.67.41.35.77 1.05.77 2.12v3.15c0 .3.2.67.8.55A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}
