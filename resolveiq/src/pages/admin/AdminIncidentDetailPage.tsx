import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Mail,
  MapPin,
  Paperclip,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { AnimatedPage } from '@/src/components/animations/AnimatedPage';
import { triggerResolutionConfetti } from '@/src/components/animations/SuccessAnimation';
import { AIAnalysisPanel } from '@/src/components/complaints/AIAnalysisPanel';
import { ComplaintTimeline } from '@/src/components/complaints/ComplaintTimeline';
import { DashboardSkeleton } from '@/src/components/feedback/LoadingSkeleton';
import { PriorityBadge } from '@/src/components/feedback/PriorityBadge';
import { StatusBadge } from '@/src/components/feedback/StatusBadge';
import { AssignmentDialog } from '@/src/components/incidents/AssignmentDialog';
import { StatusUpdateDialog } from '@/src/components/incidents/StatusUpdateDialog';
import { Button } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import {
  useCreateAssignment,
  useIncidentDetail,
  useUpdateIncidentStatus,
} from '@/src/hooks/usePortalData';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { EvidenceAttachment, IncidentStatus } from '@/src/types';
import { formatDateTime } from '@/src/utils/formatters';

export function AdminIncidentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { data: incident, isLoading, error } = useIncidentDetail(id);

  const createAssignment = useCreateAssignment();
  const updateStatus = useUpdateIncidentStatus();

  const [assignOpen, setAssignOpen] = useState(false);
  const [statusModalTarget, setStatusModalTarget] = useState<IncidentStatus | null>(
    null
  );
  const [previewAttachment, setPreviewAttachment] =
    useState<EvidenceAttachment | null>(null);

  if (isLoading) {
    return (
      <AnimatedPage>
        <DashboardSkeleton />
      </AnimatedPage>
    );
  }

  if (error || !incident) {
    return (
      <AnimatedPage>
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-medium text-[#101828]">
            {error?.message || 'Incident record not found.'}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/admin/incidents')}
            className="mt-4"
          >
            Back to Incidents
          </Button>
        </div>
      </AnimatedPage>
    );
  }

  const handleReviewDecision = async (decision: 'approved' | 'rejected') => {
    try {
      await updateStatus.mutateAsync({
        id: incident.id,
        payload: {
          status: incident.status,
          approvalStatus: decision,
          note:
            decision === 'approved'
              ? 'AI triage recommendation approved by administrator.'
              : 'AI triage recommendation rejected by administrator.',
        },
      });
      toast.success(
        decision === 'approved'
          ? 'AI recommendation approved'
          : 'AI recommendation overridden'
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save decision');
    }
  };

  return (
    <AnimatedPage className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate('/admin/incidents')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#101828] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Incidents
        </button>

        <div className="flex items-center gap-2">
          <StatusBadge status={incident.status} />
          <PriorityBadge priority={incident.priority} />
        </div>
      </div>

      {/* Split Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Section: Complaint Information, Evidence, AI Analysis */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-slate-200/90 bg-white p-6">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-medium tabular-nums text-slate-700">
                {incident.referenceCode}
              </span>
              <span aria-hidden="true">·</span>
              <span>{incident.category}</span>
              <span aria-hidden="true">·</span>
              <span>Reported {formatDateTime(incident.createdAt)}</span>
            </div>

            <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-[#101828]">
              {incident.complaint.title}
            </h1>

            <p className="mt-4 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
              {incident.complaint.description}
            </p>

            <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                <div>
                  <p className="text-xs text-slate-500">Hostel &amp; Room</p>
                  <p className="text-sm font-medium text-[#101828]">
                    {incident.complaint.hostelBlock} · Room{' '}
                    {incident.complaint.roomNumber}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                <div>
                  <p className="text-xs text-slate-500">Submitted By</p>
                  <p className="text-sm font-medium text-[#101828]">
                    {incident.complaint.studentName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {incident.complaint.studentEmail}
                  </p>
                </div>
              </div>
            </div>

            {incident.complaint.evidence.length > 0 && (
              <div className="mt-6 border-t border-slate-100 pt-5">
                <h2 className="text-xs font-medium text-slate-500 mb-3">
                  Evidence Attachments ({incident.complaint.evidence.length})
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {incident.complaint.evidence.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => setPreviewAttachment(ev)}
                      className="group overflow-hidden rounded-lg border border-slate-200 bg-slate-50 text-left hover:border-slate-300 cursor-pointer"
                    >
                      {ev.mimeType.startsWith('image/') ? (
                        <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                          <img
                            src={ev.url}
                            alt={ev.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                          />
                        </div>
                      ) : (
                        <div className="flex aspect-[4/3] items-center justify-center bg-slate-100 text-slate-500">
                          <Paperclip className="h-6 w-6" />
                        </div>
                      )}
                      <p className="truncate px-3 py-2 text-xs font-medium text-[#101828]">
                        {ev.name}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <AIAnalysisPanel
            analysis={incident.aiAnalysis}
            canReview
            isReviewing={updateStatus.isPending}
            onReviewDecision={handleReviewDecision}
          />
        </div>

        {/* Right Section: Assignment Controls, Status Controls, Activity */}
        <div className="lg:col-span-5 space-y-6">
          {/* Assignment Control Card */}
          <div className="rounded-xl border border-slate-200/90 bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-slate-500" />
                <h2 className="font-display text-base font-semibold text-[#101828]">
                  Department Assignment
                </h2>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-4 space-y-2">
              <div>
                <p className="text-xs text-slate-500">Assigned Department</p>
                <p className="text-sm font-semibold text-[#101828]">
                  {incident.assignedDepartment || 'Not yet assigned'}
                </p>
              </div>
              {incident.assigneeName && (
                <div>
                  <p className="text-xs text-slate-500">Lead Technician</p>
                  <p className="text-sm font-medium text-slate-700">
                    {incident.assigneeName}
                  </p>
                </div>
              )}
              {incident.aiAnalysis?.recommendedDepartment && !incident.assignedDepartment && (
                <p className="text-xs text-blue-700 pt-1">
                  Recommended: {incident.aiAnalysis.recommendedDepartment}
                </p>
              )}
            </div>

            <Button
              variant="primary"
              className="w-full"
              onClick={() => setAssignOpen(true)}
            >
              <UserCheck className="h-4 w-4" />
              {incident.assignedDepartment
                ? 'Reassign Department'
                : 'Assign Department'}
            </Button>
          </div>

          {/* Workflow Status Controls */}
          <div className="rounded-xl border border-slate-200/90 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-slate-500" />
              <h2 className="font-display text-base font-semibold text-[#101828]">
                Incident Status Controls
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Button
                variant="outline"
                disabled={incident.status === 'resolved'}
                onClick={() => setStatusModalTarget('in_progress')}
              >
                Mark In Progress
              </Button>
              <Button
                variant="default"
                disabled={incident.status === 'resolved'}
                onClick={() => setStatusModalTarget('resolved')}
              >
                <CheckCircle2 className="h-4 w-4" />
                Mark Resolved
              </Button>
            </div>

            {incident.status === 'resolved' && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
                <p className="text-xs font-semibold text-emerald-900">
                  Resolution Notes
                </p>
                <p className="mt-1 text-sm text-emerald-900">
                  {incident.resolutionNotes || 'Incident closed as resolved.'}
                </p>
                {incident.resolvedAt && (
                  <p className="mt-2 font-mono text-xs tabular-nums text-emerald-700">
                    {formatDateTime(incident.resolvedAt)}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Activity Log */}
          <div className="rounded-xl border border-slate-200/90 bg-white p-6">
            <h2 className="font-display text-base font-semibold text-[#101828] mb-5">
              Incident Activity
            </h2>
            <ComplaintTimeline
              currentStatus={incident.status}
              history={incident.statusHistory}
            />
          </div>
        </div>
      </div>

      <AssignmentDialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        referenceCode={incident.referenceCode}
        defaultDepartment={
          incident.assignedDepartment ||
          incident.aiAnalysis?.recommendedDepartment
        }
        defaultAssignee={incident.assigneeName}
        isLoading={createAssignment.isPending}
        onConfirm={async (data) => {
          try {
            await createAssignment.mutateAsync({
              incidentId: incident.id,
              ...data,
            });
            toast.success(
              `Assigned ${incident.referenceCode} to ${data.department}`
            );
            setAssignOpen(false);
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Assignment failed');
          }
        }}
      />

      <StatusUpdateDialog
        open={Boolean(statusModalTarget)}
        onOpenChange={(open) => !open && setStatusModalTarget(null)}
        referenceCode={incident.referenceCode}
        currentStatus={incident.status}
        targetStatus={statusModalTarget || undefined}
        isLoading={updateStatus.isPending}
        onConfirm={async (data) => {
          const prevStatus = incident.status;
          try {
            await updateStatus.mutateAsync({
              id: incident.id,
              payload: data,
            });
            if (prevStatus !== 'resolved' && data.status === 'resolved') {
              triggerResolutionConfetti(reduced);
              toast.success(
                `Incident ${incident.referenceCode} resolved! Student notified.`
              );
            } else {
              toast.success('Incident status updated');
            }
            setStatusModalTarget(null);
          } catch (err) {
            toast.error(
              err instanceof Error ? err.message : 'Unable to update status'
            );
          }
        }}
      />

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
