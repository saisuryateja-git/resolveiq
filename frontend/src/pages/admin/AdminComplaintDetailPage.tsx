import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  FileText,
  FolderPlus,
  MapPin,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { AnimatedPage } from '@/src/components/animations/AnimatedPage';
import { AIAnalysisPanel } from '@/src/components/complaints/AIAnalysisPanel';
import { ComplaintTimeline } from '@/src/components/complaints/ComplaintTimeline';
import { DuplicateDetectionPanel } from '@/src/components/complaints/DuplicateDetectionPanel';
import { DashboardSkeleton } from '@/src/components/feedback/LoadingSkeleton';
import { PriorityBadge } from '@/src/components/feedback/PriorityBadge';
import { StatusBadge } from '@/src/components/feedback/StatusBadge';
import { Button } from '@/src/components/ui/button';
import {
  useComplaintDetail,
  useCreateIncident,
  useRetryComplaintAnalysis,
  useUpdateComplaint,
} from '@/src/hooks/usePortalData';
import {
  formatDateTime,
  getCategoryLabel,
  getDepartmentLabel,
} from '@/src/utils/formatters';

export function AdminComplaintDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: complaint, isLoading, error } = useComplaintDetail(id);
  const retryAnalysis = useRetryComplaintAnalysis();
  const updateComplaint = useUpdateComplaint();
  const createIncident = useCreateIncident();
  const [creatingIncident, setCreatingIncident] = useState(false);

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

  const handleCreateIncident = async () => {
    if (!complaint) return;
    setCreatingIncident(true);
    try {
      const incident = await createIncident.mutateAsync({
        title: complaint.title,
        description: complaint.description,
        category: complaint.analysis?.category || 'other',
        priority: complaint.analysis?.priority || 'medium',
        department: complaint.analysis?.department || 'facilities',
        complaintIds: [complaint.id],
      });
      toast.success(`Incident ${incident.referenceCode} created`);
      navigate(`/admin/incidents/${incident.id}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Unable to create incident'
      );
    } finally {
      setCreatingIncident(false);
    }
  };

  const handleStatusChange = async (nextStatus: 'under_review' | 'rejected') => {
    if (!complaint) return;
    try {
      await updateComplaint.mutateAsync({
        id: complaint.id,
        payload: { status: nextStatus },
      });
      toast.success(
        nextStatus === 'under_review'
          ? 'Complaint marked under review'
          : 'Complaint rejected'
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Unable to update complaint status'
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
            {error?.message || 'Complaint record not found.'}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/admin/complaints')}
            className="mt-4"
          >
            Back to All Complaints
          </Button>
        </div>
      </AnimatedPage>
    );
  }

  const canEscalateToIncident =
    !complaint.incidentId &&
    (complaint.status === 'submitted' || complaint.status === 'under_review');

  return (
    <AnimatedPage className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate('/admin/complaints')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#101828] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to All Complaints
        </button>

        <div className="flex items-center gap-2">
          <StatusBadge status={complaint.status} />
          <PriorityBadge priority={complaint.priority} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-slate-200/90 bg-white p-6">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-medium tabular-nums text-slate-700">
                {complaint.referenceCode}
              </span>
              <span aria-hidden="true">·</span>
              <span>{getCategoryLabel(complaint.category)}</span>
              <span aria-hidden="true">·</span>
              <span>Reported {formatDateTime(complaint.createdAt)}</span>
            </div>

            <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-[#101828]">
              {complaint.title}
            </h1>

            <p className="mt-4 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
              {complaint.description}
            </p>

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
                  <p className="text-xs text-slate-500">AI Department</p>
                  <p className="text-sm font-medium text-[#101828]">
                    {getDepartmentLabel(complaint.assignedDepartment)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <FileText className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                <div>
                  <p className="text-xs text-slate-500">Last Updated</p>
                  <p className="font-mono text-xs tabular-nums text-[#101828]">
                    {formatDateTime(complaint.updatedAt)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <AIAnalysisPanel
            analysis={complaint.analysis}
            aiStatus={complaint.aiStatus}
            isRetryingAnalysis={retryAnalysis.isPending}
            onRetryAnalysis={handleRetryAnalysis}
          />

          <DuplicateDetectionPanel
            complaintId={complaint.id}
            isAdmin
            onSelectComplaint={(targetId) =>
              navigate(`/admin/complaints/${targetId}`)
            }
          />
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-slate-200/90 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-slate-500" />
              <h2 className="font-display text-base font-semibold text-[#101828]">
                Incident &amp; Triage Controls
              </h2>
            </div>

            {complaint.incidentId ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-600">
                  This complaint is linked to an active operational incident.
                </p>
                <Button
                  variant="primary"
                  className="w-full"
                  onClick={() => navigate(`/admin/incidents/${complaint.incidentId}`)}
                >
                  Open Linked Incident
                  <ArrowUpRight className="h-4 w-4" />
                </Button>
              </div>
            ) : canEscalateToIncident ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">
                  Not yet linked to an incident. Escalate to create an incident and dispatch a team, or update review status.
                </p>
                <Button
                  variant="primary"
                  className="w-full"
                  isLoading={creatingIncident}
                  onClick={handleCreateIncident}
                >
                  <FolderPlus className="h-4 w-4" />
                  Create Incident &amp; Route
                </Button>

                <div className="grid grid-cols-2 gap-2.5">
                  {complaint.status === 'submitted' && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={updateComplaint.isPending}
                      onClick={() => handleStatusChange('under_review')}
                    >
                      Mark Under Review
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={updateComplaint.isPending}
                    onClick={() => handleStatusChange('rejected')}
                  >
                    <XCircle className="h-3.5 w-3.5 text-red-600" />
                    Reject
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                No further status transitions available in {complaint.status} state.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200/90 bg-white p-6">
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
      </div>
    </AnimatedPage>
  );
}
