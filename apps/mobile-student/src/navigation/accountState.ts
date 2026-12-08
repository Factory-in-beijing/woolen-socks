/**
 * The three states a student can be in. The design has its own home, course and account screens for each; the
 * server decides which one applies (principle 2), and for now the sample screens simply declare theirs.
 *  - guest: not signed in
 *  - member: signed in, course not bought
 *  - purchased: signed in with the course
 */
export type AccountState = "guest" | "member" | "purchased";

export type TabKey = "home" | "course" | "account";

/** The screen behind each bottom tab, per account state. */
export const TAB_ROUTES: Record<AccountState, Record<TabKey, string>> = {
  guest: { home: "/home", course: "/my-course-locked", account: "/sign-in" },
  member: { home: "/home-member", course: "/my-course-member", account: "/account" },
  purchased: { home: "/home-signed-in", course: "/my-course", account: "/account" },
};
