import { useEffect, useState, type RefObject } from "react";

export function useCerca(ref: RefObject<HTMLElement | null>) {
  const [cerca, setCerca] = useState(false);
  useEffect(() => {
    if (!ref.current || cerca) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setCerca(true), { rootMargin: "500px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [ref, cerca]);
  return cerca;
}
