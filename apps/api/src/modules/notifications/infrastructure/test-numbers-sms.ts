import type { SmsSender } from "../domain/ports.ts";

/** Until there is a provider: only listed test numbers are accepted, and nothing is sent (they use a fixed code). */
export class TestNumbersSmsSender implements SmsSender {
  constructor(private readonly phones: ReadonlySet<string>) {}

  canDeliver(phone: string): boolean {
    return this.phones.has(phone);
  }

  async send(): Promise<void> {}
}
