import { randomInt, randomUUID } from "node:crypto";
import { getFirestore } from "firebase-admin/firestore";
import { beforeAll, describe, expect, it } from "vitest";
import { loginEmailFor } from "@drivenet/schemas";
import { buildApp } from "../../src/app.ts";
import { loadEnv } from "../../src/config.ts";
import { createPlatform } from "../../src/platform.ts";
import { fixedClock } from "../../src/shared/clock.ts";
import { createLogger } from "../../src/shared/logger.ts";

const CODE = "424242";
const phones = Array.from({ length: 8 }, () => `+9955${randomInt(10_000_000, 99_999_999)}`);
function phoneAt(index: number): string {
  const phone = phones[index];
  if (!phone) throw new Error("no such test number");
  return phone;
}
const logs: string[] = [];
const clock = fixedClock("2026-12-12T08:00:00Z");

let app: ReturnType<typeof buildApp>;

beforeAll(() => {
  process.env["GCLOUD_PROJECT"] = "demo-drivenet";
  const env = loadEnv({
    FIRESTORE_EMULATOR_HOST: process.env["FIRESTORE_EMULATOR_HOST"],
    OTP_TEST_PHONES: phones.join(","),
    OTP_TEST_CODE: CODE,
  });
  const logger = createLogger({ level: "trace", destination: { write: (l) => void logs.push(l) } });
  const platform = createPlatform(env, clock, logger);
  if (!platform.identity) throw new Error("identity is not configured");
  app = buildApp({
    clock,
    logger,
    auth: {
      identity: platform.identity,
      authenticator: platform.authenticator,
      idempotency: platform.idempotency,
    },
  });
});

const post = (url: string, payload: object, key: string = randomUUID()) =>
  app.inject({ method: "POST", url, payload, headers: { "idempotency-key": key } });

