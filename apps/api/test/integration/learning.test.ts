import { randomInt, randomUUID } from "node:crypto";
import { getAuth } from "firebase-admin/auth";
import { beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../../src/app.ts";
import { loadEnv } from "../../src/config.ts";
import { createPlatform } from "../../src/platform.ts";
import { fixedClock } from "../../src/shared/clock.ts";
import { createLogger } from "../../src/shared/logger.ts";

const clock = fixedClock("2026-12-13T08:00:00Z");
let app: ReturnType<typeof buildApp>;

beforeAll(() => {
  process.env["GCLOUD_PROJECT"] = "demo-drivenet";
  const env = loadEnv({ FIRESTORE_EMULATOR_HOST: process.env["FIRESTORE_EMULATOR_HOST"] });
  const logger = createLogger({ level: "silent" });
  const platform = createPlatform(env, clock, logger);
  if (!platform.learning) throw new Error("learning is not configured");
  app = buildApp({
    clock,
    logger,
    learning: {
      module: platform.learning,
      authenticator: platform.authenticator,
      idempotency: platform.idempotency,
    },
  });
});

interface Body {
  [key: string]: unknown;
}

/** A provider login, as the server makes it after the SMS code, or as anybody can make it without one. */
async function providerToken(phoneVerified: boolean): Promise<string> {
  const host = process.env["FIREBASE_AUTH_EMULATOR_HOST"];
  const email = `s${randomInt(1, 1_000_000_000)}@example.com`;
  const call = async (method: "signUp" | "signInWithPassword") => {
    const res = await fetch(
      `http://${host}/identitytoolkit.googleapis.com/v1/accounts:${method}?key=fake`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password: "parool123", returnSecureToken: true }),
      },
    );
    return (await res.json()) as { idToken: string; localId: string };
  };
  const created = await call("signUp");
  if (!phoneVerified) return created.idToken;
  await getAuth().setCustomUserClaims(created.localId, { phoneVerified: true });
  return (await call("signInWithPassword")).idToken;
}

async function student() {
  const authorization = `Bearer ${await providerToken(true)}`;
  const send = async (
    method: "GET" | "POST" | "PUT",
    url: string,
    payload?: object,
    key: string = randomUUID(),
  ) => {
    const reply = await app.inject({
      method,
      url,
      headers: {
        authorization,
        ...(method === "GET" ? {} : { "idempotency-key": key }),
      },
      ...(payload ? { payload } : {}),
    });
    return { status: reply.statusCode, body: reply.json() as Body };
  };
  return {
    get: (url: string) => send("GET", url),
    post: (url: string, payload: object = {}, key?: string) => send("POST", url, payload, key),
    put: (url: string, payload: object, key?: string) => send("PUT", url, payload, key),
  };
}

type Student = Awaited<ReturnType<typeof student>>;
interface Question {
  number: number;
  ticketId: number;
  rightChoice: number | null;
}
interface Test {
  id: string;
  status: string;
  questions: Question[];
}

/** The placeholder bank's answer key. */
const rightFor = (ticketId: number) => (ticketId - 1) % 3;
const wrongFor = (ticketId: number) => (rightFor(ticketId) + 1) % 3;

const startTest = async (who: Student): Promise<Test> => {
  const res = await who.post("/v1/learning/quick-tests", { category: "B" });
  expect(res.status).toBe(201);
  return res.body as unknown as Test;
};

const answer = (who: Student, test: Test, number: number, correct: boolean) => {
  const question = test.questions[number - 1];
  if (!question) throw new Error("no question");
  const choice = correct ? rightFor(question.ticketId) : wrongFor(question.ticketId);
  return who.put(`/v1/learning/quick-tests/${test.id}/answers/${number}`, { choice });
};

const overview = async (who: Student) =>
  (await who.get("/v1/learning/quick-tests")).body as {
    streak: number;
    items: { status: string; failReason: string | null }[];
  };

