import { describe, expect, it } from "vitest";
import { withTimeout } from "./fetchWithTimeout";

describe("request timeout", () => {
  const request = new Request("http://localhost/x");

  it("turns a hung request into a network error", async () => {
    const hangs = (_: Request, init: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    await expect(withTimeout(hangs, 5)(request)).rejects.toBeInstanceOf(TypeError);
  });

  it("passes an answer through", async () => {
    const answers = async () => new Response("ok");
    expect(await (await withTimeout(answers, 1000)(request)).text()).toBe("ok");
  });
});
