import { GraduationCap, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

/*
 * Shared brand lockup — used by the landing nav, app sidebar, and mobile
 * top-nav so the logo reads identically everywhere.
 *
 * Mark: ink-gradient tile with a soft gold glow on hover and a small gold
 * sparkle badge. Wordmark: "Doc" in foreground ink, "Tutor" in a brass
 * gradient — premium, on-palette, no new colors introduced.
 */

const MARK_SIZES = {
  sm: { tile: "h-8 w-8 rounded-lg", icon: "h-4 w-4", spark: "h-3.5 w-3.5 -right-1 -top-1" },
  md: { tile: "h-9 w-9 rounded-xl", icon: "h-5 w-5", spark: "h-4 w-4 -right-1 -top-1" },
  lg: { tile: "h-10 w-10 rounded-xl", icon: "h-5 w-5", spark: "h-4 w-4 -right-1 -top-1" },
} as const;

export function BrandMark({
  size = "md",
  className,
}: {
  size?: keyof typeof MARK_SIZES;
  className?: string;
}) {
  const s = MARK_SIZES[size];
  return (
    <span className={cn("relative inline-block shrink-0", className)}>
      <span
        className={cn(
          "grid place-items-center bg-gradient-to-br from-primary via-primary to-primary/60 text-primary-foreground shadow-md ring-1 ring-inset ring-white/10 transition-all duration-300 group-hover/brand:shadow-lg group-hover/brand:shadow-accent/25",
          s.tile,
        )}
      >
        <GraduationCap className={cn(s.icon, "drop-shadow-sm")} />
      </span>
      {/* Gold sparkle badge */}
      <span
        aria-hidden
        className={cn(
          "absolute grid place-items-center rounded-full bg-accent text-accent-foreground shadow-sm ring-2 ring-background transition-transform duration-300 group-hover/brand:rotate-12 group-hover/brand:scale-110",
          s.spark,
        )}
      >
        <Sparkles className="h-2 w-2" />
      </span>
    </span>
  );
}

export function BrandWordmark({
  className,
  tone = "default",
}: {
  className?: string;
  /** "inverse" for fixed-dark surfaces (auth hero) where foreground ink would vanish. */
  tone?: "default" | "inverse";
}) {
  return (
    <span className={cn("font-display font-bold tracking-tight", className)}>
      <span className={tone === "inverse" ? "text-parchment" : "text-foreground"}>Doc</span>
      <span className="bg-gradient-to-r from-accent via-accent to-accent/70 bg-clip-text text-transparent">
        Tutor
      </span>
    </span>
  );
}
