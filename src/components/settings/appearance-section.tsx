import { Check, Monitor, Moon, Palette, Sun, Type } from "lucide-react";
import {
  SegmentedRow,
  SelectRow,
  SettingRow,
  SettingsSection,
  ToggleRow,
} from "@/components/settings/primitives";
import {
  ACCENTS,
  LANGUAGES,
  usePreferences,
  type FontSize,
  type ThemeMode,
} from "@/lib/use-preferences";
import { cn } from "@/lib/utils";

export function AppearanceSection() {
  const { prefs, update } = usePreferences();

  return (
    <SettingsSection
      id="appearance"
      icon={Palette}
      title="Appearance"
      description="Personalise how DocTutor looks. Changes apply instantly and autosave."
    >
      {/* Theme */}
      <SegmentedRow<ThemeMode>
        label="Theme"
        hint="Choose light, dark, or match your system."
        value={prefs.theme}
        onValueChange={(v) => update({ theme: v })}
        options={[
          { value: "light", label: "Light", icon: Sun },
          { value: "dark", label: "Dark", icon: Moon },
          { value: "system", label: "System", icon: Monitor },
        ]}
      />

      {/* Accent color */}
      <SettingRow label="Accent color" hint="Used for highlights, focus rings and links.">
        <div className="flex flex-wrap gap-2 pt-1">
          {ACCENTS.map((a) => {
            const active = prefs.accent === a.key;
            return (
              <button
                key={a.key}
                type="button"
                onClick={() => update({ accent: a.key })}
                title={a.label}
                aria-label={a.label}
                aria-pressed={active}
                className={cn(
                  "grid h-9 w-9 place-items-center rounded-full ring-2 ring-offset-2 ring-offset-card transition-transform hover:scale-110",
                  active ? "ring-foreground" : "ring-transparent",
                )}
                style={{ backgroundColor: a.value }}
              >
                {active ? <Check className="h-4 w-4 text-white drop-shadow" /> : null}
              </button>
            );
          })}
        </div>
      </SettingRow>

      {/* Font size */}
      <SegmentedRow<FontSize>
        label="Font size"
        hint="Adjust base text size across the app."
        value={prefs.fontSize}
        onValueChange={(v) => update({ fontSize: v })}
        options={[
          { value: "sm", label: "Small", icon: Type },
          { value: "md", label: "Default", icon: Type },
          { value: "lg", label: "Large", icon: Type },
        ]}
      />

      {/* Density */}
      <SegmentedRow
        label="Layout density"
        hint="Compact tightens spacing to fit more on screen."
        value={prefs.density}
        onValueChange={(v) => update({ density: v })}
        options={[
          { value: "comfortable", label: "Comfortable" },
          { value: "compact", label: "Compact" },
        ]}
      />

      {/* Sidebar collapse */}
      <ToggleRow
        label="Collapse sidebar by default"
        hint="Start with a slim, icon-only navigation rail."
        checked={prefs.sidebarCollapsed}
        onCheckedChange={(v) => update({ sidebarCollapsed: v })}
      />

      {/* Language */}
      <SelectRow
        label="Language"
        hint="Interface language for menus and labels."
        value={prefs.language}
        onValueChange={(v) => update({ language: v })}
        options={LANGUAGES}
      />
    </SettingsSection>
  );
}
