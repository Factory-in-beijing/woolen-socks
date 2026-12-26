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

/** One entry of a stored record, read and written without the hundreds of others beside it. */
export interface EntryRecord {
  readonly key: string;
  /** undefined until the student first touches this ticket or sign. */
  readonly entry: Entry | undefined;
  /** Version of the whole record; 0 when it is not stored yet. */
  readonly version: number;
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

export const recordAnswer = (
  entry: Entry = blank,
  correct: boolean,
  rightInARowToClear: number,
): Entry => {
  const rightRun = correct ? entry.rightRun + 1 : 0;
  return {
    ...entry,
    last: correct ? "right" : "wrong",
    rightRun,
    wrongCount: entry.wrongCount + (correct ? 0 : 1),
    toFix: correct ? entry.toFix && rightRun < rightInARowToClear : true,
  };
};

export const mark = (
  entry: Entry = blank,
  marks: { saved?: boolean | undefined; learned?: boolean | undefined },
): Entry => ({
  ...entry,
  saved: marks.saved ?? entry.saved,
  learned: marks.learned ?? entry.learned,
});

/** "Reset progress": answers and mistakes are cleared; what the student saved or marked learned stays. */
export function resetAnswers(progress: Progress): Progress {
  const kept = Object.entries(progress.entries)
    .filter(([, entry]) => entry.saved || entry.learned)
    .map(([key, entry]) => [key, { ...blank, saved: entry.saved, learned: entry.learned }]);
  return { ...progress, entries: Object.fromEntries(kept), version: progress.version + 1 };
}
