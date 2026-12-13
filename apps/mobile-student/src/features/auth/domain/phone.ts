/** Georgian mobile numbers: the field holds the nine digits after +995. */
const LOCAL_DIGITS = 9;
const GROUPS = [3, 2, 2, 2];

/** Keeps digits only; a pasted "+995 …" loses its country code. */
export function localDigits(input: string): string {
  const digits = input.replace(/\D/g, "");
  const local = digits.length > LOCAL_DIGITS ? digits.replace(/^995/, "") : digits;
  return local.slice(0, LOCAL_DIGITS);
}

/** "555123456" → "555 12 34 56" */
export function formatLocal(digits: string): string {
  let start = 0;
  return GROUPS.map((size) => digits.slice(start, (start += size)))
    .filter(Boolean)
    .join(" ");
}

export const isCompletePhone = (digits: string): boolean => digits.length === LOCAL_DIGITS;
export const toE164 = (digits: string): string => `+995${digits}`;
export const formatE164 = (phone: string): string => `+995 ${formatLocal(phone.slice(4))}`;
