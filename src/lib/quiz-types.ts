// Shared quiz domain types used by the AI generator, the player, and the
// results/review/analytics views. Kept framework-free so it can be imported
// on the server (quiz-ai.functions.ts) and the client alike.

export type QuestionType =
  | "mcq"
  | "true_false"
  | "fill_blank"
  | "short_answer"
  | "long_answer"
  | "match"
  | "case_study"
  | "numerical"
  | "coding";

export type Difficulty = "easy" | "medium" | "hard";

export const QUESTION_TYPES: {
  value: QuestionType;
  label: string;
  hint: string;
  open: boolean; // graded by AI/self rather than exact comparison
}[] = [
  { value: "mcq", label: "Multiple Choice", hint: "One correct option", open: false },
  { value: "true_false", label: "True / False", hint: "Binary choice", open: false },
  { value: "fill_blank", label: "Fill in the Blank", hint: "Type the missing term", open: false },
  { value: "short_answer", label: "Short Answer", hint: "A sentence or two", open: true },
  { value: "long_answer", label: "Long Answer", hint: "A structured response", open: true },
  { value: "match", label: "Match the Following", hint: "Pair items across columns", open: false },
  { value: "case_study", label: "Case Study", hint: "Analyse a scenario", open: true },
  { value: "numerical", label: "Numerical", hint: "Compute a value", open: true },
  { value: "coding", label: "Coding", hint: "Write a short program", open: true },
];

export const DIFFICULTIES: { value: Difficulty | "mixed"; label: string }[] = [
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
  { value: "mixed", label: "Mixed" },
];

// A single match pair (left prompt → right answer).
export type MatchPair = { left: string; right: string };

// One quiz question. Not all fields apply to every type; renderers switch on
// `type`. `answer` is the canonical correct answer as a string (or the correct
// option text for choice types) so review + AI grading have a target.
export type QuizQuestion = {
  id: string;
  type: QuestionType;
  question: string;
  topic: string;
  difficulty: Difficulty;
  points: number;
  // Choice-based (mcq / true_false)
  options?: string[];
  correctIndex?: number;
  // Free-form target answer (fill_blank / short / long / numerical / coding / case_study)
  answer?: string;
  // Matching
  pairs?: MatchPair[];
  // Optional rich media / context
  code?: string; // fenced code shown with the prompt
  language?: string; // code language hint
  image?: string; // image URL to display
  caseContext?: string; // scenario text for case studies
  explanation?: string;
  reference?: string; // short quote/citation from the source
};

export const isOpenType = (t: QuestionType): boolean =>
  t === "short_answer" ||
  t === "long_answer" ||
  t === "case_study" ||
  t === "numerical" ||
  t === "coding";

// The user's response to one question, plus session metadata.
export type UserAnswer = {
  // choice index for mcq/true_false, else null
  choice: number | null;
  // free text for open + fill_blank
  text: string;
  // for match: index of chosen right-item per left-item
  matches: Record<number, number>;
  confidence: number; // 0..100
  timeMs: number;
  marked: boolean; // marked for review
  flagged: boolean;
  skipped: boolean;
};

// Per-question grading outcome persisted in quiz_attempts.details.
export type GradedQuestion = {
  questionId: string;
  type: QuestionType;
  topic: string;
  difficulty: Difficulty;
  points: number;
  earned: number; // points awarded (may be fractional for AI-graded)
  correct: boolean; // earned >= points (full credit)
  partial: boolean; // 0 < earned < points
  skipped: boolean;
  confidence: number;
  timeMs: number;
  yourAnswer: string;
  correctAnswer: string;
  feedback?: string; // AI feedback for open answers
};
