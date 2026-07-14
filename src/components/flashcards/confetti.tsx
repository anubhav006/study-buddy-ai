"use client";

import { useMemo } from "react";

const COLORS = ["#D4A574", "#3b82f6", "#10b981", "#ef4444", "#8b5cf6", "#f59e0b"];

// A one-shot CSS confetti burst. Rendered briefly on session completion.
export function Confetti({ pieces = 80 }: { pieces?: number }) {
  const bits = useMemo(
    () =>
      Array.from({ length: pieces }, (_, i) => ({
        left: Math.random() * 100,
        dx: `${(Math.random() - 0.5) * 40}vw`,
        dur: `${2 + Math.random() * 1.8}s`,
        delay: `${Math.random() * 0.4}s`,
        color: COLORS[i % COLORS.length],
        size: 6 + Math.random() * 8,
        round: Math.random() > 0.5,
      })),
    [pieces],
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden>
      {bits.map((b, i) => (
        <span
          key={i}
          className="animate-confetti absolute top-[-24px]"
          style={{
            left: `${b.left}%`,
            width: b.size,
            height: b.size * 0.6,
            backgroundColor: b.color,
            borderRadius: b.round ? "9999px" : "2px",
            animationDelay: b.delay,
            // custom props consumed by the confetti-fall keyframe
            ["--dx" as string]: b.dx,
            ["--dur" as string]: b.dur,
          }}
        />
      ))}
    </div>
  );
}
