import type { TestRun } from "@/data/practice/sampleTestRuns";

/** Number of consecutive passes, newest first, counted up to the goal. */
export function passStreak(runs: readonly TestRun[], passingScore: number, goal: number): number {
  let streak = 0;
  for (const run of runs) {
    if (run.score < passingScore) break;
    streak++;
  }
  return Math.min(streak, goal);
}

export const isPassed = (score: number, passingScore: number) => score >= passingScore;

export const pluralize = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Whole seconds left, worked out from when the test started rather than counted tick by tick:
 * a phone that sleeps or sends the app to the background skips ticks, and a counter would fall behind.
 */
export function secondsLeft(startedAtMs: number, nowMs: number, limitSeconds: number): number {
  const elapsed = Math.floor((nowMs - startedAtMs) / 1000);
  return Math.min(limitSeconds, Math.max(0, limitSeconds - elapsed));
}
