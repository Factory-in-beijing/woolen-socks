import { describe, expect, it } from "vitest";
import { idempotencyStoreContract } from "../../../test/support/idempotency-store-contract.ts";
import { AppError } from "../errors.ts";
import { principalId } from "../domain/ids.ts";
import { hashRequest, withIdempotency, type IdempotencyScope } from "./idempotency.ts";
import { InMemoryIdempotencyStore } from "./in-memory-store.ts";

idempotencyStoreContract("in-memory", () => new InMemoryIdempotencyStore());

const scope: IdempotencyScope = {
  principalId: principalId("u1"),
  route: "POST /v1/bookings",
  key: "key-12345678",
};

describe("withIdempotency (principle 6)", () => {
  it("double submit = one effect and the same response", async () => {
    const store = new InMemoryIdempotencyStore();
    let effects = 0;
    const run = async () => {
      effects += 1;
      return { status: 201, body: { bookingId: "b-1" } };
    };
    const first = await withIdempotency(store, scope, { slot: 1 }, run);
    const second = await withIdempotency(store, scope, { slot: 1 }, run);
    expect(effects).toBe(1);
    expect(second).toEqual(first);
  });

  it("keeps no response that holds a credential, and runs again on a retry", async () => {
    const store = new InMemoryIdempotencyStore();
    let runs = 0;
    const run = async () => ({ status: 200, body: { ticket: `t${++runs}` } });
    const options = { storeSuccess: false };
    await withIdempotency(store, scope, {}, run, options);
    await withIdempotency(store, scope, {}, run, options);
    expect(runs).toBe(2);
  });

  it("still answers when the outcome cannot be recorded, and reports it", async () => {
    const down = async () => {
      throw new Error("store down");
    };
    const reported: unknown[] = [];
    const store = new InMemoryIdempotencyStore();
    store.complete = down;
    store.abandon = down;
    const options = { onRecordError: (error: unknown) => void reported.push(error) };

    const ok = async () => ({ status: 201, body: { done: true } });
    await expect(withIdempotency(store, scope, {}, ok, options)).resolves.toEqual(await ok());

    const busy = async (): Promise<never> => {
      throw new AppError("dependency_unavailable", "busy");
    };
    const other = { ...scope, key: "key-87654321" };
    await expect(withIdempotency(store, other, {}, busy, options)).rejects.toMatchObject({
      message: "busy",
    });
    expect(reported).toHaveLength(2);
  });

  it("key order in the body does not matter; a changed body is a conflict", async () => {
    expect(hashRequest({ a: 1, b: { c: 2, d: 3 } })).toBe(hashRequest({ b: { d: 3, c: 2 }, a: 1 }));
    const store = new InMemoryIdempotencyStore();
    await withIdempotency(store, scope, { slot: 1 }, async () => ({ status: 200, body: {} }));
    await expect(
      withIdempotency(store, scope, { slot: 2 }, async () => ({ status: 200, body: {} })),
    ).rejects.toMatchObject({
      code: "idempotency_mismatch",
    });
  });

  it("a second request while the first is still running is a conflict, not a second effect", async () => {
    const store = new InMemoryIdempotencyStore();
    let release: () => void = () => undefined;
    const gate = new Promise<void>((r) => (release = r));
    let effects = 0;
    const slow = withIdempotency(store, scope, {}, async () => {
      effects += 1;
      await gate;
      return { status: 200, body: {} };
    });
    await expect(
      withIdempotency(store, scope, {}, async () => ({ status: 200, body: {} })),
    ).rejects.toMatchObject({
      code: "idempotency_conflict",
    });
    release();
    await slow;
    expect(effects).toBe(1);
  });

  it("expected business failures are replayed identically (slot_taken stays slot_taken)", async () => {
    const store = new InMemoryIdempotencyStore();
    let runs = 0;
    const run = async () => {
      runs += 1;
      throw new AppError("slot_taken", "Slot is taken");
    };
    await expect(withIdempotency(store, scope, {}, run)).rejects.toMatchObject({
      code: "slot_taken",
    });
    await expect(withIdempotency(store, scope, {}, run)).rejects.toMatchObject({
      code: "slot_taken",
    });
    expect(runs).toBe(1);
  });

  it("a replayed failure still says which field was wrong and why", async () => {
    const store = new InMemoryIdempotencyStore();
    const fieldErrors = [{ path: "phone", message: "already_registered" }];
    const run = async () => {
      throw new AppError("validation_failed", "Request validation failed", { fieldErrors });
    };
    for (const attempt of ["first", "replay"]) {
      await expect(withIdempotency(store, scope, {}, run), attempt).rejects.toMatchObject({
        code: "validation_failed",
        fieldErrors,
      });
    }
  });

  it('"wait a little" is not remembered: the same key works once the wait is over', async () => {
    const store = new InMemoryIdempotencyStore();
    let runs = 0;
    const run = async () => {
      runs += 1;
      if (runs === 1) throw new AppError("rate_limited", "Wait before asking for another code");
      return { status: 202, body: "sent" };
    };
    await expect(withIdempotency(store, scope, {}, run)).rejects.toMatchObject({
      code: "rate_limited",
    });
    expect(await withIdempotency(store, scope, {}, run)).toEqual({ status: 202, body: "sent" });
  });

  it("outages and bugs are not stored: the same key may be retried", async () => {
    const store = new InMemoryIdempotencyStore();
    let runs = 0;
    const flaky = async () => {
      runs += 1;
      if (runs === 1) throw new AppError("payment_unavailable", "Bank is down");
      if (runs === 2) throw new Error("bug");
      return { status: 200, body: { ok: true } };
    };
    await expect(withIdempotency(store, scope, {}, flaky)).rejects.toMatchObject({
      code: "payment_unavailable",
    });
    await expect(withIdempotency(store, scope, {}, flaky)).rejects.toThrow("bug");
    expect(await withIdempotency(store, scope, {}, flaky)).toEqual({
      status: 200,
      body: { ok: true },
    });
  });
});
