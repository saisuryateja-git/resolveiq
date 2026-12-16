import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  FileText,
  MapPin,
  Paperclip,
} from 'lucide-react';
import { AnimatedPage } from '@/src/components/animations/AnimatedPage';
import {
  hasCelebratedResolution,
  markResolutionCelebrated,
  SuccessAnimation,
} from '@/src/components/animations/SuccessAnimation';
import { AIAnalysisPanel } from '@/src/components/complaints/AIAnalysisPanel';
import { ComplaintTimeline } from '@/src/components/complaints/ComplaintTimeline';
import { DashboardSkeleton } from '@/src/components/feedback/LoadingSkeleton';
import { PriorityBadge } from '@/src/components/feedback/PriorityBadge';
import { StatusBadge } from '@/src/components/feedback/StatusBadge';
import { Button } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { useComplaintDetail } from '@/src/hooks/usePortalData';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { EvidenceAttachment } from '@/src/types';
import { formatBytes, formatDateTime } from '@/src/utils/formatters';

export function ComplaintDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { data: complaint, isLoading, error } = useComplaintDetail(id);

  const [previewAttachment, setPreviewAttachment] =
    useState<EvidenceAttachment | null>(null);
  const [celebrateNow, setCelebrateNow] = useState(false);

  // Trigger resolution animation ONLY once when transitioning to resolved (never replay on reload)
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

      {/* Resolution Completion Banner */}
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
                {complaint.resolutionNotes ||
                  'Your hostel complaint has been marked as resolved by campus operations.'}
              </p>
              {complaint.resolvedAt && (
                <p className="mt-2 font-mono text-xs tabular-nums text-emerald-700">
                  Resolved {formatDateTime(complaint.resolvedAt)}
                </p>
              )}
            </div>
          </div>
        </motion.div>
      )}

      {/* Overview Header Card */}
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
              <span>{complaint.category}</span>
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
              <p className="text-xs text-slate-500">Hostel Location</p>
              <p className="text-sm font-medium text-[#101828]">
                {complaint.hostelBlock} · Room {complaint.roomNumber}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Building2 className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
            <div>
              <p className="text-xs text-slate-500">Assigned Department</p>
              <p className="text-sm font-medium text-[#101828]">
                {complaint.assignedDepartment || 'Awaiting assignment'}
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

      {/* Main Detail Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Original Description & Evidence */}
          <div className="rounded-xl border border-slate-200/90 bg-white p-6">
            <h2 className="font-display text-base font-semibold text-[#101828]">
              Original Description
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
              {complaint.description}
            </p>

            {complaint.evidence.length > 0 && (
              <div className="mt-6 border-t border-slate-100 pt-5">
                <h3 className="text-xs font-medium text-slate-500 mb-3">
                  Evidence Attachments ({complaint.evidence.length})
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {complaint.evidence.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPreviewAttachment(item)}
                      className="group overflow-hidden rounded-lg border border-slate-200 bg-slate-50 text-left transition-colors hover:border-slate-300 cursor-pointer"
                    >
                      {item.mimeType.startsWith('image/') ? (
                        <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                          <img
                            src={item.url}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                          />
                        </div>
                      ) : (
                        <div className="flex aspect-[4/3] items-center justify-center bg-slate-100 text-slate-500">
                          <Paperclip className="h-6 w-6" />
                        </div>
                      )}
                      <div className="px-3 py-2">
                        <p className="truncate text-xs font-medium text-[#101828]">
                          {item.name}
                        </p>
                        {item.sizeBytes && (
                          <p className="font-mono text-[11px] tabular-nums text-slate-500">
                            {formatBytes(item.sizeBytes)}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* AI Analysis Panel */}
          <AIAnalysisPanel analysis={complaint.aiAnalysis} />
        </div>

        {/* Complaint Lifecycle Timeline */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200/90 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-[#101828] mb-5">
            Incident Lifecycle
          </h2>
          <ComplaintTimeline
            currentStatus={complaint.status}
            history={complaint.statusHistory}
          />
        </div>
      </div>

      {/* Evidence Lightbox Modal */}
      <Dialog
        open={Boolean(previewAttachment)}
        onOpenChange={(open) => !open && setPreviewAttachment(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{previewAttachment?.name}</DialogTitle>
          </DialogHeader>
          {previewAttachment && previewAttachment.mimeType.startsWith('image/') && (
            <div className="mt-3 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
              <img
                src={previewAttachment.url}
                alt={previewAttachment.name}
                referrerPolicy="no-referrer"
                className="max-h-[70vh] w-full object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AnimatedPage>
  );
}
