import React from 'react';
import { motion } from 'framer-motion';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { cn } from '@/src/utils/cn';

interface AnimatedPageProps {
  children: React.ReactNode;
  className?: string;
}

export function AnimatedPage({ children, className }: AnimatedPageProps) {
  const reduced = useReducedMotion();

  if (reduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{
        duration: 0.24,
        ease: [0.16, 1, 0.3, 1],
      }}
      className={cn('w-full', className)}
    >
      {children}
    </motion.div>
  );
}