/** What the app will do: log in against the identity provider with the derived address. */
async function logIn(phone: string, password: string): Promise<string | undefined> {
  const host = process.env["FIREBASE_AUTH_EMULATOR_HOST"];
  const res = await fetch(
    `http://${host}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: loginEmailFor(phone), password, returnSecureToken: true }),
    },
  );
  return ((await res.json()) as { idToken?: string }).idToken;
}

async function ticketFor(phone: string, purpose: "signup" | "reset") {
  expect((await post("/v1/auth/codes", { phone, purpose })).statusCode).toBe(202);
  const res = await post("/v1/auth/codes/verify", { phone, purpose, code: CODE });
  clock.advanceMs(61_000);
  return res.json() as { accountExists: boolean; ticket?: string };
}

const form = { password: "parool123", fullName: "Nino Beridze", email: "nino@example.com" };

describe("sign-up, log-in and password reset against the emulators", () => {
  const phone = phoneAt(0);

  it("registers, logs in and reads the profile", async () => {
    const { ticket } = await ticketFor(phone, "signup");
    const key = randomUUID();
    const created = await post("/v1/auth/register", { ticket, ...form }, key);
    expect(created.statusCode).toBe(201);
    // A retry of the same request is answered the same way, without a second account.
    expect((await post("/v1/auth/register", { ticket, ...form }, key)).statusCode).toBe(201);
    // The ticket is single use.
    expect((await post("/v1/auth/register", { ticket, ...form })).statusCode).toBe(400);

    const token = await logIn(phone, form.password);
    const me = await app.inject({ url: "/v1/me", headers: { authorization: `Bearer ${token}` } });
    expect(me.json()).toEqual({ phone, fullName: form.fullName, email: form.email });
    expect((await app.inject({ url: "/v1/me" })).statusCode).toBe(401);
  });

  it("lets the student edit name and email, but nothing else", async () => {
    const authorization = `Bearer ${await logIn(phone, form.password)}`;
    const patch = (payload: object) =>
      app.inject({
        method: "PATCH",
        url: "/v1/me",
        payload,
        headers: { authorization, "idempotency-key": randomUUID() },
      });
    const res = await patch({ email: " New@Example.com ", phone: "+995500000001" });
    expect(res.json()).toEqual({ phone, fullName: form.fullName, email: "new@example.com" });
    expect((await patch({})).statusCode).toBe(400);
    await patch({ email: form.email });
  });

  it("tells the owner of a registered number to log in, without a ticket", async () => {
    expect(await ticketFor(phone, "signup")).toEqual({ accountExists: true });
  });

  it("resets the password: the old one stops working", async () => {
    const { ticket } = await ticketFor(phone, "reset");
    const res = await post("/v1/auth/password", { ticket, password: "uxaxali456" });
    expect(res.statusCode).toBe(200);
    expect(await logIn(phone, form.password)).toBeUndefined();
    expect(await logIn(phone, "uxaxali456")).toBeDefined();
  });

  it("gives no reset ticket for a number without an account", async () => {
    expect(await ticketFor(phoneAt(1), "reset")).toEqual({ accountExists: false });
  });

  it("replaces an account somebody created directly at the provider", async () => {
    const victim = phoneAt(2);
    const host = process.env["FIREBASE_AUTH_EMULATOR_HOST"];
    await fetch(`http://${host}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: loginEmailFor(victim), password: "squatter999" }),
    });
    const squatterToken = await logIn(victim, "squatter999");
    // Without a profile it is not an account.
    const orphan = await app.inject({
      url: "/v1/me",
      headers: { authorization: `Bearer ${squatterToken}` },
    });
    expect(orphan.statusCode).toBe(404);

    const { ticket } = await ticketFor(victim, "signup");
    expect((await post("/v1/auth/register", { ticket, ...form })).statusCode).toBe(201);
    expect(await logIn(victim, "squatter999")).toBeUndefined();
    const stale = await app.inject({
      url: "/v1/me",
      headers: { authorization: `Bearer ${squatterToken}` },
    });
    // Refused either way: the emulator rejects the deleted user's token (401), otherwise it finds no profile (404).
    expect([401, 404]).toContain(stale.statusCode);
  });

  it("locks a code after five wrong attempts, counting a retried request once", async () => {
    const number = phoneAt(3);
    await post("/v1/auth/codes", { phone: number, purpose: "signup" });
    const wrong = { phone: number, purpose: "signup", code: "000000" };
    const key = randomUUID();
    await post("/v1/auth/codes/verify", wrong, key);
    await post("/v1/auth/codes/verify", wrong, key);
    for (let i = 0; i < 4; i += 1) {
      const res = await post("/v1/auth/codes/verify", wrong);
      expect(res.json().errors).toEqual([{ path: "code", message: "incorrect" }]);
    }
    const locked = await post("/v1/auth/codes/verify", { ...wrong, code: CODE });
    expect(locked.json().errors).toEqual([{ path: "challenge", message: "locked" }]);
  });

  it("makes resending wait, caps codes per day and survives parallel requests", async () => {
    const number = phoneAt(4);
    const send = () => post("/v1/auth/codes", { phone: number, purpose: "signup" });
    const parallel = await Promise.all([send(), send(), send(), send()]);
    expect(parallel.filter((r) => r.statusCode === 202)).toHaveLength(1);
    for (let i = 0; i < 4; i += 1) {
      clock.advanceMs(60_000);
      expect((await send()).statusCode).toBe(202);
    }
    clock.advanceMs(60_000);
    expect((await send()).statusCode).toBe(429);
  });

  it("only one of two simultaneous registrations creates the account", async () => {
    const number = phoneAt(5);
    const { ticket } = await ticketFor(number, "signup");
    const both = await Promise.all(
      [1, 2].map(() => post("/v1/auth/register", { ticket, ...form })),
    );
    expect(both.filter((r) => r.statusCode === 201)).toHaveLength(1);
    // The account that was reported created is whole: its login has its profile.
    const token = await logIn(number, form.password);
    const me = await app.inject({ url: "/v1/me", headers: { authorization: `Bearer ${token}` } });
    expect(me.json()).toMatchObject({ phone: number });
  });

  it("never stores a ticket, and hands the same one out on a repeated verification", async () => {
    const number = phoneAt(6);
    await post("/v1/auth/codes", { phone: number, purpose: "signup" });
    const verify = { phone: number, purpose: "signup", code: CODE };
    const key = randomUUID();
    const first = (await post("/v1/auth/codes/verify", verify, key)).json() as { ticket: string };
    const second = (await post("/v1/auth/codes/verify", verify, key)).json() as { ticket: string };
    expect(second.ticket).toBe(first.ticket);
    const records = await getFirestore().collection("idempotency").get();
    expect(JSON.stringify(records.docs.map((d) => d.data()))).not.toContain(first.ticket);
  });

  it("frees a number that another account moved its login to", async () => {
    const attacker = phoneAt(6);
    const victim = phoneAt(7);
    clock.advanceMs(61_000);
    const { ticket: own } = await ticketFor(attacker, "signup");
    expect((await post("/v1/auth/register", { ticket: own, ...form })).statusCode).toBe(201);
    // The provider lets a signed-in user change their own login address.
    const host = process.env["FIREBASE_AUTH_EMULATOR_HOST"];
    const moved = await fetch(
      `http://${host}/identitytoolkit.googleapis.com/v1/accounts:update?key=fake`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          idToken: await logIn(attacker, form.password),
          email: loginEmailFor(victim),
        }),
      },
    );
    expect(moved.ok).toBe(true);

    const { ticket } = await ticketFor(victim, "signup");
    const registered = await post("/v1/auth/register", {
      ticket,
      ...form,
      password: "victim789pass",
    });
    expect(registered.statusCode).toBe(201);
    expect(await logIn(victim, "victim789pass")).toBeDefined();
    expect(await logIn(attacker, form.password)).toBeDefined();
  });

  it("refuses numbers it cannot text, and never logs or stores secrets", async () => {
    const res = await post("/v1/auth/codes", { phone: "+995500000000", purpose: "signup" });
    expect(res.statusCode).toBe(503);
    const everything = logs.join("");
    for (const secret of [CODE, form.password, form.email, phoneAt(0)]) {
      expect(everything).not.toContain(secret);
    }
    const jobs = await getFirestore().collection("jobs").get();
    const stored = JSON.stringify(jobs.docs.map((d) => d.data()));
    expect(stored).not.toContain(phoneAt(0).slice(1));
    expect(stored).not.toContain(CODE);
  });
});
