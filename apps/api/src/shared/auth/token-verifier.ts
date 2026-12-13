/** Port (principles 3, 11): the identity provider is behind an interface; Firebase is just the adapter. */
/** Custom claim set by the server on accounts whose phone number was proved by SMS. */
export const PHONE_VERIFIED_CLAIM = "phoneVerified";

export interface VerifiedToken {
  readonly uid: string;
  /** False for a login somebody created directly at the identity provider. */
  readonly phoneVerified: boolean;
}

export interface TokenVerifier {
  /** Throws AppError("unauthenticated") for every kind of failure — the reason is never revealed to the client. */
  verify(idToken: string): Promise<VerifiedToken>;
}
