import type { CodePurpose } from "@drivenet/schemas";
import { api } from "@/services/api";
import { apiFailure } from "@/services/apiFailure";

const withKey = (key: string) => ({ header: { "Idempotency-Key": key } });

/** The four public auth calls. A failure is thrown for `useSubmit` to translate. */
export async function sendCode(phone: string, purpose: CodePurpose, key: string) {
  const { data, error, response } = await api.POST("/v1/auth/codes", {
    params: withKey(key),
    body: { phone, purpose },
  });
  if (!data) throw apiFailure(error, response.status);
  return data;
}

export async function verifyCode(phone: string, purpose: CodePurpose, code: string, key: string) {
  const { data, error, response } = await api.POST("/v1/auth/codes/verify", {
    params: withKey(key),
    body: { phone, purpose, code },
  });
  if (!data) throw apiFailure(error, response.status);
  return data;
}

export async function registerAccount(
  body: { ticket: string; password: string; fullName: string; email: string },
  key: string,
) {
  const { data, error, response } = await api.POST("/v1/auth/register", {
    params: withKey(key),
    body,
  });
  if (!data) throw apiFailure(error, response.status);
  return data;
}

export async function setNewPassword(ticket: string, password: string, key: string) {
  const { data, error, response } = await api.POST("/v1/auth/password", {
    params: withKey(key),
    body: { ticket, password },
  });
  if (!data) throw apiFailure(error, response.status);
  return data;
}
