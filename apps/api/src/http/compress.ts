import { promisify } from "node:util";
import { gzip } from "node:zlib";
import type { FastifyInstance } from "fastify";

const gzipAsync = promisify(gzip);

/** Smaller answers fit in about one network packet, so compressing them saves nothing. */
const COMPRESS_FROM_BYTES = 1024;

const acceptsGzip = (header: string | undefined): boolean =>
  (header ?? "").split(",").some((part) => {
    const [name, ...params] = part.split(";").map((piece) => piece.trim().toLowerCase());
    return name === "gzip" && !params.some((param) => /^q=0(\.0*)?$/.test(param));
  });

/** Gzips large answers for clients that ask for it, so a phone on mobile data downloads far less. */
export function registerCompression(app: FastifyInstance): void {
  app.addHook("onSend", async (req, reply, payload) => {
    // Every answer of this API is a serialised string; anything else is passed through.
    if (typeof payload !== "string" || Buffer.byteLength(payload) < COMPRESS_FROM_BYTES) {
      return payload;
    }
    const vary = reply.getHeader("vary");
    reply.header("vary", vary ? `${String(vary)}, Accept-Encoding` : "Accept-Encoding");
    if (!acceptsGzip(req.headers["accept-encoding"])) return payload;
    reply.header("content-encoding", "gzip");
    reply.removeHeader("content-length");
    return gzipAsync(payload);
  });
}
