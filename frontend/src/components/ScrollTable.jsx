import { useCallback, useEffect, useRef, useState } from "react";

// Horizontal scroller for wide tables: fades the right edge while more columns are hidden.
// Pair with the `sticky-first` class on the <table> to pin its first column.
export default function ScrollTable({ children, className = "" }) {
  const ref = useRef(null);
  const [more, setMore] = useState(false);

  const measure = useCallback(() => {
    const el = ref.current;
    if (el) setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  }, []);

  useEffect(() => {
    measure();
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);

  return (
    <div ref={ref} onScroll={measure} className={`scroll-table overflow-x-auto ${more ? "scroll-more" : ""} ${className}`}>
      {children}
    </div>
  );
}
