import { randomInt, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { loginEmailFor } from "@drivenet/schemas";
import { buildApp } from "../../src/app.ts";
import { loadEnv } from "../../src/config.ts";
import { createPlatform } from "../../src/platform.ts";
import { fixedClock } from "../../src/shared/clock.ts";
import { createLogger } from "../../src/shared/logger.ts";

/**
 * Gate over what is really written (guide §5.11 and principle 5): run the real flows, then check every stored
 * document and the index file together. A new collection is covered as soon as a flow here writes it.
 */
const PHONE = `+9955${randomInt(10_000_000, 99_999_999)}`;
const CODE = "424242";
const BASE_FIELDS = [
  "id",
  "workspaceId",
  "schemaVersion",
  "version",
  "createdAt",
  "updatedAt",
] as const;

const indexFile = JSON.parse(
  readFileSync(new URL("../../../../firestore.indexes.json", import.meta.url), "utf8"),
) as {
  fieldOverrides: {
    collectionGroup: string;
    fieldPath: string;
    indexes: unknown[];
    ttl?: boolean;
  }[];
};
const overrideFor = (collection: string, field: string) =>
  indexFile.fieldOverrides.find((o) => o.collectionGroup === collection && o.fieldPath === field);

const stored = new Map<string, Record<string, unknown>[]>();

beforeAll(async () => {
  process.env["GCLOUD_PROJECT"] = "demo-drivenet";
  const host = process.env["FIRESTORE_EMULATOR_HOST"];
  await fetch(`http://${host}/emulator/v1/projects/demo-drivenet/databases/(default)/documents`, {
    method: "DELETE",
  });

  const env = loadEnv({
    FIRESTORE_EMULATOR_HOST: host,
    OTP_TEST_PHONES: PHONE,
    OTP_TEST_CODE: CODE,
  });
  const clock = fixedClock("2026-12-13T08:00:00Z");
  const logger = createLogger({ level: "silent" });
  const platform = createPlatform(env, clock, logger);
  const { identity, learning, authenticator, idempotency } = platform;
  if (!identity || !learning) throw new Error("modules are not configured");
  const app = buildApp({
    clock,
    logger,
    auth: { identity, authenticator, idempotency },
    learning: { module: learning, authenticator, idempotency },
  });

  let authorization = "";
  const send = async (method: "POST" | "PUT" | "PATCH", url: string, payload: object) => {
    const res = await app.inject({
      method,
      url,
      payload,
      headers: {
        "idempotency-key": randomUUID(),
        ...(authorization ? { authorization } : {}),
      },
    });
    expect(res.statusCode, `${method} ${url}: ${res.body}`).toBeLessThan(300);
    return res.json() as Record<string, unknown>;
  };

  await send("POST", "/v1/auth/codes", { phone: PHONE, purpose: "signup" });
  const { ticket } = await send("POST", "/v1/auth/codes/verify", {
    phone: PHONE,
    purpose: "signup",
    code: CODE,
  });
  const password = "parool123";
  await send("POST", "/v1/auth/register", {
    ticket,
    password,
    fullName: "Nino Beridze",
    email: "nino@example.com",
  });
  const login = await fetch(
    `http://${process.env["FIREBASE_AUTH_EMULATOR_HOST"]}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: loginEmailFor(PHONE), password, returnSecureToken: true }),
    },
  );
  authorization = `Bearer ${((await login.json()) as { idToken: string }).idToken}`;

  await send("PATCH", "/v1/me", { fullName: "Nino B" });
  await send("POST", "/v1/learning/tickets/1/answers", { choice: 0 });
  await send("POST", "/v1/learning/signs/4.1.1/answers", { chosenCode: "4.1.1" });
  const test = await send("POST", "/v1/learning/quick-tests", { category: "B" });
  await send("PUT", `/v1/learning/quick-tests/${String(test["id"])}/answers/1`, { choice: 0 });

  // Jobs run in the background locally and write their own state; give them a moment to finish.
  await vi.waitFor(async () => {
    const jobs = await getFirestore().collection("jobs").get();
    if (jobs.docs.some((d) => d.get("state") !== "succeeded"))
      throw new Error("jobs still running");
  });

  for (const collection of await getFirestore().listCollections()) {
    const snapshot = await collection.get();
    stored.set(
      collection.id,
      snapshot.docs.map((d) => d.data()),
    );
  }
});

describe("stored documents", () => {
  it("covers every collection the flows write", () => {
    expect([...stored.keys()].sort()).toEqual([
      "idempotency",
      "jobs",
      "phoneVerifications",
      "quickTestActive",
      "quickTests",
      "signProgress",
      "ticketProgress",
      "users",
    ]);
  });

  it("all carry the base fields", () => {
    const missing = [...stored].flatMap(([collection, docs]) =>
      BASE_FIELDS.filter((field) => docs.some((doc) => doc[field] === undefined)).map(
        (field) => `${collection}.${field}`,
      ),
    );
    expect(missing).toEqual([]);
  });

  it("keep no timestamp in a single-field index, which would make one hot spot", () => {
    const indexed = new Set(
      [...stored].flatMap(([collection, docs]) =>
        docs.flatMap((doc) =>
          Object.entries(doc)
            .filter(([, value]) => value instanceof Timestamp)
            .map(([field]) => `${collection}.${field}`),
        ),
      ),
    );
    const notExempted = [...indexed].filter((name) => {
      const [collection = "", field = ""] = name.split(".");
      return overrideFor(collection, field)?.indexes.length !== 0;
    });
    expect(notExempted.sort()).toEqual([]);
  });

  it("have index settings only for collections that exist", () => {
    const unknown = indexFile.fieldOverrides
      .map((o) => o.collectionGroup)
      .filter((name) => !stored.has(name));
    expect([...new Set(unknown)]).toEqual([]);
  });

  it("expire through a TTL policy where they are temporary", () => {
    expect(overrideFor("idempotency", "expiresAt")?.ttl).toBe(true);
    expect(overrideFor("phoneVerifications", "purgeAt")?.ttl).toBe(true);
  });
});
