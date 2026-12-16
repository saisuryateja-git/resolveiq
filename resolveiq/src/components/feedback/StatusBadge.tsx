import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Cpu,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { IncidentStatus } from '@/src/types';
import { getStatusLabel } from '@/src/utils/formatters';
import { cn } from '@/src/utils/cn';

interface StatusBadgeProps {
  status: IncidentStatus;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config: Record<
    IncidentStatus,
    { icon: typeof Clock; colorClass: string }
  > = {
    submitted: {
      icon: Clock,
      colorClass: 'text-slate-700 bg-slate-100',
    },
    ai_analysed: {
      icon: Cpu,
      colorClass: 'text-amber-700 bg-amber-50',
    },
    assigned: {
      icon: UserCheck,
      colorClass: 'text-blue-700 bg-blue-50',
    },
    in_progress: {
      icon: AlertCircle,
      colorClass: 'text-blue-700 bg-blue-50',
    },
    resolved: {
      icon: CheckCircle2,
      colorClass: 'text-emerald-700 bg-emerald-50',
    },
    rejected: {
      icon: XCircle,
      colorClass: 'text-red-700 bg-red-50',
    },
  };

  const { icon: Icon, colorClass } = config[status] || config.submitted;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0',
        colorClass,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{getStatusLabel(status)}</span>
    </span>
  );
}
