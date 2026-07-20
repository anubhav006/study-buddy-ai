import { Sparkles } from "lucide-react";
import { SelectRow, SettingsSection, ToggleRow } from "@/components/settings/primitives";
import {
  AI_MODELS,
  usePreferences,
  type ExplanationStyle,
  type FlashcardStyle,
  type QuizDifficulty,
  type ResponseLength,
} from "@/lib/use-preferences";

const RESPONSE_LENGTHS: { value: ResponseLength; label: string; hint: string }[] = [
  { value: "short", label: "Concise", hint: "Straight to the point" },
  { value: "medium", label: "Balanced", hint: "Recommended" },
  { value: "long", label: "In-depth", hint: "Thorough coverage" },
];

const EXPLANATION_STYLES: { value: ExplanationStyle; label: string; hint: string }[] = [
  { value: "simple", label: "Simple", hint: "Plain-language, beginner friendly" },
  { value: "standard", label: "Standard", hint: "Clear and structured" },
  { value: "detailed", label: "Detailed", hint: "Rigorous with examples" },
];

const QUIZ_DIFFICULTIES: { value: QuizDifficulty; label: string; hint?: string }[] = [
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
  { value: "adaptive", label: "Adaptive", hint: "Adjusts to your performance" },
];

const FLASHCARD_STYLES: { value: FlashcardStyle; label: string; hint?: string }[] = [
  { value: "concise", label: "Concise" },
  { value: "detailed", label: "Detailed" },
  { value: "qa", label: "Question & Answer" },
];

export function AISection() {
  const { prefs, update } = usePreferences();

  return (
    <SettingsSection
      id="ai"
      icon={Sparkles}
      title="AI Preferences"
      description="Tune how DocTutor generates summaries, flashcards and quizzes for you."
    >
      <SelectRow
        label="Default AI model"
        hint="Applied to new generations. Faster models use fewer credits."
        value={prefs.aiModel}
        onValueChange={(v) => update({ aiModel: v })}
        options={AI_MODELS}
      />
      <SelectRow
        label="Response length"
        value={prefs.responseLength}
        onValueChange={(v) => update({ responseLength: v as ResponseLength })}
        options={RESPONSE_LENGTHS}
      />
      <SelectRow
        label="Explanation style"
        value={prefs.explanationStyle}
        onValueChange={(v) => update({ explanationStyle: v as ExplanationStyle })}
        options={EXPLANATION_STYLES}
      />
      <SelectRow
        label="Quiz difficulty"
        value={prefs.quizDifficulty}
        onValueChange={(v) => update({ quizDifficulty: v as QuizDifficulty })}
        options={QUIZ_DIFFICULTIES}
      />
      <SelectRow
        label="Flashcard style"
        value={prefs.flashcardStyle}
        onValueChange={(v) => update({ flashcardStyle: v as FlashcardStyle })}
        options={FLASHCARD_STYLES}
      />

      <ToggleRow
        label="Auto-generate summary"
        hint="Create a summary automatically after each upload."
        checked={prefs.autoSummary}
        onCheckedChange={(v) => update({ autoSummary: v })}
      />
      <ToggleRow
        label="Auto-generate flashcards"
        hint="Build a deck from new documents without asking."
        checked={prefs.autoFlashcards}
        onCheckedChange={(v) => update({ autoFlashcards: v })}
      />
      <ToggleRow
        label="Auto-generate quiz"
        hint="Draft a practice quiz once a document is processed."
        checked={prefs.autoQuiz}
        onCheckedChange={(v) => update({ autoQuiz: v })}
      />
      <ToggleRow
        label="Smart recommendations"
        hint="Suggest what to study next based on your activity."
        checked={prefs.smartRecommendations}
        onCheckedChange={(v) => update({ smartRecommendations: v })}
      />
    </SettingsSection>
  );
}
