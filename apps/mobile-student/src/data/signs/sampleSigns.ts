/**
 * SAMPLE road-sign content copied from the design (all eight groups; English text only for now).
 * The real catalogue is loaded from the database; each sign carries one text per ticket language.
 */
import { signGroup1 } from "./groups/group1";
import { signGroup2 } from "./groups/group2";
import { signGroup3 } from "./groups/group3";
import { signGroup4 } from "./groups/group4";
import { signGroup5 } from "./groups/group5";
import { signGroup6 } from "./groups/group6";
import { signGroup7 } from "./groups/group7";
import { signGroup8 } from "./groups/group8";
import type { SignGroupContent } from "./types";

export type { Sign, SignGroupContent } from "./types";

// Each entry is a getter so a group's (large) module only runs when that group is opened; Metro's inline
// requires turn these references into on-demand requires. Group `n` is at index `n - 1`.
const sampleSignGroups: ReadonlyArray<() => SignGroupContent> = [
  () => signGroup1,
  () => signGroup2,
  () => signGroup3,
  () => signGroup4,
  () => signGroup5,
  () => signGroup6,
  () => signGroup7,
  () => signGroup8,
];

/** How many sign groups the sample catalogue has. */
export const SAMPLE_SIGN_GROUP_COUNT = sampleSignGroups.length;

/** The sample content of one sign group; an unknown group is a programming error, never a silent fallback. */
export function sampleSignGroup(groupId: number): SignGroupContent {
  const load = sampleSignGroups[groupId - 1];
  if (!load) throw new RangeError(`No sample content for sign group ${groupId}`);
  return load();
}
