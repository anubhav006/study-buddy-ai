// SM-2 spaced-repetition scheduling.
// Reference: https://super-memory.com/english/ol/sm2.htm
//
// `quality` is the recall grade for a review, 0–5. Grades below 3 are lapses:
// the card's repetition count resets and it is shown again the next day.

export type SrsState = {
  interval: number; // days until the card was next due
  easeFactor: number; // multiplier applied to the interval as recall improves
  repetitions: number; // number of consecutive successful reviews
};

export type SrsUpdate = SrsState & {
  dueInDays: number; // days from today the card should next appear
};

export const MIN_EASE_FACTOR = 1.3;

// Review grades mapped to SM-2 quality values.
export const GRADES = {
  again: 1,
  hard: 3,
  good: 4,
  easy: 5,
} as const;

export type Grade = keyof typeof GRADES;

export function schedule(state: SrsState, quality: number): SrsUpdate {
  let { interval, easeFactor, repetitions } = state;

  if (quality < 3) {
    // Lapse: relearn from the start, due again tomorrow.
    repetitions = 0;
    interval = 1;
  } else {
    repetitions += 1;
    if (repetitions === 1) interval = 1;
    else if (repetitions === 2) interval = 6;
    else interval = Math.round(interval * easeFactor);
  }

  // Adjust ease factor by grade, clamped so it never collapses.
  easeFactor = Math.max(
    MIN_EASE_FACTOR,
    easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)),
  );

  return { interval, easeFactor, repetitions, dueInDays: interval };
}

// ISO date (YYYY-MM-DD) `days` from `from`, for the `due_date` column.
export function dueDateFrom(from: Date, days: number): string {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
