import { gunzipSync } from "node:zlib";
import Fastify from "fastify";
import { describe, expect, it } from "vitest";
import { registerCompression } from "./compress.ts";

const large = { items: Array.from({ length: 200 }, (_, id) => ({ id, title: "Road signs" })) };

const build = () => {
  const app = Fastify();
  registerCompression(app);
  app.get("/large", async () => large);
  app.get("/small", async () => ({ ok: true }));
  return app;
};
const get = (url: string, acceptEncoding?: string) =>
  build().inject({
    url,
    headers: acceptEncoding ? { "accept-encoding": acceptEncoding } : {},
  });

describe("response compression", () => {
  it("gzips a large answer for a client that accepts it", async () => {
    const res = await get("/large", "gzip, deflate, br");
    expect(res.headers["content-encoding"]).toBe("gzip");
    expect(res.headers["vary"]).toContain("Accept-Encoding");
    expect(Number(res.headers["content-length"])).toBe(res.rawPayload.length);
    expect(res.rawPayload.length).toBeLessThan(JSON.stringify(large).length / 3);
    expect(JSON.parse(gunzipSync(res.rawPayload).toString())).toEqual(large);
  });

  it.each([undefined, "br", "gzip;q=0"])("sends it as it is for %s", async (accept) => {
    const res = await get("/large", accept);
    expect(res.headers["content-encoding"]).toBeUndefined();
    expect(res.json()).toEqual(large);
  });

  it("leaves a small answer alone", async () => {
    const res = await get("/small", "gzip");
    expect(res.headers["content-encoding"]).toBeUndefined();
    expect(res.json()).toEqual({ ok: true });
  });
});
