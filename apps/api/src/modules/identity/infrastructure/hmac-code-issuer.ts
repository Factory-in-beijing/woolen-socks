import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { CODE_LENGTH } from "@drivenet/schemas";
import type { CodeIssuer } from "../domain/ports.ts";
import type { Purpose } from "../domain/verification.ts";

export interface TestNumbers {
  readonly phones: ReadonlySet<string>;
  readonly code: string;
}

const same = (a: string, b: string): boolean => {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};

/** Codes and tickets are HMACs of a server secret: unguessable without it, and nothing secret is written to the database. */
export class HmacCodeIssuer implements CodeIssuer {
  constructor(
    private readonly secret: string,
    private readonly test?: TestNumbers,
  ) {}

  private mac(...parts: string[]): Buffer {
    return createHmac("sha256", this.secret).update(parts.join("\n")).digest();
  }

  keyFor(phone: string): string {
    return createHash("sha256").update(phone).digest("hex");
  }

  code(phone: string, sentAt: Date): string {
    if (this.test?.phones.has(phone)) return this.test.code;
    // 48 random bits reduced to six digits: the bias is negligible.
    const number = this.mac("code", phone, sentAt.toISOString()).readUIntBE(0, 6);
    return String(number % 10 ** CODE_LENGTH).padStart(CODE_LENGTH, "0");
  }

  codeMatches(phone: string, sentAt: Date, given: string): boolean {
    return same(this.code(phone, sentAt), given);
  }

  ticket(key: string, sentAt: Date, purpose: Purpose): string {
    return this.mac("ticket", key, sentAt.toISOString(), purpose).toString("base64url");
  }

  ticketMatches(key: string, sentAt: Date, purpose: Purpose, given: string): boolean {
    return same(this.ticket(key, sentAt, purpose), given);
  }
}
