import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

/*
 * Shared building blocks for the Settings page. Everything here follows the
 * "Calm Academic" system — rounded-[20px] cards, soft shadows, gold accent,
 * quiet dividers — so each section stays visually consistent with Notion /
 * Linear / Stripe-style settings surfaces.
 */

/** A titled settings card with an icon chip in the header. */
export function SettingsSection({
  id,
  icon: Icon,
  title,
  description,
  children,
  footer,
}: {
  id?: string;
  icon: LucideIcon;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <Card
      id={id}
      className="animate-card-pop overflow-hidden rounded-[20px] border-border/70 shadow-sm transition-shadow duration-300 hover:shadow-md"
    >
      <div className="flex items-start gap-4 p-6">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent/12 text-accent ring-1 ring-accent/20">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-xl leading-tight">{title}</h2>
          {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
        </div>
      </div>
      <div className="border-t border-border/60 px-6 py-2">{children}</div>
      {footer ? (
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border/60 bg-muted/30 px-6 py-4">
          {footer}
        </div>
      ) : null}
    </Card>
  );
}

/** One labelled row inside a section. Stacks on mobile, splits on sm+. */
export function SettingRow({
  label,
  hint,
  htmlFor,
  control,
  children,
  align = "center",
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  /** Right-aligned control (switch, select, button). */
  control?: React.ReactNode;
  /** Full-width control rendered under the label (inputs, textareas, grids). */
  children?: React.ReactNode;
  align?: "center" | "start";
}) {
  return (
    <div className="border-b border-border/50 py-4 last:border-b-0">
      <div
        className={cn(
          "flex flex-col gap-3 sm:flex-row sm:justify-between sm:gap-6",
          align === "center" ? "sm:items-center" : "sm:items-start",
        )}
      >
        <div className="min-w-0 space-y-1">
          <Label htmlFor={htmlFor} className="text-sm font-medium">
            {label}
          </Label>
          {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
          {children ? <div className="pt-2">{children}</div> : null}
        </div>
        {control ? <div className="shrink-0 sm:min-w-[200px] sm:text-right">{control}</div> : null}
      </div>
    </div>
  );
}

/** A row whose control is a toggle switch — the most common shape. */
export function ToggleRow({
  label,
  hint,
  checked,
  onCheckedChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
}) {
  const id = React.useId();
  return (
    <SettingRow
      label={label}
      hint={hint}
      htmlFor={id}
      control={
        <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} className="ml-auto" />
      }
    />
  );
}

/** A row whose control is a dropdown selector. */
export function SelectRow({
  label,
  hint,
  value,
  onValueChange,
  options,
  placeholder,
}: {
  label: string;
  hint?: string;
  value: string;
  onValueChange: (v: string) => void;
  options: { value: string; label: string; hint?: string }[];
  placeholder?: string;
}) {
  const id = React.useId();
  return (
    <SettingRow
      label={label}
      hint={hint}
      htmlFor={id}
      control={
        <Select value={value} onValueChange={onValueChange}>
          <SelectTrigger id={id} className="w-full sm:w-[220px]">
            <SelectValue placeholder={placeholder} />
          </SelectTrigger>
          <SelectContent>
            {options.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                <span className="flex flex-col text-left">
                  <span>{o.label}</span>
                  {o.hint ? <span className="text-xs text-muted-foreground">{o.hint}</span> : null}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    />
  );
}

/** Segmented control — pill group for small, mutually-exclusive choices. */
export function SegmentedRow<T extends string>({
  label,
  hint,
  value,
  onValueChange,
  options,
}: {
  label: string;
  hint?: string;
  value: T;
  onValueChange: (v: T) => void;
  options: { value: T; label: string; icon?: LucideIcon }[];
}) {
  return (
    <SettingRow
      label={label}
      hint={hint}
      control={
        <div className="inline-flex flex-wrap gap-1 rounded-full bg-muted p-1">
          {options.map((o) => {
            const Icon = o.icon;
            const active = value === o.value;
            return (
              <button
                key={o.value}
                type="button"
                onClick={() => onValueChange(o.value)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all",
                  active
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
                aria-pressed={active}
              >
                {Icon ? <Icon className="h-3.5 w-3.5" /> : null}
                {o.label}
              </button>
            );
          })}
        </div>
      }
    />
  );
}

/** Labelled progress bar with a value caption. */
export function MeterRow({
  label,
  caption,
  value,
  tone = "accent",
}: {
  label: string;
  caption: string;
  /** 0–100 */
  value: number;
  tone?: "accent" | "primary" | "destructive";
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const bar =
    tone === "destructive" ? "bg-destructive" : tone === "primary" ? "bg-primary" : "bg-accent";
  return (
    <div className="border-b border-border/50 py-4 last:border-b-0">
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground">{caption}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full transition-[width] duration-700 ease-out", bar)}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

/** Compact stat tile used in grids (storage, usage, etc.). */
export function StatTile({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="rounded-2xl border border-border/60 bg-muted/30 p-4">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="h-4 w-4" />
        <span className="text-xs font-medium uppercase tracking-wide">{label}</span>
      </div>
      <div className="mt-2 font-display text-2xl leading-none">{value}</div>
      {sub ? <div className="mt-1 text-xs text-muted-foreground">{sub}</div> : null}
    </div>
  );
}
