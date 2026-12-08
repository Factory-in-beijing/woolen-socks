export type Sign = { code: string; name: string; description: string; svg: string };

export type SignGroupContent = {
  id: number;
  title: string;
  signs: Sign[];
  /** Indexes into `signs` the sample student has already learned. */
  learned: number[];
  /** Indexes into `signs` in the order a sample quiz round asks about them. */
  quizOrder: number[];
};
