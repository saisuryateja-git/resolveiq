import { motion } from 'framer-motion';
import {
  Check,
  Clock,
  Cpu,
  Eye,
  FileCheck2,
  FolderKanban,
  Lock,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { AIAnalysisStatus, ComplaintStatus, IncidentStatus } from '@/src/types';
import { formatDateTime } from '@/src/utils/formatters';

interface ComplaintTimelineProps {
  currentStatus: ComplaintStatus | IncidentStatus;
  aiStatus?: AIAnalysisStatus;
  createdAt?: string;
  updatedAt?: string;
  resolvedAt?: string | null;
}

interface StageDefinition {
  key: string;
  title: string;
  icon: typeof Clock;
}

const COMPLAINT_STAGES: StageDefinition[] = [
  { key: 'submitted', title: 'Submitted', icon: FileCheck2 },
  { key: 'under_review', title: 'Under Review', icon: Eye },
  { key: 'in_incident', title: 'In Incident', icon: FolderKanban },
  { key: 'resolved', title: 'Resolved', icon: Check },
];

const INCIDENT_STAGES: StageDefinition[] = [
  { key: 'open', title: 'Open', icon: Cpu },
  { key: 'in_progress', title: 'In Progress', icon: Wrench },
  { key: 'resolved', title: 'Resolved', icon: Check },
  { key: 'closed', title: 'Closed', icon: Lock },
];

const STATUS_RANK: Record<string, number> = {
  submitted: 0,
  under_review: 1,
  in_incident: 2,
  resolved: 3,
  closed: 3,
  open: 0,
  in_progress: 1,
};

export function ComplaintTimeline({
  currentStatus,
  aiStatus,
  createdAt,
  updatedAt,
  resolvedAt,
}: ComplaintTimelineProps) {
  const reduced = useReducedMotion();

  if (currentStatus === 'rejected') {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50/70 p-4">
        <XCircle className="mt-0.5 h-5 w-5 text-red-600 shrink-0" />
        <div>
          <p className="text-sm font-semibold text-red-900">
            Complaint Rejected
          </p>
          {updatedAt && (
            <p className="mt-1.5 font-mono text-xs tabular-nums text-red-700">
              Updated {formatDateTime(updatedAt)}
            </p>
          )}
        </div>
      </div>
    );
  }

  const isIncident =
    currentStatus === 'open' ||
    currentStatus === 'in_progress' ||
    (currentStatus === 'closed' && resolvedAt !== undefined);
  const stages = isIncident ? INCIDENT_STAGES : COMPLAINT_STAGES;
  const currentRank = STATUS_RANK[currentStatus] ?? 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stages.map((stage, idx) => {
          const isCompleted =
            idx < currentRank ||
            currentStatus === 'resolved' ||
            currentStatus === 'closed';
          const isCurrent =
            idx === currentRank &&
            currentStatus !== 'resolved' &&
            currentStatus !== 'closed';
          const Icon = stage.icon;

          return (
            <div key={stage.key} className="relative flex flex-col">
              {idx < stages.length - 1 && (
                <div
                  aria-hidden="true"
                  className="hidden sm:block absolute left-5 right-0 top-4 h-[2px] bg-slate-200"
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
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full border text-xs font-medium transition-colors ${
                    isCompleted
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : isCurrent
                        ? 'border-[#3B82F6] bg-blue-50 text-[#3B82F6] ring-4 ring-blue-100'
                        : 'border-slate-200 bg-white text-slate-400'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
              </div>

              <div className="mt-2">
                <p
                  className={`text-xs font-semibold ${
                    isCompleted || isCurrent ? 'text-[#101828]' : 'text-slate-400'
                  }`}
                >
                  {stage.title}
                </p>
                <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                  {isCompleted ? 'Complete' : isCurrent ? 'Active' : 'Pending'}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-t border-slate-200/80 pt-4 space-y-2 text-xs text-slate-600">
        {createdAt && (
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Created</span>
            <span className="font-mono tabular-nums text-[#101828]">
              {formatDateTime(createdAt)}
            </span>
          </div>
        )}
        {aiStatus && (
          <div className="flex items-center justify-between">
            <span className="text-slate-500">AI Triage</span>
            <span className="font-medium capitalize text-[#101828]">
              {aiStatus}
            </span>
          </div>
        )}
        {updatedAt && (
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Last Updated</span>
            <span className="font-mono tabular-nums text-[#101828]">
              {formatDateTime(updatedAt)}
            </span>
          </div>
        )}
        {resolvedAt && (
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Resolved At</span>
            <span className="font-mono tabular-nums text-emerald-700 font-medium">
              {formatDateTime(resolvedAt)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