describe("tickets, mistakes and saved lists against the emulators", () => {
  it("refuses a guest", async () => {
    expect((await app.inject({ url: "/v1/learning/tickets" })).statusCode).toBe(401);
  });

  it("refuses a login whose phone number was never verified", async () => {
    const res = await app.inject({
      url: "/v1/learning/tickets",
      headers: { authorization: `Bearer ${await providerToken(false)}` },
    });
    expect(res.statusCode).toBe(403);
  });

  it("pages through tickets without giving away the answers", async () => {
    const who = await student();
    const first = await who.get("/v1/learning/tickets?limit=2&topicIds=2");
    const items = first.body["items"] as object[];
    expect(items).toHaveLength(2);
    expect(items[0]).not.toHaveProperty("right");
    expect(items[0]).not.toHaveProperty("explanation");
    const next = await who.get(
      `/v1/learning/tickets?limit=2&topicIds=2&cursor=${String(first.body["nextCursor"])}`,
    );
    expect((next.body["items"] as { id: number }[]).map((t) => t.id)).toEqual([8, 11]);
  });

  it("tracks a mistake until it is fixed, counting a retried request once", async () => {
    const who = await student();
    const url = "/v1/learning/tickets/1/answers";
    const key = randomUUID();
    const wrong = await who.post(url, { choice: wrongFor(1) }, key);
    expect(wrong.body).toMatchObject({ correct: false, rightChoice: rightFor(1) });
    await who.post(url, { choice: wrongFor(1) }, key);

    const mistakes = () => who.get("/v1/learning/review?list=mistakes");
    expect((await mistakes()).body["items"]).toEqual([
      expect.objectContaining({ kind: "ticket", id: "1", wrongCount: 1 }),
    ]);
    await who.post(url, { choice: rightFor(1) });
    expect((await mistakes()).body["items"]).toHaveLength(1);
    await who.post(url, { choice: rightFor(1) });
    expect((await mistakes()).body["items"]).toHaveLength(0);
  });

  it("pages the mistakes list without repeats when an entry leaves it", async () => {
    const who = await student();
    for (const id of [2, 10, 3]) {
      await who.post(`/v1/learning/tickets/${id}/answers`, { choice: wrongFor(id) });
    }
    await who.post("/v1/learning/signs/4.1.1/answers", { chosenCode: "4.1.2" });
    const page = async (cursor = "") => {
      const res = await who.get(`/v1/learning/review?list=mistakes&limit=2${cursor}`);
      return res.body as { items: { id: string }[]; nextCursor: string | null };
    };
    const first = await page();
    expect(first.items.map((i) => i.id)).toEqual(["2", "3"]);
    for (let n = 0; n < 2; n++) {
      await who.post("/v1/learning/tickets/3/answers", { choice: rightFor(3) });
    }
    const second = await page(`&cursor=${String(first.nextCursor)}`);
    expect(second.items.map((i) => i.id)).toEqual(["10", "4.1.1"]);
    expect(second.nextCursor).toBeNull();
  });

  it("keeps every answer when several arrive at once", async () => {
    const who = await student();
    await Promise.all(
      [1, 2, 3, 4].map((id) =>
        who.post(`/v1/learning/tickets/${id}/answers`, { choice: rightFor(id) }),
      ),
    );
    expect((await who.get("/v1/learning/progress")).body).toMatchObject({ right: 4, wrong: 0 });
  });

  it("summarises progress; reset keeps saved tickets", async () => {
    const who = await student();
    await who.post("/v1/learning/tickets/1/answers", { choice: rightFor(1) });
    await who.post("/v1/learning/tickets/2/answers", { choice: wrongFor(2) });
    await who.put("/v1/learning/tickets/3/saved", { saved: true });
    const progress = () => who.get("/v1/learning/progress");
    expect((await progress()).body).toMatchObject({
      total: 90,
      right: 1,
      wrong: 1,
      left: 88,
      mistakesCount: 1,
      savedCount: 1,
      nextTicketId: 3,
      recent: [
        { ticketId: 1, correct: true },
        { ticketId: 2, correct: false },
      ],
    });
    await who.post("/v1/learning/progress/reset", { category: "B" });
    expect((await progress()).body).toMatchObject({ right: 0, wrong: 0, savedCount: 1 });
  });

  it("keeps road-sign progress, including range codes", async () => {
    const who = await student();
    const range = encodeURIComponent("1.4.1–1.4.6");
    expect((await who.put(`/v1/learning/signs/${range}/marks`, { learned: true })).body).toEqual({
      learned: true,
      saved: false,
    });
    expect(
      (await who.post("/v1/learning/signs/4.1.1/answers", { chosenCode: "4.1.2" })).body,
    ).toEqual({ correct: false });
    expect((await who.put("/v1/learning/signs/9.9.9/marks", { saved: true })).status).toBe(404);
    expect((await who.get("/v1/learning/signs/progress")).body["items"]).toHaveLength(2);
    const review = await who.get("/v1/learning/review?list=mistakes&kind=sign");
    expect(review.body["items"]).toEqual([expect.objectContaining({ kind: "sign", id: "4.1.1" })]);
  });
});

