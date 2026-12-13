import type { Href, useRouter } from "expo-router";

/** Ends a flow (log-in, log-out): nothing of it stays mounted, so "back" cannot walk into it again. */
export function startOver(router: ReturnType<typeof useRouter>, href: Href): void {
  if (router.canDismiss()) router.dismissAll();
  router.replace(href);
}
