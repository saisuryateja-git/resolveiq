import { motion } from 'framer-motion';
import {
  Building2,
  Check,
  Clock,
  Cpu,
  FileCheck2,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { IncidentStatus, StatusHistory } from '@/src/types';
import { formatDateTime } from '@/src/utils/formatters';

interface ComplaintTimelineProps {
  currentStatus: IncidentStatus;
  history: StatusHistory[];
}

interface StageDefinition {
  key: IncidentStatus;
  title: string;
  icon: typeof Clock;
}

const LIFECYCLE_STAGES: StageDefinition[] = [
  { key: 'submitted', title: 'Submitted', icon: FileCheck2 },
  { key: 'ai_analysed', title: 'AI Analysed', icon: Cpu },
  { key: 'assigned', title: 'Department Assigned', icon: Building2 },
  { key: 'in_progress', title: 'In Progress', icon: Wrench },
  { key: 'resolved', title: 'Resolved', icon: Check },
];

const STATUS_ORDER: Record<IncidentStatus, number> = {
  submitted: 0,
  ai_analysed: 1,
  assigned: 2,
  in_progress: 3,
  resolved: 4,
  rejected: 1,
};

export function ComplaintTimeline({
  currentStatus,
  history,
}: ComplaintTimelineProps) {
  const reduced = useReducedMotion();
  const currentRank = STATUS_ORDER[currentStatus] ?? 0;

  if (currentStatus === 'rejected') {
    const rejectedEntry = history.find((h) => h.status === 'rejected');
    return (
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50/70 p-4">
          <XCircle className="mt-0.5 h-5 w-5 text-red-600 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-red-900">
              Incident Closed / Rejected
            </p>
            {rejectedEntry?.note && (
              <p className="mt-1 text-sm text-red-800">{rejectedEntry.note}</p>
            )}
            {rejectedEntry?.timestamp && (
              <p className="mt-1.5 font-mono text-xs tabular-nums text-red-700">
                {formatDateTime(rejectedEntry.timestamp)}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Horizontal Stage Stepper on md+ */}
      <div className="hidden md:grid md:grid-cols-5 md:gap-3 mb-7">
        {LIFECYCLE_STAGES.map((stage, idx) => {
          const entry = [...history]
            .reverse()
            .find((h) => h.status === stage.key);
          const isCompleted = idx < currentRank || currentStatus === 'resolved';
          const isCurrent = idx === currentRank && currentStatus !== 'resolved';
          const Icon = stage.icon;

          return (
            <div key={stage.key} className="relative flex flex-col">
              {/* Connector bar */}
              {idx < LIFECYCLE_STAGES.length - 1 && (
                <div
                  aria-hidden="true"
                  className="absolute left-5 right-0 top-4 h-[2px] bg-slate-200"
                >
                  <motion.div
                    initial={reduced ? false : { scaleX: 0 }}
                    animate={{ scaleX: idx < currentRank ? 1 : 0 }}
                    transition={{ duration: 0.4, delay: idx * 0.08 }}
                    style={{ transformOrigin: 'left' }}
                    className="h-full w-full bg-[#3B82F6]"
                  />
                </div>
              )}

              <div className="relative z-10 flex items-center gap-2">
                <motion.div
                  initial={reduced ? false : { scale: 0.9 }}
                  animate={{ scale: 1 }}
                  className={`flex h-8 w-8 items-center justify-center rounded-full border text-xs font-medium transition-colors ${
                    isCompleted
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : isCurrent
                        ? 'border-[#3B82F6] bg-blue-50 text-[#3B82F6] ring-4 ring-blue-100'
                        : 'border-slate-200 bg-white text-slate-400'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </motion.div>
              </div>

              <div className="mt-2.5 pr-2">
                <p
                  className={`text-xs font-semibold ${
                    isCompleted || isCurrent ? 'text-[#101828]' : 'text-slate-400'
                  }`}
                >
                  {stage.title}
                </p>
                <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                  {entry ? formatDateTime(entry.timestamp) : isCurrent ? 'Active stage' : 'Pending'}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Detailed Chronological Audit Log (Visible across all viewports) */}
      <div className="border-t border-slate-200/80 pt-5">
        <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase mb-4">
          Verified Activity Log
        </h4>
        <ol className="space-y-4">
          {history.map((item, idx) => (
            <motion.li
              key={item.id}
              initial={reduced ? false : { opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2, delay: idx * 0.04 }}
              className="relative flex gap-3.5 pl-1"
            >
              <div className="flex flex-col items-center">
                <span
                  className={`mt-1.5 h-2.5 w-2.5 rounded-full shrink-0 ${
                    item.status === 'resolved'
                      ? 'bg-emerald-600'
                      : 'bg-[#3B82F6]'
                  }`}
                />
                {idx < history.length - 1 && (
                  <span className="mt-1 w-px flex-1 bg-slate-200" aria-hidden="true" />
                )}
              </div>
              <div className="pb-2 min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className="text-sm font-medium text-[#101828]">
                    {item.label}
                  </p>
                  <time className="font-mono text-xs tabular-nums text-slate-500 shrink-0">
                    {formatDateTime(item.timestamp)}
                  </time>
                </div>
                {item.note && (
                  <p className="mt-1 text-sm text-slate-600">{item.note}</p>
                )}
                <p className="mt-1 text-xs text-slate-400">
                  Recorded by {item.actorName}
                </p>
              </div>
            </motion.li>
          ))}
        </ol>
      </div>
    </div>
  );
}
