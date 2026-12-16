import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Search, ShieldAlert, UserPlus, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { AnimatedPage } from '@/src/components/animations/AnimatedPage';
import { EmptyState } from '@/src/components/feedback/EmptyState';
import { DashboardSkeleton } from '@/src/components/feedback/LoadingSkeleton';
import { PriorityBadge } from '@/src/components/feedback/PriorityBadge';
import { StatusBadge } from '@/src/components/feedback/StatusBadge';
import { AssignmentDialog } from '@/src/components/incidents/AssignmentDialog';
import { StatusUpdateDialog } from '@/src/components/incidents/StatusUpdateDialog';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import {
  useCreateAssignment,
  useIncidents,
  useUpdateIncidentStatus,
} from '@/src/hooks/usePortalData';
import { Incident } from '@/src/types';
import {
  DEPARTMENT_OPTIONS,
  INCIDENT_STATUS_OPTIONS,
  formatShortDate,
  getDepartmentLabel,
  getStatusLabel,
} from '@/src/utils/formatters';

export function AdminIncidentsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { data: incidents = [], isLoading } = useIncidents();
  const createAssignment = useCreateAssignment();
  const updateStatus = useUpdateIncidentStatus();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState(
    searchParams.get('priority') || 'all'
  );
  const [deptFilter, setDeptFilter] = useState('all');

  const [assignTarget, setAssignTarget] = useState<Incident | null>(null);
  const [statusTarget, setStatusTarget] = useState<Incident | null>(null);

  const filtered = useMemo(() => {
    return incidents.filter((inc) => {
      if (statusFilter !== 'all' && inc.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && inc.priority !== priorityFilter) return false;
      if (deptFilter !== 'all' && inc.department !== deptFilter) return false;

      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          inc.referenceCode.toLowerCase().includes(q) ||
          inc.title.toLowerCase().includes(q) ||
          inc.description.toLowerCase().includes(q) ||
          inc.complaints.some(
            (c) =>
              c.title.toLowerCase().includes(q) ||
              c.location.toLowerCase().includes(q)
          );
        if (!match) return false;
      }
      return true;
    });
  }, [incidents, statusFilter, priorityFilter, deptFilter, search]);

  if (isLoading) {
    return (
      <AnimatedPage>
        <DashboardSkeleton />
      </AnimatedPage>
    );
  }

  return (
    <AnimatedPage className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#101828]">
          Incident Management
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Review auto-dispatched and escalated incidents, assign field teams, and update workflow status.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === 'all'
                  ? 'bg-white text-[#101828] shadow-xs'
                  : 'text-slate-600 hover:text-[#101828]'
              }`}
            >
              All Incidents
            </button>
            {INCIDENT_STATUS_OPTIONS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white text-[#101828] shadow-xs'
                    : 'text-slate-600 hover:text-[#101828]'
                }`}
              >
                {getStatusLabel(st)}
              </button>
            ))}
          </div>

          <span className="font-mono text-xs tabular-nums text-slate-500">
            Showing {filtered.length} of {incidents.length}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              placeholder="Search reference, title, location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#101828]"
          >
            <option value="all">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            aria-label="Filter by department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#101828]"
          >
            <option value="all">All Departments</option>
            {DEPARTMENT_OPTIONS.map((dept) => (
              <option key={dept} value={dept}>
                {getDepartmentLabel(dept)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="No incidents found"
          description="Adjust your filters or escalate a complaint from All Complaints."
          actionLabel="Clear Filters"
          onAction={() => {
            setSearch('');
            setStatusFilter('all');
            setPriorityFilter('all');
            setDeptFilter('all');
          }}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200/90 bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 pl-5 pr-3 whitespace-nowrap">Reference</th>
                <th className="py-3 px-3">Incident</th>
                <th className="py-3 px-3 whitespace-nowrap">Priority</th>
                <th className="py-3 px-3 whitespace-nowrap">Status</th>
                <th className="py-3 px-3 whitespace-nowrap">Department</th>
                <th className="py-3 px-3 whitespace-nowrap">Created</th>
                <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((inc) => (
                <tr
                  key={inc.id}
                  className="transition-colors hover:bg-slate-50/80"
                >
                  <td className="py-3 pl-5 pr-3 font-mono text-xs font-medium tabular-nums text-slate-700 whitespace-nowrap">
                    {inc.referenceCode}
                  </td>
                  <td className="py-3 px-3 max-w-[260px]">
                    <button
                      type="button"
                      onClick={() => navigate(`/admin/incidents/${inc.id}`)}
                      className="text-left font-medium text-[#101828] hover:text-blue-600 truncate block w-full cursor-pointer"
                    >
                      {inc.title}
                    </button>
                    <p className="text-xs text-slate-500 truncate">
                      {inc.complaints.length} linked complaint
                      {inc.complaints.length === 1 ? '' : 's'}
                      {inc.complaints[0]?.location ? ` · ${inc.complaints[0].location}` : ''}
                    </p>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <PriorityBadge priority={inc.priority} />
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <StatusBadge status={inc.status} />
                  </td>
                  <td className="py-3 px-3 text-xs whitespace-nowrap text-slate-700 font-medium">
                    {getDepartmentLabel(inc.department)}
                  </td>
                  <td className="py-3 px-3 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                    {formatShortDate(inc.createdAt)}
                  </td>
                  <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={inc.status === 'closed'}
                        onClick={() => setAssignTarget(inc)}
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        Assign
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={inc.status === 'closed'}
                        onClick={() => setStatusTarget(inc)}
                      >
                        <Wrench className="h-3.5 w-3.5" />
                        Status
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate(`/admin/incidents/${inc.id}`)}
                      >
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {assignTarget && (
        <AssignmentDialog
          open={Boolean(assignTarget)}
          onOpenChange={(open) => !open && setAssignTarget(null)}
          referenceCode={assignTarget.referenceCode}
          defaultDepartment={assignTarget.department}
          isLoading={createAssignment.isPending}
          onConfirm={async (data) => {
            try {
              await createAssignment.mutateAsync({
                incidentId: assignTarget.id,
                ...data,
              });
              toast.success(
                `${assignTarget.referenceCode} assigned to ${getDepartmentLabel(data.department)}`
              );
              setAssignTarget(null);
            } catch (err) {
              toast.error(
                err instanceof Error ? err.message : 'Assignment failed'
              );
            }
          }}
        />
      )}

      {statusTarget && (
        <StatusUpdateDialog
          open={Boolean(statusTarget)}
          onOpenChange={(open) => !open && setStatusTarget(null)}
          referenceCode={statusTarget.referenceCode}
          currentStatus={statusTarget.status}
          isLoading={updateStatus.isPending}
          onConfirm={async (data) => {
            try {
              await updateStatus.mutateAsync({
                id: statusTarget.id,
                payload: data,
              });
              toast.success(
                data.status === 'resolved'
                  ? `Incident ${statusTarget.referenceCode} marked resolved`
                  : `Status updated for ${statusTarget.referenceCode}`
              );
              setStatusTarget(null);
            } catch (err) {
              toast.error(
                err instanceof Error ? err.message : 'Status update failed'
              );
            }
          }}
        />
      )}
    </AnimatedPage>
  );
}
