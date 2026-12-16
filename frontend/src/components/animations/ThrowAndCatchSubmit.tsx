import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BellRing,
  Building2,
  CheckCircle2,
  Cpu,
  FileText,
  Inbox,
  LayoutDashboard,
  Loader2,
  Send,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { PriorityBadge } from '@/src/components/feedback/PriorityBadge';
import { StatusBadge } from '@/src/components/feedback/StatusBadge';
import { SuccessAnimation } from '@/src/components/animations/SuccessAnimation';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { Complaint } from '@/src/types';
import { formatDateTime } from '@/src/utils/formatters';

interface ThrowAndCatchSubmitProps {
  draftTitle: string;
  draftLocation: string;
  isSubmitting: boolean;
  confirmedComplaint: Complaint | null;
  errorMessage: string | null;
  onTrackComplaint: (id: string) => void;
  onBackToDashboard: () => void;
  onRetry: () => void;
}

const PROCESSING_STAGES = [
  { id: 'receiving', label: 'Receiving complaint', icon: Inbox },
  { id: 'analysing', label: 'Analysing description', icon: Cpu },
  { id: 'category', label: 'Identifying category', icon: Tag },
  { id: 'priority', label: 'Determining priority', icon: ShieldCheck },
  { id: 'department', label: 'Recommending department', icon: Building2 },
  { id: 'creating', label: 'Creating incident', icon: CheckCircle2 },
];

