/** An entry of the ticket list: a module heading or a topic card. */
type Entry = { kind: "module" | "topic"; key: string };

/** One on-screen line of the list. */
export type Line<T extends Entry> = { key: string; entries: T[] };

/**
 * Splits the list into screen lines for a virtualised list: a module heading takes a line of its own,
 * topic cards go two to a line.
 */
export function toLines<T extends Entry>(entries: readonly T[]): Line<T>[] {
  const lines: Line<T>[] = [];
  for (const entry of entries) {
    const open = lines[lines.length - 1];
    const fits = entry.kind === "topic" && open?.entries[0]?.kind === "topic";
    if (fits && open.entries.length < 2) open.entries.push(entry);
    else lines.push({ key: entry.key, entries: [entry] });
  }
  return lines;
}
