/** Route of a sign group screen; group 1 is the unsuffixed route (`/sign-group`), the others carry their number. */
export const signGroupRoute = (groupId: number) => `/sign-group${groupId === 1 ? "" : groupId}`;

/** Route of a sign group's quiz screen, numbered the same way as the group screens. */
export const signQuizRoute = (groupId: number) => `/sign-quiz${groupId === 1 ? "" : groupId}`;
