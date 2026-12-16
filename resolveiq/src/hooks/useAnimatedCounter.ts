import { useEffect, useState } from 'react';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';

export function useAnimatedCounter(target: number, durationMs = 520): number {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState<number>(target);

  useEffect(() => {
    if (reduced) {
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const startValue = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / durationMs, 1);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startValue + (target - startValue) * eased);
      setDisplay(current);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs, reduced]);

  return display;
}
