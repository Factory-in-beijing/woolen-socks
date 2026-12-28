/** Decorative side view of a car for the coming-soon page; colours come from the design tokens. */
export function CarIllustration() {
  return (
    <svg className="coming-soon__car" viewBox="0 0 320 140" aria-hidden="true" focusable="false">
      <ellipse cx="160" cy="126" rx="140" ry="8" fill="var(--color-border)" />
      <path
        d="M24 98 C24 82 34 74 52 72 L92 68 L128 38 C134 33 140 30 150 30 L212 30 C224 30 232 34 240 42 L268 70 L286 74 C298 77 304 86 304 98 L304 106 L24 106 Z"
        fill="var(--color-primary)"
      />
      <path
        d="M136 44 C140 40 144 38 152 38 L178 38 L178 68 L106 68 Z"
        fill="var(--color-surface)"
      />
      <path
        d="M188 38 L210 38 C218 38 223 40 228 45 L252 68 L188 68 Z"
        fill="var(--color-surface)"
      />
      <rect x="276" y="80" width="18" height="7" rx="3.5" fill="#ffd34d" />
      <rect x="28" y="82" width="12" height="7" rx="3.5" fill="var(--color-danger)" />
      <g fill="var(--color-text)">
        <circle cx="86" cy="106" r="20" />
        <circle cx="246" cy="106" r="20" />
      </g>
      <g fill="var(--color-surface-muted)">
        <circle cx="86" cy="106" r="9" />
        <circle cx="246" cy="106" r="9" />
      </g>
    </svg>
  );
}
