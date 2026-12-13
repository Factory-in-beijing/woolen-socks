import { describe, expect, it } from "vitest";
import { principalId, type PrincipalId } from "../../../shared/domain/ids.ts";
import { fixedClock } from "../../../shared/clock.ts";
import { InMemoryUnitOfWork } from "../../../shared/jobs/testing.ts";
import { IDENTITY_DEFINITION } from "../definition.ts";
import type { Profile } from "../domain/ports.ts";
import type { Verification } from "../domain/verification.ts";
import type { IdentityDeps } from "./deps.ts";
import { register } from "./register.usecase.ts";

const phone = "+995555000001";
const key = "a".repeat(64);
const clock = fixedClock("2026-12-13T08:00:00Z");

/** In-memory ports; `beforeProfile` lets a test run something between "login created" and "profile written". */
function world(beforeProfile: () => Promise<void>) {
  let verification: Verification = {
    phone,
    purpose: "signup",
    sentAt: clock.now(),
    attemptsUsed: 0,
    day: "2026-12-13",
    sentThatDay: 1,
    verifiedAt: clock.now(),
    consumedAt: null,
    claimedAt: null,
    definitionVersion: 1,
  };
  const logins = new Map<PrincipalId, string>();
  const profiles = new Map<PrincipalId, Profile>();
  let next = 0;
  let pause = beforeProfile;
  const deps = {
    clock,
    uow: new InMemoryUnitOfWork(),
    rules: IDENTITY_DEFINITION,
    codes: { ticketMatches: () => true },
    verifications: {
      get: async () => verification,
      save: (_: unknown, __: string, value: Verification) => void (verification = value),
    },
    profiles: {
      get: async (_: unknown, id: PrincipalId) => profiles.get(id),
      create: (_: unknown, id: PrincipalId, profile: Profile) => void profiles.set(id, profile),
    },
    identity: {
      findByPhone: async (p: string) => [...logins].find(([, login]) => login === p)?.[0],
      create: async (p: string) => {
        const id = principalId(`u${++next}`);
        logins.set(id, p);
        const run = pause;
        pause = async () => undefined;
        await run();
        return id;
      },
      remove: async (id: PrincipalId) => void logins.delete(id),
    },
  } as unknown as IdentityDeps;
  return { deps, logins, profiles };
}

const input = {
  ticket: `${key}.mac`,
  password: "parool123",
  fullName: "Nino Beridze",
  email: "nino@example.com",
};

describe("register", () => {
  it("leaves a working account when a second request arrives half way through the first", async () => {
    let second: unknown;
    const w = world(async () => {
      second = await register(w.deps, input);
    });
    const first = await register(w.deps, input);

    expect(first.ok).toBe(true);
    expect(second).toMatchObject({ ok: false });
    // The one login and the one profile are the same person.
    expect([...w.logins.keys()]).toEqual([...w.profiles.keys()]);
  });
});
