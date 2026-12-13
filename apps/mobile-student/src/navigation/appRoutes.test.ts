import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// A link to a screen that does not exist only fails when a student taps it. This finds it in the tests instead.
const root = join(import.meta.dirname, "../..");
const filesIn = (dir: string): string[] =>
  readdirSync(join(root, dir), { recursive: true, encoding: "utf8" })
    .filter((name) => /\.tsx?$/.test(name))
    .map((name) => join(root, dir, name));

/** `app/(auth)/sign-up.tsx` → `^/sign-up$`; a `[param]` segment accepts any value. */
const patterns = filesIn("app")
  .map((file) => relative(join(root, "app"), file).replace(/\.tsx$/, ""))
  .filter((route) => !/(^|\/)[_+]/.test(route))
  .map((route) =>
    route
      .split("/")
      .filter((segment) => !/^\(.*\)$/.test(segment) && segment !== "index")
      .join("/")
      .replace(/\[[^\]]+\]/g, "[^/]+"),
  )
  .map((route) => new RegExp(`^/${route}$`));

/** Text in quotes that starts like an app address. API paths (`/v1/...`) are the contract's business. */
const ADDRESS = /["'`](\/(?!v1\/)[a-z][a-z0-9-]*(?:\/(?:[a-z0-9-]+|\$\{[^}]+\}))*)["'`]/g;

const links = [...filesIn("app"), ...filesIn("src")]
  .filter((file) => !/\.test\.tsx?$|\.art\.ts$/.test(file))
  .flatMap((file) =>
    [...readFileSync(file, "utf8").matchAll(ADDRESS)].map((match) => ({
      file: relative(root, file),
      address: (match[1] ?? "").replace(/\$\{[^}]+\}/g, "1"),
    })),
  );

describe("app addresses", () => {
  it("every address the app links to has a screen", () => {
    expect(links.length).toBeGreaterThan(50);
    expect(links.filter(({ address }) => !patterns.some((p) => p.test(address)))).toEqual([]);
  });
});
