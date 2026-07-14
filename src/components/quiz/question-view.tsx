"use client";

import { Check } from "lucide-react";
import { MessageResponse } from "@/components/ai-elements/message";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { QuizQuestion, UserAnswer } from "@/lib/quiz-types";

// Renders a single question's prompt + input, driven by the session state.
// Supports images, code blocks, and math via MessageResponse (streamdown).
export function QuestionView({
  question,
  answer,
  onChoice,
  onText,
  onMatch,
}: {
  question: QuizQuestion;
  answer: UserAnswer;
  onChoice: (i: number) => void;
  onText: (t: string) => void;
  onMatch: (left: number, right: number) => void;
}) {
  return (
    <div className="space-y-5">
      {question.caseContext && (
        <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm">
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            Scenario
          </div>
          <MessageResponse>{question.caseContext}</MessageResponse>
        </div>
      )}

      {question.image && (
        <img
          src={question.image}
          alt=""
          className="max-h-64 w-full rounded-xl border border-border object-contain"
        />
      )}

      <div className="font-display text-xl leading-snug sm:text-2xl">
        <MessageResponse>{question.question}</MessageResponse>
      </div>

      {question.code && (
        <MessageResponse>{`\`\`\`${question.language ?? ""}\n${question.code}\n\`\`\``}</MessageResponse>
      )}

      <QuestionInput
        question={question}
        answer={answer}
        onChoice={onChoice}
        onText={onText}
        onMatch={onMatch}
      />
    </div>
  );
}

function QuestionInput({
  question,
  answer,
  onChoice,
  onText,
  onMatch,
}: {
  question: QuizQuestion;
  answer: UserAnswer;
  onChoice: (i: number) => void;
  onText: (t: string) => void;
  onMatch: (left: number, right: number) => void;
}) {
  if (question.type === "mcq" || question.type === "true_false") {
    return (
      <div className="space-y-2">
        {(question.options ?? []).map((opt, i) => {
          const picked = answer.choice === i;
          return (
            <button
              key={i}
              onClick={() => onChoice(i)}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-all hover:-translate-y-0.5",
                picked
                  ? "border-accent bg-accent/10 shadow-sm"
                  : "border-border bg-card hover:bg-muted/50",
              )}
            >
              <span
                className={cn(
                  "grid h-6 w-6 shrink-0 place-items-center rounded-full border text-xs font-semibold",
                  picked
                    ? "border-accent bg-accent text-accent-foreground"
                    : "border-border text-muted-foreground",
                )}
              >
                {picked ? <Check className="h-3.5 w-3.5" /> : String.fromCharCode(65 + i)}
              </span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>
    );
  }

  if (question.type === "fill_blank" || question.type === "numerical") {
    return (
      <Input
        value={answer.text}
        onChange={(e) => onText(e.target.value)}
        placeholder={question.type === "numerical" ? "Enter your answer…" : "Fill in the blank…"}
        className="text-base"
      />
    );
  }

  if (question.type === "match") {
    const pairs = question.pairs ?? [];
    const rights = pairs.map((p) => p.right);
    return (
      <div className="space-y-2">
        {pairs.map((p, li) => (
          <div
            key={li}
            className="flex items-center gap-3 rounded-xl border border-border bg-card p-2"
          >
            <span className="flex-1 px-2 text-sm font-medium">{p.left}</span>
            <select
              value={answer.matches[li] ?? ""}
              onChange={(e) => onMatch(li, Number(e.target.value))}
              className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="" disabled>
                Match…
              </option>
              {rights.map((r, ri) => (
                <option key={ri} value={ri}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
    );
  }

  // short_answer / long_answer / case_study / coding
  const isCode = question.type === "coding";
  return (
    <Textarea
      value={answer.text}
      onChange={(e) => onText(e.target.value)}
      rows={question.type === "short_answer" ? 3 : 7}
      placeholder={isCode ? "Write your code…" : "Type your answer…"}
      className={cn("text-base", isCode && "font-mono text-sm")}
    />
  );
}
