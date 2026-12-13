import { describe, expect, it } from "vitest";
import { unwrap } from "../../../shared/domain/result.ts";
import { checkCode, claim, isTicketOpen, nextSend, type CodeRules } from "./verification.ts";

const rules: CodeRules = {
  version: 1,
  codeTtlSeconds: 300,
  maxAttempts: 3,
  resendAfterSeconds: 60,
  sendsPerDay: 2,
  ticketTtlSeconds: 900,
  claimSeconds: 120,
  retentionHours: 48,
};
const phone = "+995555123456";
const at = (iso: string) => new Date(iso);
const t0 = at("2026-12-12T10:00:00Z");
const after = (seconds: number) => new Date(t0.getTime() + seconds * 1000);
const send = (...args: Parameters<typeof nextSend>) => unwrap(nextSend(...args));
const first = send(undefined, phone, "signup", t0, rules);

describe("sending a code", () => {
  it("makes the student wait before another one", () => {
    expect(() => send(first, phone, "signup", after(59), rules)).toThrow(/Wait/);
    expect(send(first, phone, "signup", after(60), rules).sentThatDay).toBe(2);
  });

  it("caps codes per Tbilisi day, which starts at 20:00 UTC", () => {
    const second = send(first, phone, "signup", after(60), rules);
    expect(() => send(second, phone, "reset", after(120), rules)).toThrow(/today/);
    expect(() => send(second, phone, "signup", at("2026-12-12T19:59:59Z"), rules)).toThrow(/today/);
    expect(send(second, phone, "signup", at("2026-12-12T20:00:00Z"), rules).sentThatDay).toBe(1);
  });
});

describe("checking a code", () => {
  it("accepts the right code until it expires", () => {
    expect(checkCode(first, "signup", true, after(299), rules).outcome).toBe("ok");
    expect(checkCode(first, "signup", true, after(300), rules).outcome).toBe("expired");
  });

  it("locks after the allowed wrong attempts, even for the right code", () => {
    let current = first;
    for (let i = 0; i < rules.maxAttempts; i += 1) {
      const result = checkCode(current, "signup", false, after(1), rules);
      expect(result.outcome).toBe("incorrect");
      if (result.outcome === "incorrect") current = result.next;
    }
    expect(checkCode(current, "signup", true, after(2), rules).outcome).toBe("locked");
  });

  it("does not let a sign-up code reset a password", () => {
    expect(checkCode(first, "reset", true, after(1), rules).outcome).toBe("expired");
  });
});

describe("ticket", () => {
  const verified = { ...first, verifiedAt: after(10) };
  it("is open once verified, for its purpose, until it is used or too old", () => {
    expect(isTicketOpen(first, "signup", after(11), rules)).toBe(false);
    expect(isTicketOpen(verified, "signup", after(11), rules)).toBe(true);
    expect(isTicketOpen(verified, "reset", after(11), rules)).toBe(false);
    expect(isTicketOpen(verified, "signup", after(910), rules)).toBe(false);
    expect(isTicketOpen({ ...verified, consumedAt: after(12) }, "signup", after(13), rules)).toBe(
      false,
    );
  });
});

describe("claiming a ticket", () => {
  it("lets one request hold it, until it gives it back or the claim lapses", () => {
    const held = unwrap(claim(first, t0, rules));
    expect(claim(held, after(119), rules).ok).toBe(false);
    expect(claim(held, after(120), rules).ok).toBe(true);
    expect(claim({ ...held, claimedAt: null }, after(1), rules).ok).toBe(true);
  });
});
