/** How the signed-in student's own details are shown. Pure, so the rules are tested without a screen. */

/** "+995555123456" → "+995 555 12 34 56". Anything else is shown as it came. */
export function displayPhone(phone: string): string {
  const match = /^\+995(\d{3})(\d{2})(\d{2})(\d{2})$/.exec(phone);
  return match ? `+995 ${match.slice(1).join(" ")}` : phone;
}

/** "Nino Beridze" → "NB"; one name gives one letter. */
export function initials(fullName: string): string {
  return fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}
