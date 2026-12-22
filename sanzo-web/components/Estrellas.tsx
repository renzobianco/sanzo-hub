export function Estrellas({ valor, tamano }: { valor: number; tamano: number }) {
  return (
    <span role="img" aria-label={`${String(valor).replace(".", ",")} de 5 estrellas`} className="flex gap-0.5 text-marron">
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} aria-hidden="true" className="relative" style={{ width: tamano, height: tamano }}>
          <Estrella tamano={tamano} className="absolute inset-0 opacity-25" />
          <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${Math.min(1, Math.max(0, valor - i)) * 100}%` }}>
            <Estrella tamano={tamano} className="max-w-none" />
          </span>
        </span>
      ))}
    </span>
  );
}

function Estrella({ tamano, className }: { tamano: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={tamano} height={tamano} fill="currentColor" className={className}>
      <path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" />
    </svg>
  );
}

/** "G" de Google con sus colores oficiales (logo de terceros: va tal cual). */
export function LogoGoogle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-label="Google" role="img">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
