import { motion } from 'framer-motion';
import { LucideIcon } from 'lucide-react';
import { useAnimatedCounter } from '@/src/hooks/useAnimatedCounter';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { cn } from '@/src/utils/cn';

interface StatCardProps {
  label: string;
  value: number;
  suffix?: string;
  helperText?: string;
  icon: LucideIcon;
  tone?: 'neutral' | 'blue' | 'amber' | 'red' | 'green';
  onClick?: () => void;
}

export function StatCard({
  label,
  value,
  suffix = '',
  helperText,
  icon: Icon,
  tone = 'neutral',
  onClick,
}: StatCardProps) {
  const animated = useAnimatedCounter(value);
  const reduced = useReducedMotion();

  const iconTone: Record<NonNullable<StatCardProps['tone']>, string> = {
    neutral: 'bg-slate-100 text-slate-700',
    blue: 'bg-blue-50 text-blue-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-600',
    green: 'bg-emerald-50 text-emerald-600',
  };

  const Component = onClick ? motion.button : motion.div;

  return (
    <Component
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      whileHover={reduced ? undefined : { y: -2 }}
      whileTap={onClick && !reduced ? { scale: 0.985 } : undefined}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        'w-full rounded-xl border border-slate-200/90 bg-white p-5 text-left transition-colors',
        onClick && 'cursor-pointer hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500'
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        <span
          className={cn(
            'flex h-8 w-8 items-center justify-center rounded-lg shrink-0',
            iconTone[tone]
          )}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <div className="mt-3 font-display text-3xl font-semibold tracking-tight tabular-nums text-[#101828]">
        {animated}
        {suffix}
      </div>
      {helperText && (
        <p className="mt-1.5 text-xs text-slate-500 truncate">{helperText}</p>
      )}
    </Component>
  );
}
