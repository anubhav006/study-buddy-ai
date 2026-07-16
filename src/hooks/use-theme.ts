import { useCallback } from "react";
import { resolveTheme, usePreferences } from "@/lib/use-preferences";

export type Theme = "light" | "dark";

// Light/dark theme control. Thin wrapper over the shared preferences store so
// the top-nav toggle and Settings → Appearance stay in sync (single source of
// truth: prefs.theme, applied to <html> by applyAppearance).
export function useTheme() {
  const { prefs, update } = usePreferences();
  const theme = resolveTheme(prefs.theme);

  const setTheme = useCallback((t: Theme) => update({ theme: t }), [update]);

  // Toggling from "system" pins the opposite of the current resolved value.
  const toggle = useCallback(
    () => update({ theme: resolveTheme(prefs.theme) === "dark" ? "light" : "dark" }),
    [prefs.theme, update],
  );

  return { theme, setTheme, toggle };
}