describe("quick test against the emulators", () => {
  it("runs a passing test and builds the streak", async () => {
    const who = await student();
    const test = await startTest(who);
    expect(test.questions).toHaveLength(30);
    expect(new Set(test.questions.map((q) => q.ticketId)).size).toBe(30);
    expect(test.questions.every((q) => q.rightChoice === null)).toBe(true);

    let last;
    for (let number = 1; number <= 30; number++) {
      last = await answer(who, test, number, number > 5);
    }
    expect(last?.body).toMatchObject({ status: "passed", mistakes: 5, answered: 30 });
    // The history is read from summary fields only, so every value it shows has to have been stored.
    const history = await overview(who);
    expect(history.streak).toBe(1);
    expect(history.items).toEqual([
      {
        id: test.id,
        status: "passed",
        failReason: null,
        finishedAt: expect.any(String),
        durationSeconds: expect.any(Number),
        questionCount: 30,
        mistakes: 5,
        correct: 25,
      },
    ]);
    const mistakes = await who.get("/v1/learning/review?list=mistakes");
    expect(mistakes.body["items"]).toHaveLength(5);
  });

  it("ends on the sixth mistake", async () => {
    const who = await student();
    const test = await startTest(who);
    for (let number = 1; number <= 6; number++) await answer(who, test, number, false);
    const after = await answer(who, test, 7, true);
    expect(after.status).toBe(409);
    expect(await overview(who)).toMatchObject({
      streak: 0,
      items: [{ status: "failed", failReason: "mistakes" }],
    });
  });

  it("fails when the time is over, whatever the device clock says", async () => {
    const who = await student();
    const test = await startTest(who);
    await answer(who, test, 1, true);
    clock.advanceMs(30 * 60_000);
    expect((await answer(who, test, 2, true)).status).toBe(409);
    expect((await who.get(`/v1/learning/quick-tests/${test.id}`)).body).toMatchObject({
      status: "failed",
      failReason: "time",
    });
  });

  it("does not count a test the student left or replaced", async () => {
    const who = await student();
    const left = await startTest(who);
    await who.post(`/v1/learning/quick-tests/${left.id}/abandon`);
    const replaced = await startTest(who);
    await startTest(who);
    expect((await answer(who, replaced, 1, true)).status).toBe(409);
    expect((await overview(who)).items).toEqual([]);
  });

  it("starts one test for a double tap", async () => {
    const who = await student();
    const key = randomUUID();
    const first = await who.post("/v1/learning/quick-tests", { category: "B" }, key);
    const second = await who.post("/v1/learning/quick-tests", { category: "B" }, key);
    expect(second.body["id"]).toBe(first.body["id"]);
  });

  it("accepts only one of two different answers sent at once", async () => {
    const who = await student();
    const test = await startTest(who);
    const [a, b] = await Promise.all([answer(who, test, 1, true), answer(who, test, 1, false)]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const stored = (await who.get(`/v1/learning/quick-tests/${test.id}`)).body;
    expect(Number(stored["correct"]) + Number(stored["mistakes"])).toBe(1);
  });

  it("hides another student's test", async () => {
    const owner = await student();
    const test = await startTest(owner);
    const other = await student();
    expect((await other.get(`/v1/learning/quick-tests/${test.id}`)).status).toBe(404);
    expect((await answer(other, test, 1, true)).status).toBe(404);
  });
});
