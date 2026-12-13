import { describe, expect, it } from "vitest";
import { RegistrationProfileSchema } from "./registration.ts";

const valid = { fullName: "Nino Beridze", email: "nino@example.com" };

describe("registration profile", () => {
  it("accepts a name and an email, trimming spaces and lower-casing the email", () => {
    expect(
      RegistrationProfileSchema.parse({
        fullName: "  Nino Beridze ",
        email: " Nino@Example.com ",
      }),
    ).toEqual(valid);
  });

  it.each(["", "   "])("requires a name (%j)", (fullName) => {
    expect(RegistrationProfileSchema.safeParse({ ...valid, fullName }).success).toBe(false);
  });

  it.each(["", "nino", "nino@", "@example.com", "nino@example", "ni no@example.com"])(
    "requires a well-formed email (%j)",
    (email) => {
      expect(RegistrationProfileSchema.safeParse({ ...valid, email }).success).toBe(false);
    },
  );
});
