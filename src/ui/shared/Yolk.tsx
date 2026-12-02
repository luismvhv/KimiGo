/** Progreso como una yema que toma forma: anillo de tinta que se llena de ámbar. */
export function Yolk({ value, size = 56, label }: { value: number; size?: number; label?: string }) {
  const v = Math.max(0, Math.min(1, value));
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <svg
      class="yolk-ring"
      viewBox="0 0 56 56"
      width={size}
      height={size}
      role="img"
      aria-label={label ?? `${Math.round(v * 100)} %`}
    >
      <circle cx="28" cy="28" r={r} fill="none" stroke="var(--line)" stroke-width="4" />
      <circle cx="28" cy="28" r={r * v * 0.8} fill="var(--yolk)" opacity={0.35 + 0.65 * v} />
      <circle
        cx="28"
        cy="28"
        r={r}
        fill="none"
        stroke="var(--yolk)"
        stroke-width="4"
        stroke-linecap="round"
        stroke-dasharray={`${c * v} ${c}`}
        transform="rotate(-90 28 28)"
      />
    </svg>
  );
}
