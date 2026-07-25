"use client";

import { useEffect, useRef, useState } from "react";
import { MessageResponse } from "@/components/ai-elements/message";
import { cn } from "@/lib/utils";

type Props = {
  front: string;
  back: string;
  flipped: boolean;
  onFlip: () => void;
  onSwipe?: (dir: "left" | "right") => void;
};

// The centered study card. Click / tap flips it with a smooth 3D rotation;
// horizontal swipes advance the deck on touch devices. Content on both faces is
// rendered as markdown (text, images, tables, code, LaTeX) via MessageResponse.
export function FlashcardCard({ front, back, flipped, onFlip, onSwipe }: Props) {
  const start = useRef<{ x: number; y: number } | null>(null);

  function onPointerDown(e: React.PointerEvent) {
    start.current = { x: e.clientX, y: e.clientY };
  }
  function onPointerUp(e: React.PointerEvent) {
    const s = start.current;
    start.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      onSwipe?.(dx < 0 ? "left" : "right");
    } else if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
      onFlip();
    }
  }

  return (
    <div className="[perspective:1600px]">
      <div
        role="button"
        tabIndex={0}
        aria-label={
          flipped ? "Answer. Click to show question." : "Question. Click to reveal answer."
        }
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onKeyDown={(e) => {
          if (e.key === "Enter") onFlip();
        }}
        className={cn(
          "group relative w-full cursor-pointer select-none",
          "min-h-[280px] sm:min-h-[360px]",
          "transition-transform duration-500 [transform-style:preserve-3d]",
          "motion-reduce:duration-0",
          flipped && "[transform:rotateY(180deg)]",
        )}
      >
        <Face side="Question" tone="front">
          {front}
        </Face>
        <Face side="Answer" tone="back" className="[transform:rotateY(180deg)]">
          {back}
        </Face>
      </div>
    </div>
  );
}

function Face({
  children,
  side,
  tone,
  className,
}: {
  children: string;
  side: string;
  tone: "front" | "back";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "absolute inset-0 flex flex-col rounded-[20px] border border-border bg-card p-5 shadow-lg sm:p-8",
        "[backface-visibility:hidden]",
        tone === "back" && "ring-1 ring-accent/30",
        className,
      )}
    >
      <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
        <span className={cn(tone === "back" ? "text-accent" : "text-muted-foreground")}>
          {side}
        </span>
        <span className="hidden sm:inline">Space to flip</span>
      </div>
      <div className="touch-scroll flex flex-1 items-center justify-center overflow-y-auto py-4 sm:py-6">
        <div className="w-full text-center text-lg leading-relaxed [&_.katex]:text-[1.05em] [&>*]:mx-auto [&_pre]:text-left [&_table]:mx-auto [&_ul]:text-left [&_ol]:text-left">
          <ScaledContent>{children}</ScaledContent>
        </div>
      </div>
    </div>
  );
}

// Nudges the type size down a touch for very long card faces so they stay
// readable without scrolling on the common case.
function ScaledContent({ children }: { children: string }) {
  const [dense, setDense] = useState(false);
  useEffect(() => {
    setDense(children.length > 320);
  }, [children]);
  return (
    <div className={cn("font-display", dense ? "text-base sm:text-lg" : "text-xl sm:text-2xl")}>
      <MessageResponse>{children}</MessageResponse>
    </div>
  );
}
