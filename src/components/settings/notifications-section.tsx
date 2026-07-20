import { Bell } from "lucide-react";
import { SettingsSection, ToggleRow } from "@/components/settings/primitives";
import { usePreferences } from "@/lib/use-preferences";

export function NotificationsSection() {
  const { prefs, update } = usePreferences();

  return (
    <SettingsSection
      id="notifications"
      icon={Bell}
      title="Notifications"
      description="Decide what DocTutor nudges you about and how it reaches you."
    >
      <ToggleRow
        label="Study reminders"
        hint="Gentle nudges during your preferred study hours."
        checked={prefs.notifStudyReminders}
        onCheckedChange={(v) => update({ notifStudyReminders: v })}
      />
      <ToggleRow
        label="Flashcard reminders"
        hint="Alerts when cards are due for spaced repetition."
        checked={prefs.notifFlashcardReminders}
        onCheckedChange={(v) => update({ notifFlashcardReminders: v })}
      />
      <ToggleRow
        label="Quiz reminders"
        hint="Prompts to retake quizzes and reinforce weak spots."
        checked={prefs.notifQuizReminders}
        onCheckedChange={(v) => update({ notifQuizReminders: v })}
      />
      <ToggleRow
        label="Goal completion alerts"
        hint="Celebrate when you hit a daily or weekly goal."
        checked={prefs.notifGoalAlerts}
        onCheckedChange={(v) => update({ notifGoalAlerts: v })}
      />
      <ToggleRow
        label="Email notifications"
        hint="Receive a weekly digest and important updates by email."
        checked={prefs.notifEmail}
        onCheckedChange={(v) => update({ notifEmail: v })}
      />
      <ToggleRow
        label="Push notifications"
        hint="Real-time alerts in your browser or device."
        checked={prefs.notifPush}
        onCheckedChange={(v) => update({ notifPush: v })}
      />
    </SettingsSection>
  );
}
