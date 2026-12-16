import { AlertTriangle, Flame, Info, Minus } from 'lucide-react';
import { PriorityLevel } from '@/src/types';
import { getPriorityLabel } from '@/src/utils/formatters';
import { cn } from '@/src/utils/cn';

interface PriorityBadgeProps {
  priority?: PriorityLevel;
  className?: string;
}

export function PriorityBadge({ priority, className }: PriorityBadgeProps) {
  if (!priority) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 whitespace-nowrap shrink-0',
          className
        )}
      >
        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Pending triage</span>
      </span>
    );
  }

  const config: Record<
    PriorityLevel,
    { icon: typeof Flame; colorClass: string }
  > = {
    critical: {
      icon: Flame,
      colorClass: 'text-red-700 bg-red-50',
    },
    high: {
      icon: AlertTriangle,
      colorClass: 'text-amber-700 bg-amber-50',
    },
    medium: {
      icon: Info,
      colorClass: 'text-blue-700 bg-blue-50',
    },
    low: {
      icon: Minus,
      colorClass: 'text-slate-600 bg-slate-100',
    },
  };

  const { icon: Icon, colorClass } = config[priority];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0',
        colorClass,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{getPriorityLabel(priority)}</span>
    </span>
  );
}
