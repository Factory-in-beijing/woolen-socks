/**
 * Declarative rules of M5 theory (principle 12). Records store the version they ran under.
 * Numbers come from the functions map (STU-13: 30 questions, 5 mistakes, 30 minutes) and the screens
 * ("5 passes in a row", "right twice in a row and it leaves" the mistakes list, 6 recent tickets).
 */
export const LEARNING_DEFINITION = {
  version: 1,
  quickTest: {
    questionCount: 30,
    maxMistakes: 5,
    timeLimitMinutes: 30,
    passesInRowGoal: 5,
    /** Open question #8: does the test stop at the mistake that goes over the limit? The design says yes. */
    stopWhenOverLimit: true,
    /** How many finished runs the landing screen lists. Working assumption. */
    historySize: 10,
  },
  mistakes: { rightInARowToClear: 2 },
  recentTickets: 6,
} as const;

export type LearningRules = typeof LEARNING_DEFINITION;
export type QuickTestRules = LearningRules["quickTest"];
