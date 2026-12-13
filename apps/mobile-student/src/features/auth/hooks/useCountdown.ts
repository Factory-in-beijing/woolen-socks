import { useEffect, useState } from "react";

const TICK_MS = 1000;

/** Whole seconds left until `until` (device time). */
export function useCountdown(until: number): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, []);
  return Math.max(0, Math.ceil((until - now) / TICK_MS));
}
