import { beforeAll, describe, expect, it } from "vitest";
import { systemClock } from "../../src/shared/clock.ts";
import { fixedClock } from "../../src/shared/clock.ts";
import { principalId } from "../../src/shared/domain/ids.ts";
import { FirestoreIdempotencyStore } from "../../src/shared/infrastructure/firestore-idempotency-store.ts";
import { firestore } from "../../src/shared/infrastructure/firebase.ts";
import { idempotencyStoreContract } from "../support/idempotency-store-contract.ts";

beforeAll(() => {
  process.env["GCLOUD_PROJECT"] = "demo-drivenet";
});

idempotencyStoreContract(
  "firestore",
  () => new FirestoreIdempotencyStore(firestore(), systemClock, 60_000, 30_000),
);

describe("FirestoreIdempotencyStore document shape", () => {
  it("stores the owning principal on the record (root collection + owner field)", async () => {
    const store = new FirestoreIdempotencyStore(firestore(), systemClock, 60_000, 30_000);
    const scope = {
      principalId: principalId("u-owner"),
      route: "POST /v1/x",
      key: `owner-${Date.now()}`,
    };
    await store.begin(scope, "h1");
    const snap = await firestore()
      .collection("idempotency")
      .where("principalId", "==", "u-owner")
      .limit(1)
      .get();
    expect(snap.empty).toBe(false);
  });
});

describe("FirestoreIdempotencyStore expiry", () => {
  it("treats an expired record as absent (TTL deletion can lag)", async () => {
    const clock = fixedClock("2027-01-01T00:00:00Z");
    const store = new FirestoreIdempotencyStore(firestore(), clock, 1_000, 10_000);
    const scope = {
      principalId: principalId("u-exp"),
      route: "POST /v1/x",
      key: `expiry-${Date.now()}`,
    };
    expect(await store.begin(scope, "h1")).toEqual({ kind: "started" });
    expect(await store.begin(scope, "h1")).toEqual({ kind: "in_progress" });
    clock.advanceMs(2_000);
    expect(await store.begin(scope, "h2")).toEqual({ kind: "started" });
  });
});

describe("FirestoreIdempotencyStore lease", () => {
  it("lets a retry take over from a request that died half way", async () => {
    const clock = fixedClock("2027-01-01T00:00:00Z");
    const store = new FirestoreIdempotencyStore(firestore(), clock, 60_000, 5_000);
    const scope = {
      principalId: principalId("u-lease"),
      route: "POST /v1/x",
      key: `lease-${Date.now()}`,
    };
    expect(await store.begin(scope, "h1")).toEqual({ kind: "started" });
    clock.advanceMs(4_999);
    expect(await store.begin(scope, "h1")).toEqual({ kind: "in_progress" });
    clock.advanceMs(1);
    expect(await store.begin(scope, "h2")).toEqual({ kind: "mismatch" });
    expect(await store.begin(scope, "h1")).toEqual({ kind: "started" });
  });
});
