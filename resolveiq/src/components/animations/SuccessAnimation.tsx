import { useEffect } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';

const CELEBRATED_STORAGE_KEY = 'resolveiq_celebrated_resolutions';

export function hasCelebratedResolution(complaintId: string): boolean {
  try {
    const raw = localStorage.getItem(CELEBRATED_STORAGE_KEY);
    if (!raw) return false;
    const list = JSON.parse(raw) as string[];
    return list.includes(complaintId);
  } catch {
    return false;
  }
}

export function markResolutionCelebrated(complaintId: string): void {
  try {
    const raw = localStorage.getItem(CELEBRATED_STORAGE_KEY);
    const list = raw ? (JSON.parse(raw) as string[]) : [];
    if (!list.includes(complaintId)) {
      list.push(complaintId);
      localStorage.setItem(CELEBRATED_STORAGE_KEY, JSON.stringify(list));
    }
  } catch {
    // Ignore storage errors
  }
}

export function triggerResolutionConfetti(reducedMotion: boolean): void {
  if (reducedMotion) return;
  try {
    confetti({
      particleCount: 54,
      spread: 62,
      origin: { y: 0.65 },
      colors: ['#16A34A', '#3B82F6', '#101828', '#60A5FA', '#4ADE80'],
      disableForReducedMotion: true,
    });
  } catch {
    // Ignore canvas errors in headless tests
  }
}

interface SuccessAnimationProps {
  size?: number;
  withConfetti?: boolean;
  className?: string;
}

export function SuccessAnimation({
  size = 56,
  withConfetti = false,
  className = '',
}: SuccessAnimationProps) {
  const reduced = useReducedMotion();

  useEffect(() => {
    if (withConfetti) {
      triggerResolutionConfetti(reduced);
    }
  }, [withConfetti, reduced]);

  return (
    <motion.div
      initial={reduced ? false : { scale: 0.72, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 360, damping: 22 }}
      style={{ width: size, height: size }}
      className={`relative inline-flex items-center justify-center rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 ${className}`}
    >
      {!reduced && (
        <motion.span
          aria-hidden="true"
          initial={{ scale: 0.85, opacity: 0.55 }}
          animate={{ scale: 1.45, opacity: 0 }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-0 rounded-full border-2 border-emerald-400"
        />
      )}
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-1/2 h-1/2"
        aria-hidden="true"
      >
        <motion.path
          d="M5 13l4 4L19 7"
          initial={reduced ? { pathLength: 1 } : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.42, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
    </motion.div>
  );
}
