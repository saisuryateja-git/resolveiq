import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  FolderKanban,
  Lock,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { AssignmentStatus, ComplaintStatus, IncidentStatus } from '@/src/types';
import { getStatusLabel } from '@/src/utils/formatters';
import { cn } from '@/src/utils/cn';

type AnyWorkflowStatus = ComplaintStatus | IncidentStatus | AssignmentStatus;

interface StatusBadgeProps {
  status: AnyWorkflowStatus;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config: Record<
    AnyWorkflowStatus,
    { icon: typeof Clock; colorClass: string }
  > = {
    submitted: {
      icon: Clock,
      colorClass: 'text-slate-700 bg-slate-100',
    },
    under_review: {
      icon: Eye,
      colorClass: 'text-amber-700 bg-amber-50',
    },
    in_incident: {
      icon: FolderKanban,
      colorClass: 'text-blue-700 bg-blue-50',
    },
    open: {
      icon: AlertCircle,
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
    completed: {
      icon: CheckCircle2,
      colorClass: 'text-emerald-700 bg-emerald-50',
    },
    rejected: {
      icon: XCircle,
      colorClass: 'text-red-700 bg-red-50',
    },
    cancelled: {
      icon: XCircle,
      colorClass: 'text-red-700 bg-red-50',
    },
    closed: {
      icon: Lock,
      colorClass: 'text-slate-700 bg-slate-200/80',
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
