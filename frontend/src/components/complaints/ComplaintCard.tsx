import { motion } from 'framer-motion';
import { ArrowUpRight, AlertTriangle, Clock } from 'lucide-react';
import { PriorityBadge } from '@/src/components/feedback/PriorityBadge';
import { StatusBadge } from '@/src/components/feedback/StatusBadge';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { Complaint } from '@/src/types';
import {
  formatRelativeTime,
  getCategoryLabel,
  getDepartmentLabel,
} from '@/src/utils/formatters';

interface ComplaintCardProps {
  complaint: Complaint;
  onSelect: (id: string) => void;
  index?: number;
}

export function ComplaintCard({
  complaint,
  onSelect,
  index = 0,
}: ComplaintCardProps) {
  const reduced = useReducedMotion();

  return (
    <motion.article
      layout={!reduced}
      initial={reduced ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduced ? undefined : { opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.2, delay: Math.min(index * 0.03, 0.2) }}
      whileHover={reduced ? undefined : { y: -2 }}
      className="group rounded-xl border border-slate-200/90 bg-white p-5 transition-colors hover:border-slate-300"
    >
      <button
        type="button"
        onClick={() => onSelect(complaint.id)}
        className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg cursor-pointer"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span className="font-mono font-medium tabular-nums text-slate-700">
                {complaint.referenceCode}
              </span>
              <span aria-hidden="true">·</span>
              <span>{complaint.location}</span>
              {complaint.category && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{getCategoryLabel(complaint.category)}</span>
                </>
              )}
            </div>

            <h3 className="mt-1.5 font-display text-base font-semibold text-[#101828] group-hover:text-blue-600 transition-colors line-clamp-1">
              {complaint.title}
            </h3>

            <p className="mt-1 text-sm text-slate-600 line-clamp-2">
              {complaint.description}
            </p>
          </div>

          <ArrowUpRight
            className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-blue-600 shrink-0"
            aria-hidden="true"
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={complaint.status} />
            <PriorityBadge priority={complaint.priority} />
            {complaint.aiStatus === 'failed' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                AI Failed
              </span>
            )}
            {complaint.aiStatus === 'pending' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                <Clock className="h-3 w-3" aria-hidden="true" />
                AI Pending
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500">
            {complaint.assignedDepartment && (
              <span className="truncate max-w-[180px] text-slate-600">
                {getDepartmentLabel(complaint.assignedDepartment)}
              </span>
            )}
            <span className="font-mono tabular-nums">
              {formatRelativeTime(complaint.createdAt)}
            </span>
          </div>
        </div>
      </button>
    </motion.article>
  );
}
