import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Lock,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { AnimatedPage } from '@/src/components/animations/AnimatedPage';
import { triggerResolutionConfetti } from '@/src/components/animations/SuccessAnimation';
import { AIAnalysisPanel } from '@/src/components/complaints/AIAnalysisPanel';
import { ComplaintTimeline } from '@/src/components/complaints/ComplaintTimeline';
import { DuplicateDetectionPanel } from '@/src/components/complaints/DuplicateDetectionPanel';
import { DashboardSkeleton } from '@/src/components/feedback/LoadingSkeleton';
import { PriorityBadge } from '@/src/components/feedback/PriorityBadge';
import { StatusBadge } from '@/src/components/feedback/StatusBadge';
import { AssignmentDialog } from '@/src/components/incidents/AssignmentDialog';
import { StatusUpdateDialog } from '@/src/components/incidents/StatusUpdateDialog';
import { Button } from '@/src/components/ui/button';
import {
  useAssignments,
  useCreateAssignment,
  useIncidentDetail,
  useRetryComplaintAnalysis,
  useUpdateIncidentStatus,
} from '@/src/hooks/usePortalData';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { IncidentStatus } from '@/src/types';
import {
  formatDateTime,
  getCategoryLabel,
  getDepartmentLabel,
} from '@/src/utils/formatters';

export function AdminIncidentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { data: incident, isLoading, error } = useIncidentDetail(id);
  const { data: incidentAssignments = [] } = useAssignments(
    id ? { incident_id: id } : undefined
  );

  const createAssignment = useCreateAssignment();
  const updateStatus = useUpdateIncidentStatus();
  const retryAnalysis = useRetryComplaintAnalysis();

  const [assignOpen, setAssignOpen] = useState(false);
  const [statusModalTarget, setStatusModalTarget] = useState<IncidentStatus | null>(
    null
  );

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

  const primaryComplaint = incident.complaints[0];
  const latestAssignment = incidentAssignments[0];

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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-slate-200/90 bg-white p-6">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-medium tabular-nums text-slate-700">
                {incident.referenceCode}
              </span>
              <span aria-hidden="true">·</span>
              <span>{getCategoryLabel(incident.category)}</span>
              <span aria-hidden="true">·</span>
              <span>Created {formatDateTime(incident.createdAt)}</span>
            </div>

            <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-[#101828]">
              {incident.title}
            </h1>

            <p className="mt-4 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
              {incident.description}
            </p>

            {incident.complaints.length > 0 && (
              <div className="mt-6 border-t border-slate-100 pt-5">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">
                  Linked Complaints ({incident.complaints.length})
                </h2>
                <ul className="space-y-2">
                  {incident.complaints.map((cmp) => (
                    <li
                      key={cmp.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-[#101828]">
                          {cmp.referenceCode} · {cmp.title}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {cmp.location}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate(`/admin/complaints/${cmp.id}`)}
                      >
                        Inspect
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {primaryComplaint && (
            <>
              <AIAnalysisPanel
                analysis={primaryComplaint.analysis}
                aiStatus={primaryComplaint.aiStatus}
                isRetryingAnalysis={retryAnalysis.isPending}
                onRetryAnalysis={async () => {
                  try {
                    await retryAnalysis.mutateAsync(primaryComplaint.id);
                    toast.success('AI triage analysis refreshed');
                  } catch (err) {
                    toast.error(
                      err instanceof Error ? err.message : 'Unable to refresh AI analysis'
                    );
                  }
                }}
              />

              <DuplicateDetectionPanel
                complaintId={primaryComplaint.id}
                isAdmin
                onSelectComplaint={(targetId) =>
                  navigate(`/admin/complaints/${targetId}`)
                }
              />
            </>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-slate-200/90 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-slate-500" />
              <h2 className="font-display text-base font-semibold text-[#101828]">
                Department &amp; Technician Dispatch
              </h2>
            </div>

            <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-4 space-y-2">
              <div>
                <p className="text-xs text-slate-500">Assigned Department</p>
                <p className="text-sm font-semibold text-[#101828]">
                  {getDepartmentLabel(
                    latestAssignment?.department || incident.department
                  )}
                </p>
              </div>

              {latestAssignment ? (
                <>
                  <div>
                    <p className="text-xs text-slate-500">Lead Technician</p>
                    <p className="text-sm font-medium text-slate-700">
                      {latestAssignment.assigneeName}
                    </p>
                  </div>
                  {latestAssignment.notes && (
                    <div>
                      <p className="text-xs text-slate-500">Dispatch Notes</p>
                      <p className="text-xs text-slate-600">
                        {latestAssignment.notes}
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-xs text-amber-700">
                  No field technician assignment recorded yet.
                </p>
              )}
            </div>

            <Button
              variant="primary"
              className="w-full"
              disabled={incident.status === 'closed'}
              onClick={() => setAssignOpen(true)}
            >
              <UserCheck className="h-4 w-4" />
              {latestAssignment ? 'Assign Another Technician' : 'Assign Technician'}
            </Button>
          </div>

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
                disabled={
                  incident.status === 'in_progress' || incident.status === 'closed'
                }
                onClick={() => setStatusModalTarget('in_progress')}
              >
                Mark In Progress
              </Button>
              <Button
                variant="default"
                disabled={
                  incident.status === 'resolved' || incident.status === 'closed'
                }
                onClick={() => setStatusModalTarget('resolved')}
              >
                <CheckCircle2 className="h-4 w-4" />
                Mark Resolved
              </Button>
            </div>

            {incident.status === 'resolved' && (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setStatusModalTarget('closed')}
              >
                <Lock className="h-4 w-4" />
                Close Incident
              </Button>
            )}

            {incident.resolvedAt && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
                <p className="text-xs font-semibold text-emerald-900">
                  Resolved Timestamp
                </p>
                <p className="mt-1 font-mono text-xs tabular-nums text-emerald-700">
                  {formatDateTime(incident.resolvedAt)}
                </p>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200/90 bg-white p-6">
            <h2 className="font-display text-base font-semibold text-[#101828] mb-5">
              Incident Lifecycle
            </h2>
            <ComplaintTimeline
              currentStatus={incident.status}
              createdAt={incident.createdAt}
              updatedAt={incident.updatedAt}
              resolvedAt={incident.resolvedAt}
            />
          </div>
        </div>
      </div>

      <AssignmentDialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        referenceCode={incident.referenceCode}
        defaultDepartment={incident.department}
        defaultAssignee={latestAssignment?.assigneeName || ''}
        isLoading={createAssignment.isPending}
        onConfirm={async (data) => {
          try {
            await createAssignment.mutateAsync({
              incidentId: incident.id,
              ...data,
            });
            toast.success(
              `Assigned ${incident.referenceCode} to ${getDepartmentLabel(data.department)}`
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
                `Incident ${incident.referenceCode} resolved!`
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
    </AnimatedPage>
  );
}