export function ThrowAndCatchSubmit({
  draftTitle,
  draftLocation,
  isSubmitting,
  confirmedComplaint,
  errorMessage,
  onTrackComplaint,
  onBackToDashboard,
  onRetry,
}: ThrowAndCatchSubmitProps) {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<'throwing' | 'caught' | 'done'>('throwing');
  const [activeStageIdx, setActiveStageIdx] = useState(0);

  // Throw-and-catch transition timing
  useEffect(() => {
    if (reduced) {
      setPhase(confirmedComplaint ? 'done' : 'caught');
      return;
    }

    const catchTimer = window.setTimeout(() => {
      setPhase('caught');
    }, 820);

    return () => window.clearTimeout(catchTimer);
  }, [reduced, confirmedComplaint]);

  // Step through honest loading indicators while API promise is in-flight
  useEffect(() => {
    if (phase !== 'caught' || confirmedComplaint || errorMessage) return;
    const interval = window.setInterval(() => {
      setActiveStageIdx((prev) =>
        prev < PROCESSING_STAGES.length - 1 ? prev + 1 : prev
      );
    }, 340);
    return () => window.clearInterval(interval);
  }, [phase, confirmedComplaint, errorMessage]);

  // Transition to done once backend confirms AND catch animation has landed
  useEffect(() => {
    if (confirmedComplaint && phase !== 'throwing') {
      setActiveStageIdx(PROCESSING_STAGES.length - 1);
      const t = window.setTimeout(() => setPhase('done'), reduced ? 0 : 420);
      return () => window.clearTimeout(t);
    }
  }, [confirmedComplaint, phase, reduced]);

  if (errorMessage) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto max-w-xl rounded-xl border border-red-200 bg-white p-8 text-center"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
          <FileText className="h-6 w-6" />
        </div>
        <h2 className="font-display text-xl font-semibold text-[#101828]">
          Submission could not be completed
        </h2>
        <p className="mt-2 text-sm text-slate-600">{errorMessage}</p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Button variant="outline" onClick={onRetry}>
            Edit &amp; Retry
          </Button>
          <Button variant="default" onClick={onBackToDashboard}>
            Return to Dashboard
          </Button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <AnimatePresence mode="wait">
        {phase !== 'done' ? (
          <motion.div
            key="processing-stage"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
            className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
          >
            {/* Throw and Catch Stage */}
            <div className="relative mb-8 flex h-44 items-center justify-between overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/70 px-6 sm:px-10">
              {/* Origin Tray */}
              <div className="flex flex-col items-center gap-2 z-10">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600">
                  <Send className="h-5 w-5" />
                </div>
                <span className="text-xs font-medium text-slate-500">Resident Form</span>
              </div>

              {/* Parabolic Flight Arc Path (SVG dotted arc) */}
              <svg
                className="pointer-events-none absolute inset-0 h-full w-full"
                viewBox="0 0 400 160"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M 76 86 Q 200 12 324 86"
                  fill="none"
                  stroke="#CBD5E1"
                  strokeWidth="1.5"
                  strokeDasharray="5 5"
                />
              </svg>

              {/* Flying Complaint Ticket Card */}
              {!reduced && phase === 'throwing' && (
                <motion.div
                  initial={{ x: -135, y: 8, scale: 1, rotate: -4, opacity: 1 }}
                  animate={{
                    x: [-135, -35, 65, 132],
                    y: [8, -52, -38, 8],
                    scale: [1, 0.92, 0.78, 0.45],
                    rotate: [-4, 8, 16, 24],
                    opacity: [1, 1, 0.95, 0],
                  }}
                  transition={{
                    duration: 0.78,
                    times: [0, 0.35, 0.72, 1],
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 w-44 rounded-lg border border-blue-200 bg-white p-2.5 shadow-md"
                >
                  <p className="truncate text-xs font-semibold text-[#101828]">
                    {draftTitle}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">
                    {draftLocation}
                  </p>
                </motion.div>
              )}

              {/* Catcher Intake Dock with Recoil Bounce */}
              <motion.div
                animate={
                  phase === 'caught' && !reduced
                    ? {
                        scale: [1, 1.16, 0.94, 1.04, 1],
                        y: [0, 6, -3, 0],
                      }
                    : { scale: 1, y: 0 }
                }
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="relative flex flex-col items-center gap-2 z-10"
              >
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-xl border transition-colors duration-200 ${
                    phase === 'caught'
                      ? 'border-blue-500 bg-[#101828] text-white shadow-sm'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  <Inbox className="h-6 w-6" />
                </div>
                {phase === 'caught' && !reduced && (
                  <motion.span
                    initial={{ scale: 0.6, opacity: 0.75 }}
                    animate={{ scale: 1.9, opacity: 0 }}
                    transition={{ duration: 0.55 }}
                    className="pointer-events-none absolute top-0 h-14 w-14 rounded-xl border-2 border-blue-400"
                  />
                )}
                <span className="text-xs font-medium text-slate-700">
                  {phase === 'throwing' ? 'Dispatching...' : 'Intake Caught'}
                </span>
              </motion.div>
            </div>

            {/* Honest Processing Checklist */}
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#101828]">
                  Processing your complaint
                </h2>
                <p className="text-sm text-slate-500">
                  {isSubmitting
                    ? 'Submitting record and awaiting server confirmation...'
                    : 'Finalizing incident record...'}
                </p>
              </div>
              <Loader2 className="h-5 w-5 animate-spin text-blue-600 shrink-0" />
            </div>

            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200/80 bg-slate-50/40">
              {PROCESSING_STAGES.map((stage, idx) => {
                const Icon = stage.icon;
                const isDone =
                  Boolean(confirmedComplaint) || idx < activeStageIdx;
                const isActive =
                  !confirmedComplaint && idx === activeStageIdx && phase === 'caught';

                return (
                  <motion.div
                    key={stage.id}
                    initial={false}
                    animate={{
                      opacity: idx <= activeStageIdx || confirmedComplaint ? 1 : 0.45,
                    }}
                    className="flex items-center justify-between px-4 py-3 text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isDone
                            ? 'text-emerald-600'
                            : isActive
                              ? 'text-blue-600'
                              : 'text-slate-400'
                        }`}
                      />
                      <span
                        className={
                          isDone || isActive
                            ? 'font-medium text-[#101828]'
                            : 'text-slate-500'
                        }
                      >
                        {stage.label}
                      </span>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-slate-400">
                      {isDone ? 'Complete' : isActive ? 'Running' : 'Queued'}
                    </span>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        ) : (
          confirmedComplaint && (
            <motion.div
              key="confirmed-stage"
              initial={reduced ? false : { opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
            >
              {/* Fun Notifying Celebration Banner */}
              <motion.div
                initial={reduced ? false : { opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08 }}
                className="mb-6 flex items-center justify-between gap-4 rounded-lg border border-emerald-200 bg-emerald-50/80 px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <motion.div
                    animate={
                      reduced
                        ? undefined
                        : { rotate: [0, -16, 16, -10, 10, 0] }
                    }
                    transition={{ duration: 0.7, delay: 0.2 }}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white shrink-0"
                  >
                    <BellRing className="h-4 w-4" />
                  </motion.div>
                  <div>
                    <p className="text-sm font-semibold text-emerald-950">
                      Request processed and logged
                    </p>
                    <p className="text-xs text-emerald-800">
                      Your complaint has been recorded and routed into the hostel incident queue.
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-semibold tabular-nums text-emerald-800 shrink-0">
                  {confirmedComplaint.referenceCode}
                </span>
              </motion.div>

              <div className="flex flex-col items-center text-center">
                <SuccessAnimation size={64} withConfetti />
                <h2 className="mt-4 font-display text-2xl font-semibold tracking-tight text-[#101828]">
                  Complaint Confirmed
                </h2>
                <p className="mt-1 max-w-md text-sm text-slate-600">
                  {confirmedComplaint.title}
                </p>
              </div>

              {/* Confirmed Metadata Grid - Strictly showing backend-confirmed fields */}
              <div className="mt-7 grid grid-cols-1 gap-4 rounded-lg border border-slate-200/80 bg-slate-50/50 p-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-500">Reference ID</p>
                  <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#101828]">
                    {confirmedComplaint.referenceCode}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Submission Timestamp</p>
                  <p className="mt-1 font-mono text-sm tabular-nums text-[#101828]">
                    {formatDateTime(confirmedComplaint.createdAt)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Current Status</p>
                  <div className="mt-1">
                    <StatusBadge status={confirmedComplaint.status} />
                  </div>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Priority Level</p>
                  <div className="mt-1">
                    <PriorityBadge priority={confirmedComplaint.priority} />
                  </div>
                </div>
                {confirmedComplaint.assignedDepartment && (
                  <div className="sm:col-span-2 border-t border-slate-200/80 pt-3">
                    <p className="text-xs text-slate-500">Assigned Department</p>
                    <p className="mt-0.5 text-sm font-medium text-[#101828]">
                      {confirmedComplaint.assignedDepartment}
                    </p>
                  </div>
                )}
                {!confirmedComplaint.assignedDepartment &&
                  confirmedComplaint.aiAnalysis?.recommendedDepartment && (
                    <div className="sm:col-span-2 border-t border-slate-200/80 pt-3">
                      <p className="text-xs text-slate-500">
                        Recommended Department (awaiting warden assignment)
                      </p>
                      <p className="mt-0.5 text-sm font-medium text-[#101828]">
                        {confirmedComplaint.aiAnalysis.recommendedDepartment}
                      </p>
                    </div>
                  )}
              </div>

              <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-center">
                <Button variant="outline" onClick={onBackToDashboard}>
                  <LayoutDashboard className="h-4 w-4" />
                  Return to Dashboard
                </Button>
                <Button
                  variant="primary"
                  onClick={() => onTrackComplaint(confirmedComplaint.id)}
                >
                  Track Complaint
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </motion.div>
          )
        )}
      </AnimatePresence>
    </div>
  );
}
