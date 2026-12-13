import { useEffect, useState } from "react";

const CLOCK_TICK_MS = 30_000;

/**
 * Keeps condition freshness labels and open/closed schedule status updated every 30s.
 */
export function useCampusClock(): number {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, CLOCK_TICK_MS);

    return () => clearInterval(timer);
  }, []);

  return nowMs;
}
