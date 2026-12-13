import { AppError } from "../../../shared/errors.ts";

/** `path` tells the client what to fix; it reacts to code + path, never to the message. */
export const rejected = (path: string, message: string): AppError =>
  new AppError("validation_failed", "Request validation failed", {
    fieldErrors: [{ path, message }],
  });
