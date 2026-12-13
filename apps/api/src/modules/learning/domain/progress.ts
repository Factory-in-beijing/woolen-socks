/** What we remember about one ticket or one road sign for one student. */
export interface Entry {
  readonly last: "right" | "wrong" | null;
  /** On the Mistakes list: answered wrong and not yet answered right often enough. */
  readonly toFix: boolean;
  readonly rightRun: number;
  readonly wrongCount: number;
  readonly saved: boolean;
  readonly learned: boolean;
}

export interface Progress {
  /** Ticket id or sign code → entry. */
  readonly entries: Readonly<Record<string, Entry>>;
  readonly version: number;
  /** null until the record is first stored. */
  readonly createdAt: Date | null;
}

export const emptyProgress: Progress = { entries: {}, version: 0, createdAt: null };

const blank: Entry = {
  last: null,
  toFix: false,
  rightRun: 0,
  wrongCount: 0,
  saved: false,
  learned: false,
};

const change = (progress: Progress, key: string, next: (entry: Entry) => Entry): Progress => ({
  ...progress,
  entries: { ...progress.entries, [key]: next(progress.entries[key] ?? blank) },
  version: progress.version + 1,
});

export const recordAnswer = (
  progress: Progress,
  key: string,
  correct: boolean,
  rightInARowToClear: number,
): Progress =>
  change(progress, key, (entry) => {
    const rightRun = correct ? entry.rightRun + 1 : 0;
    return {
      ...entry,
      last: correct ? "right" : "wrong",
      rightRun,
      wrongCount: entry.wrongCount + (correct ? 0 : 1),
      toFix: correct ? entry.toFix && rightRun < rightInARowToClear : true,
    };
  });

export const mark = (
  progress: Progress,
  key: string,
  marks: { saved?: boolean | undefined; learned?: boolean | undefined },
): Progress =>
  change(progress, key, (entry) => ({
    ...entry,
    saved: marks.saved ?? entry.saved,
    learned: marks.learned ?? entry.learned,
  }));

/** "Reset progress": answers and mistakes are cleared; what the student saved or marked learned stays. */
export function resetAnswers(progress: Progress): Progress {
  const kept = Object.entries(progress.entries)
    .filter(([, entry]) => entry.saved || entry.learned)
    .map(([key, entry]) => [key, { ...blank, saved: entry.saved, learned: entry.learned }]);
  return { ...progress, entries: Object.fromEntries(kept), version: progress.version + 1 };
}
