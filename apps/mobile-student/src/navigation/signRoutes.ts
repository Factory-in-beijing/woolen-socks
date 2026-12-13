/** Addresses of the road-sign screens. */
export const signGroupRoute = (groupId: number) => `/sign-group/${groupId}`;
export const signQuizRoute = (groupId: number) => `/sign-quiz/${groupId}`;

/** The group number from an address, or null when it is not one of the groups (a mistyped or old link). */
export function parseSignGroupId(value: unknown, groupCount: number): number | null {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return null;
  const groupId = Number(value);
  return groupId <= groupCount ? groupId : null;
}
