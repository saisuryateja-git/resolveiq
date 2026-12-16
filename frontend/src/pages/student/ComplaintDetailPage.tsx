import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  FileText,
  MapPin,
} from 'lucide-react';
import { toast } from 'sonner';
import { AnimatedPage } from '@/src/components/animations/AnimatedPage';
import {
  hasCelebratedResolution,
  markResolutionCelebrated,
  SuccessAnimation,
} from '@/src/components/animations/SuccessAnimation';
import { AIAnalysisPanel } from '@/src/components/complaints/AIAnalysisPanel';
import { ComplaintTimeline } from '@/src/components/complaints/ComplaintTimeline';
import { DuplicateDetectionPanel } from '@/src/components/complaints/DuplicateDetectionPanel';
import { DashboardSkeleton } from '@/src/components/feedback/LoadingSkeleton';
import { PriorityBadge } from '@/src/components/feedback/PriorityBadge';
import { StatusBadge } from '@/src/components/feedback/StatusBadge';
import { Button } from '@/src/components/ui/button';
import {
  useComplaintDetail,
  useRetryComplaintAnalysis,
} from '@/src/hooks/usePortalData';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import {
  formatDateTime,
  getCategoryLabel,
  getDepartmentLabel,
} from '@/src/utils/formatters';

export function ComplaintDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { data: complaint, isLoading, error } = useComplaintDetail(id);
  const retryAnalysis = useRetryComplaintAnalysis();

  const [celebrateNow, setCelebrateNow] = useState(false);

  useEffect(() => {
    if (!complaint) return;
    if (
      complaint.status === 'resolved' &&
      !hasCelebratedResolution(complaint.id)
    ) {
      setCelebrateNow(true);
      markResolutionCelebrated(complaint.id);
    }
  }, [complaint]);

  const handleRetryAnalysis = async () => {
    if (!complaint) return;
    try {
      await retryAnalysis.mutateAsync(complaint.id);
      toast.success('AI triage analysis updated');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Unable to run AI analysis'
      );
    }
  };

  if (isLoading) {
    return (
      <AnimatedPage>
        <DashboardSkeleton />
      </AnimatedPage>
    );
  }

  if (error || !complaint) {
    return (
      <AnimatedPage>
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-medium text-[#101828]">
            {error?.message || 'Complaint record could not be loaded.'}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/student/complaints')}
            className="mt-4"
          >
            Back to My Complaints
          </Button>
        </div>
      </AnimatedPage>
    );
  }

  return (
    <AnimatedPage className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate('/student/complaints')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#101828] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to My Complaints
        </button>

        <span className="font-mono text-xs font-medium tabular-nums text-slate-500">
          Ref: {complaint.referenceCode}
        </span>
      </div>

      {complaint.status === 'resolved' && (
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            {celebrateNow ? (
              <SuccessAnimation size={52} withConfetti />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white shrink-0">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-lg font-semibold text-emerald-950">
                Incident Resolved
              </h2>
              <p className="mt-1 text-sm text-emerald-900">
                Your complaint has been resolved by campus operations.
              </p>
              <p className="mt-2 font-mono text-xs tabular-nums text-emerald-700">
                Updated {formatDateTime(complaint.updatedAt)}
              </p>
            </div>
          </div>
        </motion.div>
      )}

      <div className="rounded-xl border border-slate-200/90 bg-white p-6">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="font-mono font-medium tabular-nums text-slate-700">
            {complaint.referenceCode}
          </span>
          <span aria-hidden="true">·</span>
          <span>Submitted {formatDateTime(complaint.createdAt)}</span>
          {complaint.category && (
            <>
              <span aria-hidden="true">·</span>
              <span>{getCategoryLabel(complaint.category)}</span>
            </>
          )}
        </div>

        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-[#101828]">
          {complaint.title}
        </h1>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <StatusBadge status={complaint.status} />
          <PriorityBadge priority={complaint.priority} />
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
            <div>
              <p className="text-xs text-slate-500">Location</p>
              <p className="text-sm font-medium text-[#101828]">
                {complaint.location}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Building2 className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
            <div>
              <p className="text-xs text-slate-500">Assigned Department</p>
              <p className="text-sm font-medium text-[#101828]">
                {getDepartmentLabel(complaint.assignedDepartment)}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <FileText className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
            <div>
              <p className="text-xs text-slate-500">Last Updated</p>
              <p className="font-mono text-sm tabular-nums text-[#101828]">
                {formatDateTime(complaint.updatedAt)}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-slate-200/90 bg-white p-6">
            <h2 className="font-display text-base font-semibold text-[#101828]">
              Original Description
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
              {complaint.description}
            </p>
          </div>

          <AIAnalysisPanel
            analysis={complaint.analysis}
            aiStatus={complaint.aiStatus}
            isRetryingAnalysis={retryAnalysis.isPending}
            onRetryAnalysis={handleRetryAnalysis}
          />

          <DuplicateDetectionPanel
            complaintId={complaint.id}
            isAdmin={false}
            onSelectComplaint={(targetId) =>
              navigate(`/student/complaints/${targetId}`)
            }
          />
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200/90 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-[#101828] mb-5">
            Complaint Lifecycle
          </h2>
          <ComplaintTimeline
            currentStatus={complaint.status}
            aiStatus={complaint.aiStatus}
            createdAt={complaint.createdAt}
            updatedAt={complaint.updatedAt}
          />
        </div>
      </div>
    </AnimatedPage>
  );
}
