import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, Loader2, Plus, Save, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SelectRow, SettingRow, SettingsSection } from "@/components/settings/primitives";
import { STUDY_LEVELS, usePreferences } from "@/lib/use-preferences";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (name.slice(0, 2) || "ST").toUpperCase();
}

export function ProfileSection() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { prefs, update } = usePreferences();
  const fileRef = useRef<HTMLInputElement>(null);

  // display_name + avatar_url are the only profile fields the DB persists.
  const profile = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("display_name, avatar_url")
        .eq("id", user!.id)
        .maybeSingle();
      return data;
    },
  });

  const [fullName, setFullName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [subjectDraft, setSubjectDraft] = useState("");

  // Seed local edit state once the profile arrives.
  useEffect(() => {
    if (profile.data) {
      setFullName(profile.data.display_name ?? "");
      setAvatarUrl(profile.data.avatar_url ?? null);
    }
  }, [profile.data]);

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("profiles")
        .update({ display_name: fullName.trim() || null, avatar_url: avatarUrl })
        .eq("id", user!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile", user?.id] });
      toast.success("Profile updated");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save profile"),
  });

  function onPickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2_000_000) {
      toast.error("Please choose an image under 2 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setAvatarUrl(String(reader.result));
    reader.readAsDataURL(file);
    toast.success("Photo ready — click Save to keep it");
  }

  function addSubject() {
    const v = subjectDraft.trim();
    if (!v) return;
    if (prefs.subjects.some((s) => s.toLowerCase() === v.toLowerCase())) {
      setSubjectDraft("");
      return;
    }
    update({ subjects: [...prefs.subjects, v].slice(0, 12) });
    setSubjectDraft("");
  }

  const displayName = fullName || user?.email?.split("@")[0] || "Student";

  return (
    <SettingsSection
      id="profile"
      icon={UserRound}
      title="Profile"
      description="This information appears across DocTutor and on shared content."
      footer={
        <Button onClick={() => save.mutate()} disabled={save.isPending || !user}>
          {save.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save changes
        </Button>
      }
    >
      {/* Avatar + identity header */}
      <div className="flex flex-col items-start gap-5 border-b border-border/50 py-5 sm:flex-row sm:items-center">
        <div className="relative">
          <Avatar className="h-20 w-20 border border-border shadow-sm">
            {avatarUrl ? <AvatarImage src={avatarUrl} alt={displayName} /> : null}
            <AvatarFallback className="bg-primary text-lg font-semibold text-primary-foreground">
              {initialsOf(displayName)}
            </AvatarFallback>
          </Avatar>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-full border border-border bg-card text-foreground shadow-md transition-transform hover:scale-110"
            aria-label="Change profile photo"
          >
            <Camera className="h-4 w-4" />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onPickPhoto}
          />
        </div>
        <div className="min-w-0">
          <div className="font-display text-lg">{displayName}</div>
          <div className="truncate text-sm text-muted-foreground">{user?.email}</div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              <Camera className="h-4 w-4" /> Upload
            </Button>
            {avatarUrl ? (
              <Button variant="ghost" size="sm" onClick={() => setAvatarUrl(null)}>
                <X className="h-4 w-4" /> Remove
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      <SettingRow label="Full name" htmlFor="full-name" align="start">
        <Input
          id="full-name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Ada Lovelace"
          className="max-w-md"
        />
      </SettingRow>

      <SettingRow label="Username" htmlFor="username" hint="Your unique @handle." align="start">
        <div className="flex max-w-md items-center">
          <span className="grid h-9 place-items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm text-muted-foreground">
            @
          </span>
          <Input
            id="username"
            value={prefs.username}
            onChange={(e) => update({ username: e.target.value.replace(/\s/g, "").toLowerCase() })}
            placeholder="ada"
            className="rounded-l-none"
          />
        </div>
      </SettingRow>

      <SettingRow label="Email" htmlFor="email" hint="Managed in Account settings." align="start">
        <Input id="email" value={user?.email ?? ""} disabled className="max-w-md" />
      </SettingRow>

      <SettingRow label="Bio" htmlFor="bio" hint="A short line about what you study." align="start">
        <Textarea
          id="bio"
          value={prefs.bio}
          onChange={(e) => update({ bio: e.target.value.slice(0, 200) })}
          placeholder="Aspiring data scientist focused on ML and statistics."
          className="max-w-md"
          rows={3}
        />
        <div className="mt-1 text-xs text-muted-foreground">{prefs.bio.length}/200</div>
      </SettingRow>

      <SelectRow
        label="Study level"
        value={prefs.studyLevel}
        onValueChange={(v) => update({ studyLevel: v })}
        options={STUDY_LEVELS}
      />

      <SettingRow label="Institution" htmlFor="institution" align="start">
        <Input
          id="institution"
          value={prefs.institution}
          onChange={(e) => update({ institution: e.target.value })}
          placeholder="University of Cambridge"
          className="max-w-md"
        />
      </SettingRow>

      <SettingRow
        label="Preferred subjects"
        hint="Used to personalise recommendations."
        align="start"
      >
        <div className="max-w-md">
          <div className="flex flex-wrap gap-2">
            {prefs.subjects.length === 0 ? (
              <span className="text-sm text-muted-foreground">No subjects yet.</span>
            ) : (
              prefs.subjects.map((s) => (
                <Badge key={s} variant="secondary" className="gap-1 py-1 pr-1">
                  {s}
                  <button
                    type="button"
                    onClick={() => update({ subjects: prefs.subjects.filter((x) => x !== s) })}
                    className="grid h-4 w-4 place-items-center rounded-full hover:bg-foreground/10"
                    aria-label={`Remove ${s}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))
            )}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Input
              value={subjectDraft}
              onChange={(e) => setSubjectDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSubject();
                }
              }}
              placeholder="Add a subject…"
            />
            <Button type="button" variant="outline" size="icon" onClick={addSubject}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </SettingRow>
    </SettingsSection>
  );
}
