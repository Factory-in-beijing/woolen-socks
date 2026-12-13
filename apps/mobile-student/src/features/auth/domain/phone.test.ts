import { describe, expect, it } from "vitest";
import { formatE164, formatLocal, isCompletePhone, localDigits, toE164 } from "./phone";

describe("phone number field", () => {
  it("accepts typing with spaces and a pasted international number", () => {
    expect(localDigits("555 12 34 56")).toBe("555123456");
    expect(localDigits("+995 555 12 34 56")).toBe("555123456");
    expect(localDigits("5551234567890")).toBe("555123456");
  });

  it("formats and completes", () => {
    expect(formatLocal("55512")).toBe("555 12");
    expect(isCompletePhone("55512345")).toBe(false);
    expect(formatE164(toE164("555123456"))).toBe("+995 555 12 34 56");
  });
});
