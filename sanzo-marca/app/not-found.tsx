import Link from "next/link";

export default function NoEncontrada() {
  return (
    <section className="flex min-h-[70svh] flex-col items-center justify-center px-6 pt-14 text-center">
      <p className="text-[11px] uppercase tracking-amplio text-topo">Esta página no existe</p>
      <h1 className="mt-4 text-[2rem] font-light leading-tight">Por acá no era.</h1>
      <p className="mt-3 max-w-xs text-[15px] text-tinta/70">Volvé al inicio y elegí tu sanzo.</p>
      <Link
        href="/"
        className="mt-8 inline-flex items-center gap-3 rounded-full bg-tinta px-6 py-4 text-[11px] uppercase tracking-marca text-crema"
      >
        Ir al inicio <span aria-hidden>→</span>
      </Link>
    </section>
  );
}
