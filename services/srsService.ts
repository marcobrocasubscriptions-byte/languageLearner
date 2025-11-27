import { ReviewQuality } from "../types";
import type { SrsData } from "../types";
import { formatDateToYyyyMmDd } from "./dateHelper";

const MIN_EASE_FACTOR = 1.3;

/*
ReviewQuality must map 1:1 to SM-2:
0 = null / complete blackout
1 = incorrect response; wrong but familiar
2 = incorrect response; almost correct
3 = correct but hard to recall
4 = correct with minor hesitation
5 = perfect response
*/

/**
 * True SM-2 algorithm implementation using days.
 * Fully matches the original SuperMemo 1987 rules.
 */
export const calculateSm2 = (
  srsData: SrsData,
  quality: ReviewQuality
): Pick<
  SrsData,
  "ease_factor" | "interval" | "repetition" | "next_review_date"
> => {
  let { ease_factor, interval, repetition } = srsData;

  // Map the app's 0-3 ReviewQuality enum to the standard SM-2 0-5 quality scale.
  // This ensures that "Hard", "Good", and "Easy" are correctly treated as successes.
  // Again (0) -> 0 (Fail)
  // Hard (1)  -> 3 (Success)
  // Good (2)  -> 4 (Success)
  // Easy (3)  -> 5 (Success)
  const sm2QualityMap = [0, 3, 4, 5];
  const sm2Quality = sm2QualityMap[quality] ?? 0; // Default to 0 if quality is out of bounds

  // 1. Adjust the ease factor ALWAYS (even on failure — official SM-2)
  ease_factor =
    ease_factor +
    (0.1 - (5 - sm2Quality) * (0.08 + (5 - sm2Quality) * 0.02));

  if (ease_factor < MIN_EASE_FACTOR) ease_factor = MIN_EASE_FACTOR;

  // 2. If quality < 3 → failed review
  if (sm2Quality < 3) {
    repetition = 0;
    interval = 1; // next day
  } else {
    // successful recall
    repetition += 1;

    if (repetition === 1) interval = 1;
    else if (repetition === 2) interval = 6;
    else interval = Math.round(interval * ease_factor);
  }

  // 3. Calculate next review date (in days)
  const next = new Date();
  next.setHours(0, 0, 0, 0);
  next.setDate(next.getDate() + interval);

  const next_review_date = formatDateToYyyyMmDd(next);

  return {
    ease_factor,
    interval,
    repetition,
    next_review_date,
  };
};
