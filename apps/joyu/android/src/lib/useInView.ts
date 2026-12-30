import { useEffect, useRef, useState } from "react";

/** 元素快捲到畫面時變成 true。once：看過就一直是 true（延後載入用） */
export function useInView<T extends Element>(once: boolean) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    if (!ref.current || (once && inView)) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: "400px 0px" },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [once, once && inView]);
  return [ref, inView] as const;
}
