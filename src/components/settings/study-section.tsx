import { CalendarClock, Target } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { SelectRow, SettingRow, SettingsSection } from "@/components/settings/primitives";
import { TIMEZONES, usePreferences } from "@/lib/use-preferences";

function daysUntil(dateStr: string): number | null {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export function StudySection() {
  const { prefs, update } = usePreferences();
  const countdown = daysUntil(prefs.examDate);

  return (
    <SettingsSection
      id="study"
      icon={Target}
      title="Study Preferences"
      description="Set goals and study rhythms to keep your momentum going."
    >
      <SettingRow
        label="Daily study goal"
        hint="Target focused minutes per day."
        control={
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={5}
              max={720}
              step={5}
              value={prefs.dailyGoalMinutes}
              onChange={(e) => update({ dailyGoalMinutes: Number(e.target.value) || 0 })}
              className="w-24"
            />
            <span className="text-sm text-muted-foreground">min</span>
          </div>
        }
      />

      <SettingRow
        label="Weekly goal"
        hint="Total minutes to aim for each week."
        control={
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={30}
              max={5000}
              step={30}
              value={prefs.weeklyGoalMinutes}
              onChange={(e) => update({ weeklyGoalMinutes: Number(e.target.value) || 0 })}
              className="w-24"
            />
            <span className="text-sm text-muted-foreground">min</span>
          </div>
        }
      />

      <SettingRow
        label="Preferred study hours"
        hint="When you like to study — used for reminders."
        control={
          <div className="flex items-center gap-2">
            <Input
              type="time"
              value={prefs.studyHoursStart}
              onChange={(e) => update({ studyHoursStart: e.target.value })}
              className="w-[120px]"
            />
            <span className="text-sm text-muted-foreground">to</span>
            <Input
              type="time"
              value={prefs.studyHoursEnd}
              onChange={(e) => update({ studyHoursEnd: e.target.value })}
              className="w-[120px]"
            />
          </div>
        }
      />

      <SettingRow
        label="Default Pomodoro duration"
        hint="Length of a single focus session."
        control={
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={5}
              max={90}
              step={5}
              value={prefs.pomodoroMinutes}
              onChange={(e) => update({ pomodoroMinutes: Number(e.target.value) || 0 })}
              className="w-24"
            />
            <span className="text-sm text-muted-foreground">min</span>
          </div>
        }
      />

      <SettingRow
        label="Exam countdown"
        hint="Track the days remaining to a key exam."
        align="start"
      >
        <div className="grid max-w-md gap-2 sm:grid-cols-2">
          <Input
            value={prefs.examName}
            onChange={(e) => update({ examName: e.target.value })}
            placeholder="Exam name (e.g. Finals)"
          />
          <Input
            type="date"
            value={prefs.examDate}
            onChange={(e) => update({ examDate: e.target.value })}
          />
        </div>
        {countdown !== null ? (
          <div className="mt-3">
            <Badge variant="secondary" className="gap-1.5">
              <CalendarClock className="h-3.5 w-3.5" />
              {countdown > 0
                ? `${countdown} day${countdown === 1 ? "" : "s"} until ${prefs.examName || "your exam"}`
                : countdown === 0
                  ? `${prefs.examName || "Your exam"} is today — good luck!`
                  : `${prefs.examName || "Exam"} was ${Math.abs(countdown)} day${Math.abs(countdown) === 1 ? "" : "s"} ago`}
            </Badge>
          </div>
        ) : null}
      </SettingRow>

      <SelectRow
        label="Time zone"
        hint="Used to schedule reminders at the right local time."
        value={prefs.timezone}
        onValueChange={(v) => update({ timezone: v })}
        options={TIMEZONES}
      />
    </SettingsSection>
  );
}
