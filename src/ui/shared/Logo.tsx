/** Logotipo: círculo ámbar (yema / sol / hanko) con 君 en tinta sumi. */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="#E8A838" />
      <text
        x="32"
        y="44"
        text-anchor="middle"
        font-size="34"
        fill="#1E1E1E"
        style={{ fontFamily: 'var(--font-brush)' }}
      >
        君
      </text>
    </svg>
  );
}

/** Wordmark: la «o» final de KimiGo es la yema. */
export function Wordmark() {
  return (
    <span aria-label="KimiGo">
      KimiG
      <svg viewBox="0 0 20 20" width="0.62em" height="0.62em" style={{ verticalAlign: '0' }} aria-hidden="true">
        <circle cx="10" cy="10" r="10" fill="#E8A838" />
      </svg>
    </span>
  );
}
