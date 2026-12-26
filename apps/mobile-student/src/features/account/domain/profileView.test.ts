import { describe, expect, it } from "vitest";
import { displayPhone, initials } from "./profileView";

describe("profile view", () => {
  it("groups a Georgian number the way people read it", () => {
    expect(displayPhone("+995555123456")).toBe("+995 555 12 34 56");
    expect(displayPhone("+44123")).toBe("+44123");
  });

  it("takes the first letters of the first two names", () => {
    expect(initials("nino  beridze")).toBe("NB");
    expect(initials("Nino Maria Beridze")).toBe("NM");
    expect(initials("Nino")).toBe("N");
    expect(initials("  ")).toBe("");
  });
});
