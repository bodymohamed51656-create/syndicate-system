import { useEffect, useRef, useState } from "react";

export default function CountUpNumber({
  value = 0,
  duration = 680,
  formatter = (n) => Math.round(n).toLocaleString("en-US"),
  prefix = "",
  suffix = "",
  className = "",
}) {
  const numericTarget = Number.isFinite(Number(value)) ? Number(value) : 0;
  const prefersReduced =
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);

  const [displayValue, setDisplayValue] = useState(prefersReduced ? numericTarget : 0);
  const currentRef = useRef(prefersReduced ? numericTarget : 0);

  useEffect(() => {
    if (prefersReduced) {
      currentRef.current = numericTarget;
      return undefined;
    }

    const startVal = currentRef.current;
    const diff = numericTarget - startVal;
    if (diff === 0) return undefined;

    let frameId = 0;
    let startTime = null;

    const tick = (timestamp) => {
      if (startTime === null) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextVal = startVal + diff * eased;

      currentRef.current = nextVal;
      setDisplayValue(nextVal);

      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick);
      } else {
        currentRef.current = numericTarget;
        setDisplayValue(numericTarget);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => {
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, [numericTarget, duration, prefersReduced]);

  const rendered = prefersReduced ? numericTarget : displayValue;

  return (
    <span className={`tabular-nums ${className}`.trim()}>
      {prefix}
      {formatter(rendered)}
      {suffix}
    </span>
  );
}
